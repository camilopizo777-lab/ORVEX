<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\StockReservation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Concurrencia: bloqueo pesimista sobre products y respeto de reservas de stock. */
class OrderConcurrencyTest extends TestCase
{
    use RefreshDatabase;

    public function test_stock_is_locked_with_lock_for_update_during_checkout(): void
    {
        $fuente = file_get_contents(app_path('Http/Controllers/Api/OrderController.php'));
        $this->assertIsString($fuente);
        $this->assertMatchesRegularExpression(
            '/Product::query\(\)[\s\S]{0,220}?lockForUpdate\(\)/',
            $fuente,
            'El bloqueo pesimista debe aplicarse sobre products para evitar sobreventa.'
        );
    }

    public function test_active_reservations_reduce_available_stock_before_ordering(): void
    {
        $producto = $this->producto(10);
        $orden = Order::create([
            'number' => 'ORV-TEST-RESERVA', 'user_id' => User::factory()->create()->id,
            'status' => 'pending', 'country' => 'Colombia', 'currency' => 'COP', 'total' => 0,
        ]);
        StockReservation::create([
            'product_id' => $producto->id,
            'order_id' => $orden->id,
            'quantity' => 8,
            'expires_at' => now()->addMinutes(10),
        ]);
        $cliente = User::factory()->create([
            'role' => 'b2b_customer', 'approval_status' => 'approved',
            'credit_limit' => 1000000, 'country' => 'Colombia',
        ]);

        $this->withToken($cliente->createToken('concurrencia')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'credit_terms' => true,
                'items' => [['product_id' => $producto->id, 'quantity' => 5]],
            ])
            ->assertUnprocessable()
            ->assertJsonPath('errors.items.0', 'Stock insuficiente para Gorra Test; disponible: 2.');
    }

    public function test_expired_reservations_do_not_block_new_orders(): void
    {
        $producto = $this->producto(10);
        $orden = Order::create([
            'number' => 'ORV-TEST-EXPIRADA', 'user_id' => User::factory()->create()->id,
            'status' => 'pending', 'country' => 'Colombia', 'currency' => 'COP', 'total' => 0,
        ]);
        StockReservation::create([
            'product_id' => $producto->id,
            'order_id' => $orden->id,
            'quantity' => 10,
            'expires_at' => now()->subMinute(),
        ]);
        $cliente = User::factory()->create([
            'role' => 'b2b_customer', 'approval_status' => 'approved',
            'credit_limit' => 1000000, 'country' => 'Colombia',
        ]);

        $this->withToken($cliente->createToken('exp')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'credit_terms' => true,
                'items' => [['product_id' => $producto->id, 'quantity' => 3]],
            ])
            ->assertCreated();

        // 1 orden dummy de la reserva + 1 orden creada por el checkout.
        $this->assertSame(2, Order::count());
    }

    private function producto(int $stock): Product
    {
        $categoria = ProductCategory::create([
            'name' => 'Gorras', 'slug' => 'gorras-conc', 'icon' => 'G', 'position' => 1,
        ]);

        return Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra Test',
            'reference' => 'CAP-CONC-001',
            'description' => 'Producto para prueba de concurrencia.',
            'base_price_cop' => 100000,
            'country_prices' => ['Colombia' => 100000],
            'stock' => $stock,
            'is_demo' => false,
            'is_published' => true,
        ]);
    }
}
