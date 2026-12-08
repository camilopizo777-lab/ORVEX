<?php

namespace Tests\Feature;

use App\Models\Coupon;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\ShippingRate;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CartPricingTest extends TestCase
{
    use RefreshDatabase;

    public function test_quote_applies_coupon_shipping_and_tax_server_side(): void
    {
        $category = ProductCategory::create(['name' => 'P', 'slug' => 'p', 'icon' => '🧢', 'position' => 1]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Gorra', 'reference' => 'P-1', 'description' => 'x',
            'base_price_cop' => 100000, 'stock' => 20, 'is_published' => true, 'is_demo' => false,
        ]);
        ShippingRate::create([
            'country' => 'Colombia', 'city' => 'Bogotá', 'shipping_cost' => 10000,
            'free_from' => 500000, 'tax_rate' => 19, 'enabled' => true,
        ]);
        Coupon::create([
            'code' => 'ORVEX10', 'type' => 'percent', 'value' => 10,
            'minimum_total' => 0, 'enabled' => true,
        ]);

        $user = User::factory()->create([
            'role' => 'b2b_customer', 'approval_status' => 'approved', 'country' => 'Colombia',
        ]);
        $token = $user->createToken('test')->plainTextToken;

        $response = $this->withToken($token)->postJson('/api/v1/cart/quote', [
            'country' => 'Colombia',
            'city' => 'Bogotá',
            'coupon' => 'orvex10',
            'items' => [['product_id' => $product->id, 'quantity' => 2]],
        ]);

        $response->assertOk()
            ->assertJsonPath('subtotal', 200000)
            ->assertJsonPath('descuento', 20000)
            ->assertJsonPath('base', 180000)
            ->assertJsonPath('envio', 10000)
            ->assertJsonPath('tasa_impuesto', 19)
            ->assertJsonPath('impuestos', 34200)
            ->assertJsonPath('total', 224200);

        $invalid = $this->withToken($token)->postJson('/api/v1/cart/quote', [
            'country' => 'Colombia',
            'coupon' => 'NOEXISTE',
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ]);
        $invalid->assertStatus(422)->assertJsonValidationErrors('coupon');
    }
}
