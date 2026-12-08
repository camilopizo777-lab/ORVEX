<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StorePaymentMethod;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrderDispatchTrackingTest extends TestCase
{
    use RefreshDatabase;

    public function test_b2b_order_is_registered_and_tracked_then_dispatched_to_customer_store(): void
    {
        $category = ProductCategory::create(['name' => 'Pruebas', 'slug' => 'pruebas', 'icon' => '🧢', 'position' => 1]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Gorra prueba', 'reference' => 'TEST-1', 'description' => 'Producto de prueba',
            'base_price_cop' => 50000, 'stock' => 10, 'is_published' => true, 'is_demo' => false,
        ]);
        StorePaymentMethod::create([
            'store_id' => null, 'country' => 'Colombia', 'method' => 'bank_transfer',
            'label' => 'Transferencia', 'instructions' => 'Instrucciones', 'enabled' => true,
        ]);

        $customer = User::factory()->create([
            'role' => 'b2b_customer', 'approval_status' => 'approved', 'country' => 'Colombia',
        ]);
        $admin = User::factory()->create(['role' => 'admin', 'approval_status' => 'approved']);

        $store = Store::create([
            'owner_user_id' => $customer->id, 'name' => 'Tienda prueba',
            'slug' => 'tienda-prueba', 'status' => 'active',
        ]);
        $customer->update(['store_id' => $store->id]);

        $customerToken = $customer->createToken('test')->plainTextToken;
        $adminToken = $admin->createToken('test')->plainTextToken;

        $response = $this->withToken($customerToken)->postJson('/api/orders', [
            'country' => 'Colombia',
            'payment_method_id' => StorePaymentMethod::whereNull('store_id')->value('id'),
            'items' => [['product_id' => $product->id, 'quantity' => 2]],
        ]);
        $response->assertCreated();
        $orderId = $response->json('order.id');
        $this->assertDatabaseHas('user_activity_notifications', [
            'user_id' => $customer->id,
            'type' => 'order_confirmed',
        ]);

        $tracking = $this->withToken($customerToken)->getJson("/api/orders/{$orderId}/tracking");
        $tracking->assertOk()->assertJsonPath('shipping_status', 'pendiente_despacho');
        $this->assertCount(1, $tracking->json('events'));

        $this->app['auth']->forgetGuards();
        $dispatch = $this->withToken($adminToken)->patchJson("/api/admin/orders/{$orderId}/despachar", [
            'destination_city' => 'Medellín',
        ]);
        $dispatch->assertOk()->assertJsonPath('shipping_status', 'en_transito');
        $this->assertNotNull($dispatch->json('estimated_arrival'));
        $this->assertDatabaseHas('user_activity_notifications', [
            'user_id' => $customer->id,
            'type' => 'order_shipped',
        ]);

        $this->assertDatabaseHas('orders', [
            'id' => $orderId, 'status' => 'confirmed', 'shipping_status' => 'en_transito',
        ]);
        $this->assertDatabaseHas('store_inventory', [
            'store_id' => $store->id, 'product_id' => $product->id, 'stock' => 2,
        ]);
        $this->assertDatabaseHas('products', [
            'id' => $product->id, 'stock' => 8,
        ]);

        $this->app['auth']->forgetGuards();
        $final = $this->withToken($customerToken)->getJson("/api/orders/{$orderId}/tracking");
        $final->assertOk()->assertJsonPath('shipping_status', 'en_transito');
        $this->assertCount(2, $final->json('events'));

        $this->app['auth']->forgetGuards();
        $deliver = $this->withToken($adminToken)->patchJson("/api/admin/orders/{$orderId}/entregar");
        $deliver->assertOk()->assertJsonPath('shipping_status', 'entregado');

        $this->app['auth']->forgetGuards();
        $done = $this->withToken($customerToken)->getJson("/api/orders/{$orderId}/tracking");
        $done->assertOk()->assertJsonPath('shipping_status', 'entregado');
        $this->assertCount(3, $done->json('events'));
    }
}
