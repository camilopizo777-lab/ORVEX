<?php

namespace Tests\Feature;

use App\Models\CreditMovement;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StoreInventory;
use App\Models\StoreInventoryMovement;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Alineación comercial: ciclo B2B con surtido, pagos locales por país e historial. */
class CommerceAlignmentTest extends TestCase
{
    use RefreshDatabase;

    public function test_b2b_order_flow_goes_from_revision_to_in_process_and_restocks_store(): void
    {
        [$cliente, $admin, $producto] = $this->escenarioB2B();

        $respuesta = $this->withToken($cliente->createToken('b2b')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia', 'credit_terms' => true,
                'items' => [['product_id' => $producto->id, 'quantity' => 6]],
            ])->assertCreated();

        $pedido = Order::findOrFail($respuesta->json('order.id'));
        $this->assertSame('pendiente_revision', $pedido->revision_status);

        $this->app['auth']->forgetGuards();
        $confirmacion = $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/orders/{$pedido->id}/confirm", []);
        if ($confirmacion->status() !== 200) {
            fwrite(STDERR, 'CONFIRM '.$confirmacion->status().': '.substr($confirmacion->getContent(), 0, 300)."\n");
        }
        $confirmacion->assertOk();

        $pedido->refresh();
        $this->assertSame('aprobado', $pedido->revision_status);
        $this->assertSame('en_proceso', $pedido->shipping_status);
        $this->assertDatabaseHas('order_tracking_events', [
            'order_id' => $pedido->id, 'status' => 'en_proceso',
        ]);

        $tienda = Store::where('owner_user_id', $cliente->id)->firstOrFail();
        $this->assertSame(6, (int) StoreInventory::where('store_id', $tienda->id)
            ->where('product_id', $producto->id)->firstOrFail()->stock);

        // El surtido es idempotente: entregar no duplica unidades.
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/orders/{$pedido->id}/despachar", ['city' => 'Bogotá'])
            ->assertOk();
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/orders/{$pedido->id}/entregar", [])
            ->assertOk();

        $this->assertSame(6, (int) StoreInventory::where('store_id', $tienda->id)
            ->where('product_id', $producto->id)->firstOrFail()->stock);
        $this->assertSame(1, StoreInventoryMovement::where('order_id', $pedido->id)
            ->where('type', 'purchase')->count());
    }

    public function test_order_history_exposes_resolved_product_image_url(): void
    {
        [$cliente, , $producto] = $this->escenarioB2B();
        $producto->update(['image_url' => 'imagenes/catalog/products/GOR-01-01.webp']);

        $this->withToken($cliente->createToken('historial')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia', 'credit_terms' => true,
                'items' => [['product_id' => $producto->id, 'quantity' => 2]],
            ])->assertCreated();

        $respuesta = $this->withToken($cliente->createToken('historial2')->plainTextToken)
            ->getJson('/api/orders/mine')
            ->assertOk();

        $item = $respuesta->json('orders.0.items.0');
        $this->assertNotEmpty($item['image_url']);
        $this->assertSame($item['image_url'], $item['product']['image_url']);
    }

    public function test_b2b_without_credit_line_can_submit_supply_request_for_review(): void
    {
        [$cliente, $admin, $producto] = $this->escenarioB2B();
        $cliente->update(['credit_limit' => 0, 'current_debt' => 0]);

        $respuesta = $this->withToken($cliente->createToken('sin-cupo')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia', 'credit_terms' => true,
                'items' => [['product_id' => $producto->id, 'quantity' => 25]],
            ])
            ->assertCreated();

        $pedido = Order::findOrFail($respuesta->json('order.id'));
        $this->assertSame('pendiente_revision', $pedido->revision_status);
        $this->assertSame('sin_pago', $pedido->payment_status);
        $this->assertSame(0, (int) $cliente->fresh()->current_debt);
        $this->assertSame(0, CreditMovement::where('user_id', $cliente->id)->count());
        $this->assertStringContainsString('revisión', $respuesta->json('message'));

        // Con línea de crédito insuficiente, el bloqueo existente se mantiene.
        $cliente->update(['credit_limit' => 1000, 'current_debt' => 0]);
        $this->withToken($cliente->createToken('con-cupo')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia', 'credit_terms' => true, 'use_credit' => true,
                'items' => [['product_id' => $producto->id, 'quantity' => 50]],
            ])
            ->assertUnprocessable()
            ->assertJsonPath('errors.credit_terms.0', 'Cupo insuficiente. Disponible: 1.000 · Solicitado: 5.000.000.');
    }

    public function test_local_payment_checkout_for_ecuador_panama_and_venezuela(): void
    {
        foreach ([
            ['Ecuador', 'USD', 'paypal'],
            ['Panamá', 'USD', 'stripe'],
            ['Venezuela', 'VES', 'zelle'],
        ] as [$pais, $moneda, $proveedor]) {
            $cliente = User::factory()->create(['role' => 'customer', 'country' => $pais]);
            $producto = $this->producto();
            $pedido = Order::create([
                'number' => 'ORV-'.fake()->unique()->bothify('######'),
                'user_id' => $cliente->id, 'status' => 'pending',
                'revision_status' => 'no_aplica', 'shipping_status' => 'pendiente_despacho',
                'country' => $pais, 'currency' => $moneda, 'total' => 150000,
                'payment_method_label' => 'Demo', 'payment_status' => 'pendiente',
            ]);

            $this->app['auth']->forgetGuards();
            $respuesta = $this->actingAs($cliente, 'sanctum')
                ->postJson("/api/orders/{$pedido->id}/local-payment/checkout", ['provider' => $proveedor])
                ->assertOk()
                ->assertJsonPath('provider', $proveedor)
                ->assertJsonPath('currency', $moneda)
                ->assertJsonPath('sandbox', true);

            $this->assertNotEmpty($respuesta->json('reference'));
            $this->assertSame('pendiente_verificacion', $pedido->fresh()->payment_status);
        }
    }

    public function test_local_payment_confirmation_approves_order(): void
    {
        $cliente = User::factory()->create(['role' => 'customer', 'country' => 'Ecuador']);
        $pedido = Order::create([
            'number' => 'ORV-'.fake()->unique()->bothify('######'),
            'user_id' => $cliente->id, 'status' => 'pending',
            'revision_status' => 'no_aplica', 'shipping_status' => 'pendiente_despacho',
            'country' => 'Ecuador', 'currency' => 'USD', 'total' => 55000,
            'payment_method_label' => 'Demo', 'payment_status' => 'pendiente',
        ]);

        $this->withToken($cliente->createToken('b2c')->plainTextToken)
            ->postJson("/api/orders/{$pedido->id}/local-payment/confirm", [
                'reference' => 'ORVEX-TEST-001', 'approved' => true,
            ])->assertOk();

        $this->assertSame('aprobado', $pedido->fresh()->payment_status);
    }

    /** @return array{0: User, 1: User, 2: Product} */
    private function escenarioB2B(): array
    {
        $cliente = User::factory()->create([
            'role' => 'b2b_customer', 'approval_status' => 'approved',
            'credit_limit' => 10000000, 'country' => 'Colombia',
        ]);
        $admin = User::factory()->create(['role' => 'admin']);
        Store::create([
            'owner_user_id' => $cliente->id, 'name' => 'Tienda Cliente',
            'slug' => 'tienda-cliente-'.$cliente->id, 'status' => 'active',
        ]);

        return [$cliente, $admin, $this->producto()];
    }

    private function producto(): Product
    {
        $categoria = ProductCategory::create([
            'name' => 'Gorras '.fake()->unique()->numberBetween(1, 99999),
            'slug' => 'gorras-comercio-'.fake()->unique()->numberBetween(1, 99999),
            'icon' => 'G', 'position' => 1,
        ]);

        return Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra Comercio', 'reference' => fake()->unique()->bothify('CAP-#####'),
            'description' => 'Producto de prueba comercial.',
            'base_price_cop' => 100000, 'country_prices' => ['Colombia' => 100000, 'Ecuador' => 30, 'Panamá' => 30, 'Venezuela' => 50],
            'stock' => 500, 'is_demo' => false, 'is_published' => true,
        ]);
    }
}
