<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Idempotencia: un mismo Idempotency-Key no crea pedidos duplicados. */
class IdempotencyTest extends TestCase
{
    use RefreshDatabase;

    public function test_same_key_replays_first_response_without_duplicate_order(): void
    {
        $producto = $this->producto();
        $cliente = User::factory()->create([
            'role' => 'b2b_customer', 'approval_status' => 'approved',
            'credit_limit' => 1000000, 'country' => 'Colombia',
        ]);
        $token = $cliente->createToken('idem')->plainTextToken;
        $payload = [
            'country' => 'Colombia',
            'credit_terms' => true,
            'items' => [['product_id' => $producto->id, 'quantity' => 2]],
        ];

        $primera = $this->withToken($token)
            ->withHeader('Idempotency-Key', 'pedido-unico-0001')
            ->postJson('/api/orders', $payload)
            ->assertCreated();

        $segunda = $this->withToken($token)
            ->withHeader('Idempotency-Key', 'pedido-unico-0001')
            ->postJson('/api/orders', $payload)
            ->assertCreated()
            ->assertHeader('X-Idempotent-Replay', 'true');

        $this->assertSame(1, Order::count());
        $this->assertSame(
            $primera->json('order.id'),
            $segunda->json('order.id')
        );
    }

    public function test_invalid_idempotency_key_is_rejected(): void
    {
        $cliente = User::factory()->create([
            'role' => 'b2b_customer', 'approval_status' => 'approved',
            'country' => 'Colombia',
        ]);

        $this->withToken($cliente->createToken('idem')->plainTextToken)
            ->withHeader('Idempotency-Key', 'x')
            ->postJson('/api/orders', [
                'country' => 'Colombia', 'credit_terms' => true, 'items' => [],
            ])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Idempotency-Key no válida.');
    }

    public function test_requests_without_key_are_not_deduplicated(): void
    {
        $producto = $this->producto();
        $cliente = User::factory()->create([
            'role' => 'b2b_customer', 'approval_status' => 'approved',
            'credit_limit' => 1000000, 'country' => 'Colombia',
        ]);

        for ($i = 0; $i < 2; $i++) {
            $this->withToken($cliente->createToken('idem')->plainTextToken)
                ->postJson('/api/orders', [
                    'country' => 'Colombia', 'credit_terms' => true,
                    'items' => [['product_id' => $producto->id, 'quantity' => 1]],
                ])
                ->assertCreated();
        }

        $this->assertSame(2, Order::count());
    }

    private function producto(): Product
    {
        $categoria = ProductCategory::create([
            'name' => 'Gorras', 'slug' => 'gorras-idem', 'icon' => 'G', 'position' => 1,
        ]);

        return Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra Test',
            'reference' => 'CAP-IDEM-001',
            'description' => 'Producto para prueba de idempotencia.',
            'base_price_cop' => 100000,
            'country_prices' => ['Colombia' => 100000],
            'stock' => 100,
            'is_demo' => false,
            'is_published' => true,
        ]);
    }
}
