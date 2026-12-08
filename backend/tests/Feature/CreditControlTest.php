<?php

namespace Tests\Feature;

use App\Models\CreditMovement;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\ProductVolumePrice;
use App\Models\StorePaymentMethod;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CreditControlTest extends TestCase
{
    use RefreshDatabase;

    public function test_volume_price_is_recalculated_ignoring_frontend_price(): void
    {
        [$cliente, $producto] = $this->contexto(credito: 1000000);
        ProductVolumePrice::create([
            'product_id' => $producto->id,
            'country' => 'Colombia',
            'minimum_quantity' => 10,
            'unit_price' => 40000,
        ]);

        $respuesta = $this->withToken($cliente->createToken('precio')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'credit_terms' => true,
                'items' => [
                    ['product_id' => $producto->id, 'quantity' => 12, 'unit_price' => 1],
                ],
            ]);

        $respuesta->assertCreated();
        $pedido = Order::query()->firstOrFail();
        $this->assertSame(480000, $pedido->total);
        $this->assertSame(40000, $pedido->items()->first()->unit_price);
        $this->assertSame(480000, $cliente->fresh()->current_debt);
        $this->assertDatabaseHas('credit_movements', [
            'user_id' => $cliente->id,
            'type' => CreditMovement::TIPO_SALE,
            'amount' => 480000,
        ]);
    }

    public function test_order_is_blocked_when_total_plus_debt_exceeds_credit_limit(): void
    {
        [$cliente, $producto] = $this->contexto(credito: 100000, deuda: 60000);

        $this->withToken($cliente->createToken('cupo')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'credit_terms' => true,
                'items' => [['product_id' => $producto->id, 'quantity' => 2]],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('credit_terms');

        $this->assertSame(60000, $cliente->fresh()->current_debt);
        $this->assertSame(0, Order::query()->count());
    }

    public function test_admin_can_assign_limit_and_register_payment_reducing_debt(): void
    {
        [$cliente] = $this->contexto(credito: 0, deuda: 120000);
        $admin = User::factory()->create(['role' => 'admin']);
        $tokenAdmin = $admin->createToken('admin')->plainTextToken;

        $this->withToken($tokenAdmin)->putJson("/api/admin/credit/{$cliente->id}/limit", ['credit_limit' => 500000])
            ->assertOk()->assertJsonPath('credit_limit', 500000);

        $this->withToken($tokenAdmin)->postJson("/api/admin/credit/{$cliente->id}/payments", [
            'amount' => 50000,
            'note' => 'Abono de prueba',
        ])->assertCreated()->assertJsonPath('current_debt', 70000);

        $this->assertDatabaseHas('credit_movements', [
            'user_id' => $cliente->id,
            'type' => CreditMovement::TIPO_PAYMENT,
            'amount' => 50000,
        ]);
        $this->withToken($tokenAdmin)->getJson('/api/admin/credit')
            ->assertOk()->assertJsonPath('customers.0.available_credit', 430000);
    }

    public function test_b2b_customer_can_see_credit_and_movements_but_cannot_assign_limit(): void
    {
        [$cliente] = $this->contexto(credito: 500000, deuda: 100000);
        $token = $cliente->createToken('ver')->plainTextToken;

        $this->withToken($token)->getJson('/api/credit/mine')
            ->assertOk()
            ->assertJsonPath('credit_limit', 500000)
            ->assertJsonPath('current_debt', 100000)
            ->assertJsonPath('available_credit', 400000);

        $this->app['auth']->forgetGuards();
        $this->withToken($token)->putJson("/api/admin/credit/{$cliente->id}/limit", ['credit_limit' => 9999999])
            ->assertStatus(403);
    }

    public function test_rejecting_credit_order_releases_debt_and_records_reversal(): void
    {
        [$cliente, $producto] = $this->contexto(credito: 1000000);
        $admin = User::factory()->create(['role' => 'admin']);
        $this->withToken($cliente->createToken('pedido')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'credit_terms' => true,
                'items' => [['product_id' => $producto->id, 'quantity' => 2]],
            ])->assertCreated();
        $pedido = Order::query()->firstOrFail();
        $this->assertSame(130000, $cliente->fresh()->current_debt);

        $this->app['auth']->forgetGuards();
        $this->withToken($admin->createToken('admin')->plainTextToken)
            ->patchJson("/api/admin/orders/{$pedido->id}/reject")
            ->assertOk();

        $this->assertSame(0, $cliente->fresh()->current_debt);
        $this->assertDatabaseHas('credit_movements', [
            'user_id' => $cliente->id,
            'type' => CreditMovement::TIPO_REVERSAL,
            'amount' => 130000,
        ]);
    }

    /** @return array{0: User, 1: Product} */
    private function contexto(int $credito, int $deuda = 0): array
    {
        $cliente = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
            'country' => 'Colombia',
            'credit_limit' => $credito,
            'current_debt' => $deuda,
        ]);
        StorePaymentMethod::create([
            'store_id' => null,
            'country' => 'Colombia',
            'method' => 'bank_transfer',
            'label' => 'Transferencia ORVEX',
            'instructions' => 'Instrucciones.',
            'enabled' => true,
        ]);
        $categoria = ProductCategory::create(['name' => 'Gorras', 'slug' => 'gorras-credito', 'icon' => 'G', 'position' => 1]);
        $producto = Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra Crédito',
            'reference' => 'CAP-CRED-001',
            'description' => 'Producto de prueba.',
            'base_price_cop' => 65000,
            'country_prices' => ['Colombia' => 65000],
            'stock' => 50,
            'is_demo' => false,
            'is_published' => true,
        ]);

        return [$cliente, $producto];
    }
}
