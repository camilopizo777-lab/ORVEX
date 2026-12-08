<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StoreInventory;
use App\Models\StorePaymentMethod;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** TC-BB-01..04: límites de cantidad y correo, con excepción mayorista B2B. */
class ValidationBoundaryTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_cannot_order_more_than_100_units_per_item(): void
    {
        $producto = $this->producto();
        $metodo = StorePaymentMethod::create([
            'store_id' => null,
            'country' => 'Colombia',
            'method' => 'bank_transfer',
            'label' => 'Transferencia',
            'instructions' => 'Cuenta 123',
            'enabled' => true,
        ]);
        $b2c = User::factory()->create(['role' => 'customer', 'country' => 'Colombia']);

        $this->withToken($b2c->createToken('b2c')->plainTextToken)
            ->postJson('/api/orders', [
            'country' => 'Colombia',
            'payment_method_id' => $metodo->id,
            'items' => [['product_id' => $producto->id, 'quantity' => 101]],
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['items.0.quantity']);
    }

    public function test_b2b_wholesaler_keeps_10000_unit_limit(): void
    {
        $producto = $this->producto();
        $cliente = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
            'credit_limit' => 100000000,
            'country' => 'Colombia',
        ]);

        $this->withToken($cliente->createToken('mayorista')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'credit_terms' => true,
                'items' => [['product_id' => $producto->id, 'quantity' => 101]],
            ])
            ->assertCreated()
            ->assertJsonPath('order.items.0.quantity', 101);
    }

    public function test_zero_or_negative_quantity_is_rejected_everywhere(): void
    {
        $producto = $this->producto();
        $cliente = User::factory()->create([
            'role' => 'b2b_customer', 'approval_status' => 'approved',
            'credit_limit' => 1000000, 'country' => 'Colombia',
        ]);

        foreach ([0, -1] as $cantidad) {
            $this->withToken($cliente->createToken('cantidad')->plainTextToken)
                ->postJson('/api/orders', [
                    'country' => 'Colombia',
                    'credit_terms' => true,
                    'items' => [['product_id' => $producto->id, 'quantity' => $cantidad]],
                ])
                ->assertUnprocessable()
                ->assertJsonValidationErrors(['items.0.quantity']);
        }
    }

    public function test_invalid_email_is_rejected_on_storefront_checkout(): void
    {
        $producto = $this->producto();
        $owner = User::factory()->create(['role' => 'b2b_customer', 'approval_status' => 'approved']);
        Store::create([
            'owner_user_id' => $owner->id,
            'name' => 'Tienda Validation',
            'slug' => 'tienda-validation',
            'status' => 'active',
        ]);
        StoreInventory::create([
            'store_id' => Store::first()->id,
            'product_id' => $producto->id,
            'stock' => 10,
            'retail_prices' => ['Colombia' => 150000],
        ]);

        $this->postJson('/api/stores/tienda-validation/orders', [
            'customer' => ['name' => 'Ana', 'email' => 'correo-invalido', 'phone' => '3001234567'],
            'shipping_address' => ['line1' => 'Calle 1', 'city' => 'Bogotá'],
            'country' => 'Colombia',
            'items' => [['product_id' => $producto->id, 'quantity' => 1]],
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['customer.email']);
    }

    private function producto(): Product
    {
        $categoria = ProductCategory::create([
            'name' => 'Gorras', 'slug' => 'gorras-val', 'icon' => 'G', 'position' => 1,
        ]);

        return Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra Test',
            'reference' => 'CAP-VAL-001',
            'description' => 'Producto para prueba de límites.',
            'base_price_cop' => 100000,
            'country_prices' => ['Colombia' => 100000],
            'stock' => 50000,
            'is_demo' => false,
            'is_published' => true,
        ]);
    }
}
