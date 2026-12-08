<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StoreInventory;
use App\Models\StoreOrder;
use App\Models\StorePaymentMethod;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StoreCustomerOrdersTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_can_place_store_order_at_seller_price_and_owner_can_confirm_payment(): void
    {
        [$store, $product, $owner, $method] = $this->createStore();

        $this->getJson("/api/stores/{$store->slug}")
            ->assertOk()
            ->assertJsonPath('products.0.base_price_cop', 199000)
            ->assertJsonPath('products.0.country_prices.Venezuela', 800)
            ->assertJsonPath('payment_methods.0.label', 'Transferencia bancaria')
            ->assertJsonPath('payment_methods.0.enabled', true);

        $response = $this->postJson("/api/stores/{$store->slug}/orders", $this->checkoutPayload($product, $method));
        $response->assertCreated()
            ->assertJsonPath('order.status', 'pending')
            ->assertJsonPath('order.payment_status', 'pending')
            ->assertJsonPath('order.total', 398000)
            ->assertJsonPath('order.payment_method', 'Transferencia bancaria')
            ->assertJsonPath('order.destination_city', 'Bogotá')
            ->assertJsonPath('order.destination.lat', 4.7110)
            ->assertJsonPath('payment_instructions', 'Cuenta de ahorros terminada en 4321.');
        $this->assertNotNull($response->json('order.estimated_arrival'));

        $order = StoreOrder::query()->firstOrFail();
        $this->assertSame(8, StoreInventory::query()->firstOrFail()->stock);
        $this->assertDatabaseHas('store_inventory_movements', [
            'store_order_id' => $order->id,
            'type' => 'order_reserved',
            'quantity_change' => -2,
        ]);

        $ownerToken = $owner->createToken('owner')->plainTextToken;
        $this->withToken($ownerToken)
            ->getJson('/api/stores/mine/orders')
            ->assertOk()
            ->assertJsonPath('orders.0.customer.email', 'buyer@example.com')
            ->assertJsonPath('orders.0.shipping_address.city', 'Bogotá');

        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($ownerToken)
            ->patchJson("/api/stores/mine/orders/{$order->id}", ['action' => 'confirm'])
            ->assertOk()
            ->assertJsonPath('order.status', 'confirmed')
            ->assertJsonPath('order.payment_status', 'verified_manually');

        $this->assertSame(8, StoreInventory::query()->firstOrFail()->stock);
        $this->assertDatabaseCount('orders', 0);
    }

    public function test_rejected_store_order_releases_reserved_stock_and_order_data_is_private(): void
    {
        [$store, $product, $owner, $method] = $this->createStore();
        $response = $this->postJson("/api/stores/{$store->slug}/orders", $this->checkoutPayload($product, $method))
            ->assertCreated();
        $orderId = $response->json('order.id');

        $otherOwner = User::factory()->create(['role' => 'b2b_customer', 'approval_status' => 'approved']);
        Store::create([
            'owner_user_id' => $otherOwner->id,
            'name' => 'Otra tienda',
            'slug' => 'otra-tienda',
            'status' => 'active',
        ]);
        $otherToken = $otherOwner->createToken('other-owner')->plainTextToken;
        $this->withToken($otherToken)
            ->getJson('/api/stores/mine/orders')
            ->assertOk()
            ->assertJsonCount(0, 'orders');

        $this->app['auth']->forgetGuards();
        $ownerToken = $owner->createToken('owner')->plainTextToken;
        $this->flushHeaders()->withToken($ownerToken)
            ->patchJson("/api/stores/mine/orders/{$orderId}", ['action' => 'reject'])
            ->assertOk()
            ->assertJsonPath('order.status', 'rejected')
            ->assertJsonPath('order.payment_status', 'not_received');

        $this->assertSame(10, StoreInventory::query()->firstOrFail()->stock);
        $this->assertDatabaseHas('store_inventory_movements', [
            'store_order_id' => $orderId,
            'type' => 'order_released',
            'quantity_change' => 2,
        ]);
    }

    public function test_guest_cannot_override_prices_or_buy_from_another_stores_payment_setup(): void
    {
        [$store, $product, , $method] = $this->createStore();
        $payload = $this->checkoutPayload($product, $method);
        $payload['items'][0]['unit_price'] = 1;
        $payload['payment_method_id'] = StorePaymentMethod::create([
            'store_id' => null,
            'country' => 'Colombia',
            'method' => 'bank_transfer',
            'label' => 'ORVEX transferencia',
            'instructions' => 'Configuración solo de ORVEX.',
            'enabled' => true,
        ])->id;

        $this->postJson("/api/stores/{$store->slug}/orders", $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['payment_method_id']);
        $this->assertDatabaseCount('store_orders', 0);
        $this->assertSame(10, StoreInventory::query()->firstOrFail()->stock);
    }

    public function test_store_owner_can_change_only_their_own_retail_prices_and_manual_payment_methods(): void
    {
        [$store, $product, $owner] = $this->createStore();
        $token = $owner->createToken('owner')->plainTextToken;
        $this->withToken($token)
            ->putJson("/api/stores/mine/inventory/{$product->id}/prices", [
                'retail_prices' => [
                    'Colombia' => 210000,
                    'Venezuela' => null,
                    'Ecuador' => 35,
                    'Panamá' => 40,
                ],
            ])
            ->assertOk()
            ->assertJsonPath('retail_prices.Colombia', 210000)
            ->assertJsonMissingPath('retail_prices.Venezuela');

        $this->withToken($token)
            ->putJson('/api/stores/mine/payment-methods', [
                'payment_methods' => [[
                    'country' => 'Colombia',
                    'method' => 'bank_deposit',
                    'label' => 'Depósito en efectivo',
                    'instructions' => 'Cuenta confirmada por el propietario.',
                    'enabled' => true,
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('payment_methods.0.method', 'bank_deposit');

        $this->getJson("/api/stores/{$store->slug}")
            ->assertOk()
            ->assertJsonPath('products.0.base_price_cop', 210000)
            ->assertJsonPath('payment_methods.0.label', 'Depósito en efectivo');

        $otherOwner = User::factory()->create(['role' => 'b2b_customer', 'approval_status' => 'approved']);
        Store::create([
            'owner_user_id' => $otherOwner->id,
            'name' => 'Otra tienda',
            'slug' => 'otra-tienda',
            'status' => 'active',
        ]);
        $otherToken = $otherOwner->createToken('other-owner')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($otherToken)
            ->putJson("/api/stores/mine/inventory/{$product->id}/prices", [
                'retail_prices' => ['Colombia' => 1],
            ])
            ->assertNotFound();
    }

    public function test_admin_configures_separate_orvex_payment_methods_for_the_b2b_catalog(): void
    {
        [, $product, , $storeMethod] = $this->createStore();
        $admin = User::factory()->create(['role' => 'admin']);
        $adminToken = $admin->createToken('admin')->plainTextToken;
        $this->withToken($adminToken)
            ->putJson('/api/admin/payment-methods', [
                'payment_methods' => [[
                    'country' => 'Colombia',
                    'method' => 'bank_transfer',
                    'label' => 'Transferencia ORVEX',
                    'instructions' => 'Cuenta empresarial confirmada de ORVEX.',
                    'enabled' => true,
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('payment_methods.0.label', 'Transferencia ORVEX');

        $this->getJson('/api/products')
            ->assertOk()
            ->assertJsonPath('payment_methods.0.label', 'Transferencia ORVEX')
            ->assertJsonPath('payment_methods.0.enabled', true);

        $customer = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
            'country' => 'Colombia',
        ]);
        $customerToken = $customer->createToken('b2b-customer')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($customerToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'payment_method_id' => StorePaymentMethod::query()->whereNull('store_id')->firstOrFail()->id,
                'items' => [['product_id' => $product->id, 'quantity' => 1]],
            ])
            ->assertCreated()
            ->assertJsonPath('order.payment_method', 'Transferencia ORVEX')
            ->assertJsonPath('payment_instructions', 'Cuenta empresarial confirmada de ORVEX.');

        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($customerToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'payment_method_id' => $storeMethod->id,
                'items' => [['product_id' => $product->id, 'quantity' => 1]],
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['payment_method_id']);
    }

    private function createStore(): array
    {
        $owner = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
        ]);
        $store = Store::create([
            'owner_user_id' => $owner->id,
            'name' => 'Tienda Demo',
            'slug' => 'tienda-demo',
            'status' => 'active',
        ]);
        $category = ProductCategory::create([
            'name' => 'Herramientas',
            'slug' => 'herramientas-tienda',
            'icon' => 'H',
            'position' => 1,
        ]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Taladro',
            'reference' => 'DRILL-STORE-001',
            'description' => 'Taladro para prueba de venta en tienda.',
            'base_price_cop' => 100000,
            'country_prices' => ['Colombia' => 100000, 'Venezuela' => 700],
            'stock' => 10,
            'is_demo' => false,
            'is_published' => true,
        ]);
        StoreInventory::create([
            'store_id' => $store->id,
            'product_id' => $product->id,
            'stock' => 10,
            'retail_prices' => ['Colombia' => 199000, 'Venezuela' => 800],
        ]);
        $method = StorePaymentMethod::create([
            'store_id' => $store->id,
            'country' => 'Colombia',
            'method' => 'bank_transfer',
            'label' => 'Transferencia bancaria',
            'instructions' => 'Cuenta de ahorros terminada en 4321.',
            'enabled' => true,
        ]);

        return [$store, $product, $owner, $method];
    }

    private function checkoutPayload(Product $product, StorePaymentMethod $method): array
    {
        return [
            'customer' => [
                'name' => 'Comprador Invitado',
                'email' => 'buyer@example.com',
                'phone' => '+573001112233',
            ],
            'country' => 'Colombia',
            'shipping_address' => [
                'line1' => 'Calle 10 # 20-30',
                'city' => 'Bogotá',
                'region' => 'Cundinamarca',
                'postal_code' => '110111',
            ],
            'payment_method_id' => $method->id,
            'items' => [
                ['product_id' => $product->id, 'quantity' => 2],
            ],
        ];
    }
}
