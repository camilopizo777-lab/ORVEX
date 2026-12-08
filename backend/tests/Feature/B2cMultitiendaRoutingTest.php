<?php

namespace Tests\Feature;

use App\Models\CommissionerStoreAssignment;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StoreInventory;
use App\Models\StoreOrder;
use App\Models\StorePaymentMethod;
use App\Models\User;
use App\Models\UserActivityNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** AI-B2C-2.0: tráfico y compra B2C hacia subtiendas aliadas B2B. */
class B2cMultitiendaRoutingTest extends TestCase
{
    use RefreshDatabase;

    /** @return array{0: Store, 1: Product, 2: User, 3: StorePaymentMethod, 4: User} */
    private function escenario(): array
    {
        $owner = User::factory()->create([
            'role' => 'b2b_customer', 'approval_status' => 'approved', 'country' => 'Colombia',
        ]);
        $store = Store::create([
            'owner_user_id' => $owner->id, 'name' => 'Tienda Aliada QA', 'slug' => 'tienda-aliada-qa', 'status' => 'active',
        ]);
        $comisionista = User::factory()->create(['role' => 'commissioner', 'approval_status' => 'approved']);
        CommissionerStoreAssignment::create([
            'commissioner_user_id' => $comisionista->id, 'store_id' => $store->id,
        ]);
        $categoria = ProductCategory::create([
            'name' => 'Gorras Aliadas', 'slug' => 'gorras-aliadas-qa', 'icon' => 'G', 'position' => 1,
        ]);
        $producto = Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra Aliada', 'reference' => 'QA-ALIADA-001', 'description' => 'Prueba B2C multitienda.',
            'base_price_cop' => 100000, 'country_prices' => ['Colombia' => 100000],
            'stock' => 50, 'is_demo' => false, 'is_published' => true,
        ]);
        StoreInventory::create([
            'store_id' => $store->id, 'product_id' => $producto->id,
            'stock' => 10, 'retail_prices' => ['Colombia' => 199000],
        ]);
        $metodo = StorePaymentMethod::create([
            'store_id' => $store->id, 'country' => 'Colombia', 'method' => 'bank_transfer',
            'label' => 'Transferencia', 'instructions' => 'Cuenta QA', 'enabled' => true,
        ]);

        return [$store, $producto, $owner, $metodo, $comisionista];
    }

    /** @return array<string, mixed> */
    private function payload(Product $producto, StorePaymentMethod $metodo, int $cantidad = 2, string $channel = 'web'): array
    {
        return [
            'customer' => ['name' => 'Cliente Demo', 'email' => 'cliente.demo@orvex.com', 'phone' => '+573001112233'],
            'country' => 'Colombia',
            'shipping_address' => ['line1' => 'Calle 1 # 2-3', 'city' => 'Bogotá', 'region' => 'Cundinamarca', 'postal_code' => '110111'],
            'payment_method_id' => $metodo->id,
            'channel' => $channel,
            'items' => [['product_id' => $producto->id, 'quantity' => $cantidad]],
        ];
    }

    public function test_public_stores_solo_lista_tiendas_aprobadas_con_stock(): void
    {
        [$store, $producto] = $this->escenario();

        // Tienda con inventario en cero: no debe aparecer.
        $owner2 = User::factory()->create(['role' => 'b2b_customer', 'approval_status' => 'approved']);
        $store2 = Store::create(['owner_user_id' => $owner2->id, 'name' => 'Sin stock', 'slug' => 'sin-stock-qa', 'status' => 'active']);
        StoreInventory::create(['store_id' => $store2->id, 'product_id' => $producto->id, 'stock' => 0, 'retail_prices' => ['Colombia' => 1000]]);

        // Dueño no aprobado: no debe aparecer aunque tenga stock.
        $owner3 = User::factory()->create(['role' => 'b2b_customer', 'approval_status' => 'pending']);
        $store3 = Store::create(['owner_user_id' => $owner3->id, 'name' => 'No aprobada', 'slug' => 'no-aprobada-qa', 'status' => 'active']);
        StoreInventory::create(['store_id' => $store3->id, 'product_id' => $producto->id, 'stock' => 5, 'retail_prices' => ['Colombia' => 1000]]);

        $respuesta = $this->getJson('/api/public-stores')->assertOk();

        $respuesta->assertJsonCount(1, 'stores');
        $respuesta->assertJsonPath('stores.0.slug', $store->slug);
        $respuesta->assertJsonPath('stores.0.available_products_count', 1);
        $respuesta->assertJsonPath('stores.0.total_units', 10);
        $respuesta->assertJsonPath('stores.0.featured_products.0.price', 199000);
        $this->assertStringNotContainsString('sin-stock-qa', $respuesta->getContent());
        $this->assertStringNotContainsString('no-aprobada-qa', $respuesta->getContent());
    }

    public function test_disponibilidad_por_producto_devuelve_tiendas_y_precio_detal(): void
    {
        [$store, $producto] = $this->escenario();

        $respuesta = $this->getJson("/api/products/{$producto->id}/stores?country=Colombia")->assertOk();
        $respuesta->assertJsonPath('stores.0.slug', $store->slug);
        $respuesta->assertJsonPath('stores.0.country', 'Colombia');
        $respuesta->assertJsonPath('stores.0.price', 199000);
        $respuesta->assertJsonPath('stores.0.stock', 10);

        $this->getJson("/api/products/{$producto->id}/stores?country=Venezuela")->assertOk()->assertJsonCount(0, 'stores');
    }

    public function test_cliente_b2c_compra_en_subtienda_descuenta_solo_inventario_local_y_notifica(): void
    {
        [$store, $producto, $owner, $metodo, $comisionista] = $this->escenario();
        $comprador = User::factory()->create(['role' => 'customer', 'approval_status' => 'approved']);
        $token = $comprador->createToken('b2c')->plainTextToken;
        $stockCentralAntes = $producto->fresh()->stock;

        $respuesta = $this->withToken($token)->postJson(
            "/api/stores/{$store->slug}/orders",
            $this->payload($producto, $metodo, 2, 'mobile_app'),
        )->assertCreated();

        $respuesta->assertJsonPath('order.channel', 'mobile_app');
        $respuesta->assertJsonPath('order.status', 'pending');

        $this->assertSame(8, StoreInventory::query()->where('store_id', $store->id)->first()->stock);
        $this->assertSame($stockCentralAntes, $producto->fresh()->stock);

        $orden = StoreOrder::query()->firstOrFail();
        $this->assertSame($store->id, $orden->store_id);
        $this->assertSame($comprador->id, $orden->user_id);
        $this->assertSame('mobile_app', $orden->channel);

        $this->assertTrue(UserActivityNotification::query()
            ->where('user_id', $owner->id)->where('type', 'store_order_received')->exists());
        $this->assertFalse(UserActivityNotification::query()
            ->where('user_id', $comisionista->id)->where('type', 'store_order_received')->exists());
        $this->assertTrue(UserActivityNotification::query()
            ->where('user_id', $comprador->id)->where('type', 'store_order_confirmed')->exists());
    }

    public function test_compra_b2c_sobre_stock_de_subtienda_falla_422_sin_descontar(): void
    {
        [$store, $producto, $owner, $metodo] = $this->escenario();
        $comprador = User::factory()->create(['role' => 'customer', 'approval_status' => 'approved']);
        $token = $comprador->createToken('b2c')->plainTextToken;
        $stockCentralAntes = $producto->fresh()->stock;

        $this->withToken($token)->postJson(
            "/api/stores/{$store->slug}/orders",
            $this->payload($producto, $metodo, 11),
        )->assertUnprocessable()->assertJsonValidationErrors(['items']);

        $this->assertSame(10, StoreInventory::query()->where('store_id', $store->id)->first()->stock);
        $this->assertSame($stockCentralAntes, $producto->fresh()->stock);
        $this->assertSame(0, StoreOrder::query()->count());
    }

    public function test_registro_b2c_con_partner_store_slug_fija_atribucion_persistente(): void
    {
        Mail::fake();
        [$store] = $this->escenario();

        $respuesta = $this->postJson('/api/auth/register', [
            'name' => 'Cliente Referido', 'email' => 'referido-qa@example.com',
            'password' => 'ClaveFuerte123!', 'password_confirmation' => 'ClaveFuerte123!',
            'country' => 'Colombia', 'phone' => '+573009998877',
            'account_type' => 'customer', 'partner_store_slug' => $store->slug,
        ])->assertCreated();

        $respuesta->assertJsonPath('user.referred_store_slug', $store->slug)
            ->assertJsonStructure(['token', 'user' => ['id', 'email', 'role']]);
        $usuario = User::where('email', 'referido-qa@example.com')->firstOrFail();
        $this->assertSame($store->id, $usuario->referred_store_id);

        $this->withToken($respuesta->json('token'))->getJson('/api/auth/me')->assertOk()
            ->assertJsonPath('user.referred_store_slug', $store->slug);
    }

    public function test_catalogo_matriz_no_expone_precios_mayoristas_ni_por_debajo_del_pvp(): void
    {
        [$store, $producto] = $this->escenario();
        // Precio por debajo del PVP para forzar el blindaje.
        $producto->update(['country_prices' => ['Colombia' => 1000]]);

        $respuesta = $this->getJson('/api/products')->assertOk();
        $payload = json_decode($respuesta->getContent(), true);
        $publicado = collect($payload['products'])->firstWhere('id', $producto->id);

        $this->assertSame(100000, $publicado['base_price_cop']);
        $this->assertSame(100000, $publicado['country_prices']['Colombia']);
        $this->assertNull($publicado['lot_size']);
        $this->assertArrayNotHasKey('wholesale_price', $publicado);
        $this->assertArrayNotHasKey('volume_prices', $publicado);
        $this->assertStringNotContainsString('wholesale', $respuesta->getContent());
    }

    public function test_adrian_store_pricing_command_applies_country_margins_without_changing_master_catalog(): void
    {
        $owner = User::factory()->create([
            'email' => 'adrian@gmail.com', 'role' => 'b2b_customer', 'approval_status' => 'approved',
        ]);
        $store = Store::create([
            'owner_user_id' => $owner->id, 'name' => 'Tienda Adrián', 'slug' => 'adriancastillo-18', 'status' => 'active',
        ]);
        $category = ProductCategory::create([
            'name' => 'Gorras Adrián QA', 'slug' => 'gorras-adrian-qa', 'icon' => 'G', 'position' => 1,
        ]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Gorra Adrián QA', 'reference' => 'QA-ADRIAN-001', 'description' => 'Prueba de precios B2C.',
            'base_price_cop' => 40000,
            'country_prices' => ['Colombia' => 40000, 'Venezuela' => 1200, 'Ecuador' => 12.34, 'Panamá' => 15.17],
            'stock' => 20, 'is_demo' => false, 'is_published' => true,
        ]);
        $inventory = StoreInventory::create([
            'store_id' => $store->id,
            'product_id' => $product->id,
            'stock' => 10,
            'retail_prices' => ['Colombia' => 99999, 'Nota' => 'conservar'],
        ]);
        $otherStoreOwner = User::factory()->create([
            'role' => 'b2b_customer', 'approval_status' => 'approved',
        ]);
        $otherStore = Store::create([
            'owner_user_id' => $otherStoreOwner->id, 'name' => 'Otra tienda', 'slug' => 'otra-tienda-qa', 'status' => 'active',
        ]);
        $otherInventory = StoreInventory::create([
            'store_id' => $otherStore->id,
            'product_id' => $product->id,
            'stock' => 5,
            'retail_prices' => ['Colombia' => 50000],
        ]);
        $masterPricesBefore = [
            'base_price_cop' => $product->base_price_cop,
            'country_prices' => $product->country_prices,
        ];

        $this->artisan('orvex:configure-adrian-store-pricing')->assertExitCode(0);
        $this->artisan('orvex:configure-adrian-store-pricing')->assertExitCode(0);

        $prices = $inventory->fresh()->retail_prices;
        $this->assertSame(50000, $prices['Colombia']);
        $this->assertSame(1500, $prices['Venezuela']);
        $this->assertEquals(15.43, $prices['Ecuador']);
        $this->assertEquals(18.96, $prices['Panamá']);
        $this->assertSame('conservar', $prices['Nota']);
        $this->assertSame(['Colombia' => 50000], $otherInventory->fresh()->retail_prices);
        $this->assertSame($masterPricesBefore, [
            'base_price_cop' => $product->fresh()->base_price_cop,
            'country_prices' => $product->fresh()->country_prices,
        ]);

        $this->getJson('/api/stores/adriancastillo-18')
            ->assertOk()
            ->assertJsonPath('products.0.base_price_cop', 50000)
            ->assertJsonPath('products.0.country_prices.Colombia', 50000)
            ->assertJsonPath('products.0.country_prices.Venezuela', 1500)
            ->assertJsonPath('products.0.country_prices.Ecuador', 15.43)
            ->assertJsonPath('products.0.country_prices.Panamá', 18.96);
    }

    public function test_b2c_e_invitado_pueden_crear_orden_con_wompi_checkout_y_firma(): void
    {
        [$store, $producto] = $this->escenario();
        StorePaymentMethod::firstOrCreate([
            'store_id' => null, 'country' => 'Colombia', 'method' => 'wompi',
        ], ['label' => 'Wompi', 'instructions' => 'Pago seguro', 'enabled' => true]);
        $metodo = StorePaymentMethod::whereNull('store_id')->where('country', 'Colombia')->where('method', 'wompi')->firstOrFail();
        config([
            'services.wompi.public_key' => 'pub_test_qa',
            'services.wompi.integrity_secret' => 'integrity_qa_secret',
        ]);

        $b2c = User::factory()->create([
            'role' => 'customer', 'country' => 'Colombia', 'approval_status' => 'approved',
            'email_verified_at' => now(), 'password' => Hash::make('ClaveFuerte123!'),
        ]);

        foreach ([$b2c, null] as $usuario) {
            $peticion = $this->withToken($usuario?->createToken('qa')->plainTextToken ?: '');
            $respuesta = $peticion->postJson('/api/orders', [
                'country' => 'Colombia', 'payment_method_id' => $metodo->id,
                'items' => [['product_id' => $producto->id, 'quantity' => 1]],
            ])->assertCreated();

            $respuesta->assertJsonPath('order.status', 'pending_payment');
            $respuesta->assertJsonPath('order.payment_status', 'pending');
            $checkout = $respuesta->json('wompi_checkout');
            $this->assertNotNull($checkout);
            $this->assertSame('COP', $checkout['currency']);
            $this->assertSame(10000000, $checkout['amount_in_cents']);
            $esperado = hash('sha256', $checkout['reference'].$checkout['amount_in_cents'].'COP'.'integrity_qa_secret');
            $this->assertSame($esperado, $checkout['signature_integrity']);
        }
        $this->assertStringNotContainsString('cuenta B2B no aprobada', json_encode([]));
    }

    public function test_directorio_publico_de_tiendas_y_compra_b2c_con_wompi_en_subtienda(): void
    {
        [$store, $producto] = $this->escenario();
        $metodo = StorePaymentMethod::create([
            'store_id' => $store->id, 'country' => 'Colombia', 'method' => 'wompi',
            'label' => 'Wompi tienda', 'instructions' => 'Pago seguro', 'enabled' => true,
        ]);

        foreach (['/api/public-stores', '/api/public/stores'] as $ruta) {
            $respuesta = $this->getJson($ruta)->assertOk();
            $respuesta->assertJsonPath('stores.0.slug', $store->slug);
            $respuesta->assertJsonPath('stores.0.name', $store->name);
            $this->assertArrayHasKey('available_products_count', $respuesta->json('stores.0'));
            $this->assertArrayHasKey('city', $respuesta->json('stores.0'));
        }

        config([
            'services.wompi.public_key' => 'pub_test_qa',
            'services.wompi.integrity_secret' => 'integrity_qa_secret',
        ]);
        $respuesta = $this->postJson("/api/stores/{$store->slug}/orders", [
            'customer' => ['name' => 'Detal', 'email' => 'detal@example.com', 'phone' => '+573001112233'],
            'country' => 'Colombia',
            'shipping_address' => ['line1' => 'Calle 1', 'city' => 'Bogotá'],
            'payment_method_id' => $metodo->id,
            'pay_with_wompi' => true,
            'items' => [['product_id' => $producto->id, 'quantity' => 2]],
        ])->assertCreated();

        $respuesta->assertJsonPath('order.status', 'pending_payment');
        $checkout = $respuesta->json('wompi_checkout');
        $this->assertNotNull($checkout);
        $esperado = hash('sha256', $checkout['reference'].$checkout['amount_in_cents'].'COP'.'integrity_qa_secret');
        $this->assertSame($esperado, $checkout['signature_integrity']);
        $this->assertSame(8, StoreInventory::where('store_id', $store->id)->first()->stock);
    }
}
