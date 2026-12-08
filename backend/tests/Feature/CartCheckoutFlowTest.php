<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Receipt;
use App\Models\Store;
use App\Models\StoreInventory;
use App\Models\StorePaymentMethod;
use App\Models\User;
use App\Models\UserActivityNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CartCheckoutFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_b2b_customer_can_place_credit_order_without_payment_method(): void
    {
        $producto = $this->producto();
        $cliente = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
            'credit_limit' => 1000000,
            'country' => 'Colombia',
        ]);

        $respuesta = $this->withToken($cliente->createToken('credito')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'credit_terms' => true,
                'items' => [['product_id' => $producto->id, 'quantity' => 2]],
            ]);

        $respuesta->assertCreated()
            ->assertJsonPath('order.payment_method', 'Cuenta corriente ORVEX (pago a crédito)')
            ->assertJsonPath('order.payment_status', 'por_cobrar');

        $pedido = Order::query()->firstOrFail();
        $this->assertSame('pendiente_despacho', $pedido->shipping_status);
        $this->assertDatabaseHas('order_tracking_events', [
            'order_id' => $pedido->id,
            'status' => 'pendiente_despacho',
            'title' => 'Pedido registrado',
        ]);
    }

    public function test_guest_store_order_exposes_public_tracking_token_and_owner_notification(): void
    {
        [$tienda, $producto] = $this->tiendaConInventario();
        $metodo = StorePaymentMethod::create([
            'store_id' => $tienda->id,
            'country' => 'Colombia',
            'method' => 'bank_transfer',
            'label' => 'Transferencia a la tienda',
            'instructions' => 'Pagar a la cuenta de la tienda.',
            'enabled' => true,
        ]);

        $respuesta = $this->postJson("/api/stores/{$tienda->slug}/orders", [
            'customer' => ['name' => 'Cliente Final', 'email' => 'final@example.com', 'phone' => '3001234567'],
            'country' => 'Colombia',
            'shipping_address' => [
                'line1' => 'Calle 1 # 2-3',
                'city' => 'Bogotá',
                'state' => 'Bogotá',
                'postal_code' => '110111',
            ],
            'payment_method_id' => $metodo->id,
            'items' => [['product_id' => $producto->id, 'quantity' => 1]],
        ]);

        $respuesta->assertCreated();
        $token = $respuesta->json('order.tracking_token');
        $this->assertNotEmpty($token);

        $this->assertDatabaseHas('user_activity_notifications', [
            'user_id' => $tienda->owner_user_id,
            'type' => 'store_order_received',
        ]);

        $seguimiento = $this->getJson("/api/stores/orders/track/{$token}");
        $seguimiento->assertOk()
            ->assertJsonPath('store_name', $tienda->name)
            ->assertJsonCount(5, 'events')
            ->assertJsonPath('events.4.status', 'entregado_en_direccion');
    }

    public function test_ordinary_customer_registers_without_approval_and_can_order_with_payment_method(): void
    {
        Mail::fake();
        $registro = $this->postJson('/api/auth/register', [
            'name' => 'Cliente Ordinario',
            'email' => 'ordinario@example.com',
            'password' => 'ClaveSegura123!',
            'phone' => '+50761234567',
            'password_confirmation' => 'ClaveSegura123!',
            'country' => 'Panamá',
            'account_type' => 'customer',
        ]);

        $registro->assertCreated()
            ->assertJsonPath('user.role', 'customer')
            ->assertJsonPath('session', 'cookie');

        $cliente = User::query()->where('email', 'ordinario@example.com')->firstOrFail();
        $this->assertNotNull($cliente->email_verified_at);
        $metodo = StorePaymentMethod::create([
            'store_id' => null,
            'country' => 'Panamá',
            'method' => 'wompi',
            'label' => 'Transferencia ORVEX Panamá',
            'instructions' => 'Pagar a la cuenta ORVEX.',
            'enabled' => true,
        ]);
        $producto = $this->producto();

        $this->withToken($registro->json('token'))
            ->postJson('/api/orders', [
                'country' => 'Panamá',
                'payment_method_id' => $metodo->id,
                'items' => [['product_id' => $producto->id, 'quantity' => 1]],
            ])
            ->assertCreated()
            ->assertJsonPath('order.payment_method', 'Transferencia ORVEX Panamá')
            ->assertJsonPath('order.payment_status', 'pending');
    }

    public function test_ordinary_customer_order_creates_orvex_invoice_and_can_update_profile(): void
    {
        $cliente = User::factory()->create([
            'role' => 'customer',
            'approval_status' => 'approved',
            'country' => 'Colombia',
            'name' => 'Compradora Final',
        ]);
        $metodo = StorePaymentMethod::create([
            'store_id' => null,
            'country' => 'Colombia',
            'method' => 'wompi',
            'label' => 'Transferencia ORVEX',
            'instructions' => 'Instrucciones.',
            'enabled' => true,
        ]);
        $producto = $this->producto();
        $token = $cliente->createToken('factura')->plainTextToken;

        $respuesta = $this->withToken($token)->postJson('/api/orders', [
            'country' => 'Colombia',
            'city' => 'Bogotá',
            'payment_method_id' => $metodo->id,
            'items' => [['product_id' => $producto->id, 'quantity' => 2]],
        ]);
        $respuesta->assertCreated();
        $pedido = Order::query()->firstOrFail();
        $this->assertDatabaseMissing('receipts', ['order_id' => $pedido->id]);

        config(['filesystems.default' => 'local']);
        Storage::fake('local');
        Mail::fake();
        config(['services.wompi.events_secret' => 'eventos-secret-orvex']);
        $evento = [
            'timestamp' => 1737748800000,
            'data' => ['transaction' => [
                'id' => 'TRX-FACTURA-1',
                'reference' => $pedido->wompi_reference,
                'status' => 'APPROVED',
                'amount_in_cents' => $pedido->total * 100,
                'currency' => $pedido->currency,
            ]],
            'signature' => [
                'properties' => ['data.transaction.reference', 'data.transaction.status', 'data.transaction.amount_in_cents'],
                'checksum' => '',
            ],
        ];
        $cadena = '';
        foreach ($evento['signature']['properties'] as $propiedad) {
            $cadena .= (string) data_get($evento, $propiedad, '');
        }
        $cadena .= (string) $evento['timestamp'].'eventos-secret-orvex';
        $evento['signature']['checksum'] = hash('sha256', $cadena);
        $this->postJson('/api/webhooks/wompi', $evento, ['X-Event-Checksum' => $evento['signature']['checksum']])
            ->assertOk();

        $this->assertDatabaseHas('receipts', ['order_id' => $pedido->id]);
        $receipt = Receipt::query()->firstOrFail();
        $this->assertSame('Factura ORVEX', $receipt->snapshot['document_type']);
        $this->assertSame('Compradora Final', $receipt->snapshot['buyer']['name']);
        $this->assertSame('Bogotá', $receipt->snapshot['buyer']['city']);

        $this->withToken($token)->putJson('/api/profile', [
            'name' => 'Compradora Final',
            'phone' => '3001234567',
            'address' => 'Calle 1 # 2-3',
            'city' => 'Bogotá',
            'region' => 'Cundinamarca',
            'postal_code' => '110111',
        ])->assertOk()->assertJsonPath('profile.city', 'Bogotá');
    }

    public function test_ordinary_customer_can_save_and_list_masked_cards(): void
    {
        $cliente = User::factory()->create(['role' => 'customer', 'approval_status' => 'approved']);
        $token = $cliente->createToken('tarjetas')->plainTextToken;

        $this->withToken($token)->postJson('/api/saved-payment-methods', [
            'label' => 'Mi Visa',
            'brand' => 'visa',
            'last_four' => '4242',
            'expiry_month' => 12,
            'expiry_year' => 2030,
            'is_default' => true,
        ])->assertCreated()->assertJsonPath('payment_method.masked', '•••• 4242');

        $this->withToken($token)->getJson('/api/saved-payment-methods')
            ->assertOk()
            ->assertJsonCount(1, 'payment_methods')
            ->assertJsonPath('payment_methods.0.last_four', '4242');
    }

    public function test_ordinary_customer_can_buy_from_a_b2b_storefront_with_local_currency(): void
    {
        [$tienda, $producto] = $this->tiendaConInventario();
        $metodo = StorePaymentMethod::create([
            'store_id' => $tienda->id,
            'country' => 'Colombia',
            'method' => 'bank_transfer',
            'label' => 'Pago local de la tienda',
            'instructions' => 'Instrucciones de la tienda.',
            'enabled' => true,
        ]);
        $cliente = User::factory()->create(['role' => 'customer', 'approval_status' => 'approved']);

        $catalogo = $this->getJson("/api/stores/{$tienda->slug}");
        $catalogo->assertOk()
            ->assertJsonPath('store.currency', 'COP')
            ->assertJsonCount(1, 'products');

        $respuesta = $this->withToken($cliente->createToken('tienda')->plainTextToken)
            ->postJson("/api/stores/{$tienda->slug}/orders", [
                'customer' => ['name' => 'Comprador Tienda', 'email' => 'comprador@tienda.com', 'phone' => '3001112233'],
                'country' => 'Colombia',
                'shipping_address' => ['line1' => 'Calle 9', 'city' => 'Medellín'],
                'payment_method_id' => $metodo->id,
                'items' => [['product_id' => $producto->id, 'quantity' => 2]],
            ]);
        $respuesta->assertCreated();

        $this->assertDatabaseHas('store_orders', [
            'id' => $respuesta->json('order.id'),
            'user_id' => $cliente->id,
            'store_id' => $tienda->id,
        ]);
        $this->assertNotEmpty($respuesta->json('order.tracking_token'));
        $this->assertDatabaseHas('user_activity_notifications', [
            'user_id' => $cliente->id,
            'type' => 'store_order_confirmed',
        ]);

        $this->withToken($cliente->createToken('tienda2')->plainTextToken)
            ->getJson('/api/store-orders/mine')
            ->assertOk()
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath('orders.0.store_name', $tienda->name);
    }

    public function test_confirming_b2b_order_notifies_main_admin_for_dispatch(): void
    {
        $producto = $this->producto();
        $admin = User::factory()->create(['role' => 'admin', 'name' => 'Admin Principal']);
        $cliente = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
            'credit_limit' => 1000000,
            'country' => 'Colombia',
            'name' => 'Revendedor Uno',
        ]);

        $this->withToken($cliente->createToken('aviso-admin')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'credit_terms' => true,
                'city' => 'Medellín',
                'items' => [['product_id' => $producto->id, 'quantity' => 1]],
            ])
            ->assertCreated();

        $this->assertDatabaseHas('user_activity_notifications', [
            'user_id' => $admin->id,
            'type' => 'b2b_order_pending_dispatch',
        ]);

        $notificacion = UserActivityNotification::query()->where('user_id', $admin->id)->firstOrFail();
        $this->assertStringContainsString('Revendedor Uno', $notificacion->body);
        $this->assertStringContainsString('Medellín', $notificacion->body);
    }

    public function test_guest_store_order_without_payment_method_is_registered_as_credit(): void
    {
        [$tienda, $producto] = $this->tiendaConInventario();

        $respuesta = $this->postJson("/api/stores/{$tienda->slug}/orders", [
            'customer' => ['name' => 'Revendedor', 'email' => 'reventa@example.com', 'phone' => '3009998877'],
            'country' => 'Colombia',
            'shipping_address' => [
                'line1' => 'Bodega 4',
                'city' => 'Medellín',
                'state' => 'Antioquia',
                'postal_code' => '050001',
            ],
            'items' => [['product_id' => $producto->id, 'quantity' => 3]],
        ]);

        $respuesta->assertCreated()
            ->assertJsonPath('order.payment_method', 'Surtido a crédito · ORVEX coordina contigo')
            ->assertJsonPath('order.payment_status', 'por_cobrar');

        $this->assertDatabaseHas('user_activity_notifications', [
            'user_id' => $tienda->owner_user_id,
            'type' => 'store_order_received',
        ]);
    }

    private function producto(): Product
    {
        $categoria = ProductCategory::create([
            'name' => 'Gorras',
            'slug' => 'gorras-carrito-'.uniqid(),
            'icon' => 'G',
            'position' => 1,
        ]);

        return Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra de prueba',
            'reference' => 'CAP-CART-001',
            'description' => 'Producto disponible.',
            'base_price_cop' => 65000,
            'country_prices' => ['Colombia' => 65000, 'Panamá' => 35],
            'stock' => 10,
            'is_demo' => false,
            'is_published' => true,
        ]);
    }

    /**
     * @return array{0: Store, 1: Product}
     */
    private function tiendaConInventario(): array
    {
        $dueno = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
            'credit_limit' => 1000000,
            'country' => 'Colombia',
        ]);
        $tienda = Store::create([
            'owner_user_id' => $dueno->id,
            'name' => 'Tienda del carrito',
            'slug' => 'tienda-carrito-'.uniqid(),
            'status' => 'active',
        ]);
        $producto = $this->producto();
        StoreInventory::create([
            'store_id' => $tienda->id,
            'product_id' => $producto->id,
            'stock' => 8,
            'retail_prices' => ['Colombia' => 70000],
        ]);

        return [$tienda, $producto];
    }

    /** El checkout B2C persiste los datos completos de entrega en la orden. */
    public function test_checkout_b2c_guarda_datos_completos_de_entrega(): void
    {
        config([
            'services.wompi.public_key' => 'pub_test_checkout',
            'services.wompi.integrity_secret' => 'integrity_test_checkout',
        ]);
        $cliente = User::factory()->create([
            'role' => 'customer', 'approval_status' => 'approved',
            'country' => 'Colombia', 'email_verified_at' => now(),
        ]);
        $metodo = StorePaymentMethod::create([
            'store_id' => null, 'country' => 'Colombia', 'method' => 'wompi',
            'label' => 'Wompi', 'instructions' => 'Pago seguro', 'enabled' => true,
        ]);
        $producto = $this->producto();
        $token = $cliente->createToken('entrega')->plainTextToken;

        $this->withToken($token)->postJson('/api/orders', [
            'country' => 'Colombia',
            'city' => 'Ibagué',
            'payment_method_id' => $metodo->id,
            'shipping_recipient' => 'María López',
            'shipping_phone' => '3001234567',
            'shipping_department' => 'Tolima',
            'shipping_city' => 'Ibagué',
            'shipping_address' => 'Calle 10 # 4-25, Apto 301',
            'shipping_notes' => 'Portería del conjunto',
            'items' => [['product_id' => $producto->id, 'quantity' => 1]],
        ])->assertCreated();

        $this->assertDatabaseHas('orders', [
            'user_id' => $cliente->id,
            'shipping_recipient' => 'María López',
            'shipping_phone' => '3001234567',
            'shipping_department' => 'Tolima',
            'destination_city' => 'Ibagué',
            'destination_address' => 'Calle 10 # 4-25, Apto 301',
            'shipping_notes' => 'Portería del conjunto',
        ]);
    }
}
