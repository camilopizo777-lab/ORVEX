<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StoreInventory;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProductImageUploadTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_upload_and_replace_a_catalog_image(): void
    {
        Storage::fake('public');
        $category = ProductCategory::create([
            'name' => 'Electrodomésticos',
            'slug' => 'electrodomesticos',
            'icon' => '⚡',
            'position' => 0,
        ]);
        $admin = User::factory()->create(['role' => 'admin']);
        $token = $admin->createToken('test')->plainTextToken;
        $response = $this->withToken($token)->post('/api/admin/products', [
            'name' => 'Licuadora',
            'reference' => 'BLENDER-IMAGE-001',
            'product_category_id' => $category->id,
            'description' => 'Licuadora de prueba.',
            'base_price_cop' => 120000,
            'stock' => 5,
            'image' => UploadedFile::fake()->image('licuadora.png'),
        ]);

        $response->assertCreated();
        $product = Product::where('reference', 'BLENDER-IMAGE-001')->firstOrFail();
        $this->assertStringContainsString('/storage/products/catalog/uploads/', $product->image_url);
        $this->assertStringEndsWith('.png', $product->image_url);
        $imagePath = ltrim((string) parse_url($product->image_url, PHP_URL_PATH), '/');
        $imagePath = preg_replace('#^storage/#', '', $imagePath);
        Storage::disk('public')->assertExists($imagePath);

        $replacement = $this->withToken($token)->post("/api/admin/products/{$product->id}/image", [
            'image' => UploadedFile::fake()->image('replacement.png'),
        ]);
        $replacement->assertOk()->assertJsonPath('image_url', $product->fresh()->image_url);
        $this->assertStringContainsString('/storage/products/catalog/uploads/', $product->fresh()->image_url);
    }

    public function test_b2b_customer_can_only_upload_an_image_for_stock_in_its_own_store(): void
    {
        Storage::fake('public');
        $category = ProductCategory::create([
            'name' => 'Electrodomésticos',
            'slug' => 'electrodomesticos',
            'icon' => '⚡',
            'position' => 0,
        ]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Licuadora',
            'reference' => 'BLENDER-STORE-001',
            'description' => 'Licuadora de prueba.',
            'base_price_cop' => 120000,
            'image_url' => '/storage/products/catalog/BLENDER-STORE-001.png',
            'stock' => 0,
            'is_demo' => false,
            'is_published' => true,
        ]);
        $customer = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
        ]);
        $store = Store::create([
            'owner_user_id' => $customer->id,
            'name' => 'Tienda del cliente',
            'slug' => 'tienda-cliente',
            'status' => 'active',
        ]);
        $customer->update(['store_id' => $store->id]);
        $inventory = StoreInventory::create([
            'store_id' => $store->id,
            'product_id' => $product->id,
            'stock' => 3,
        ]);
        $token = $customer->createToken('test')->plainTextToken;

        $this->withToken($token)
            ->post("/api/stores/mine/inventory/{$product->id}/image", [
                'image' => UploadedFile::fake()->image('tienda.jpg'),
            ])
            ->assertOk()
            ->assertJsonPath('message', 'La imagen de este producto se actualizó en tu tienda.');

        $inventory->refresh();
        $this->assertNotNull($inventory->image_path);
        Storage::disk('public')->assertExists($inventory->image_path);
        $this->getJson('/api/stores/tienda-cliente')
            ->assertOk()
            ->assertJsonPath('products.0.image_url', Storage::disk('public')->url($inventory->image_path));

        $otherCustomer = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
        ]);
        $otherStore = Store::create([
            'owner_user_id' => $otherCustomer->id,
            'name' => 'Otra tienda',
            'slug' => 'otra-tienda',
            'status' => 'active',
        ]);
        $otherCustomer->update(['store_id' => $otherStore->id]);
        $this->assertNotSame($store->id, $otherStore->id);
        $this->assertSame($otherStore->id, $otherCustomer->fresh()->store_id);
        $otherToken = $otherCustomer->createToken('test')->plainTextToken;
        $this->app['auth']->forgetGuards();

        $otherStoreResponse = $this->withToken($otherToken)
            ->post("/api/stores/mine/inventory/{$product->id}/image", [
                'image' => UploadedFile::fake()->image('otra.jpg'),
            ]);
        $this->assertSame(404, $otherStoreResponse->status(), $otherStoreResponse->getContent());
    }

    public function test_only_b2b_customers_can_upload_store_images(): void
    {
        $category = ProductCategory::create([
            'name' => 'Electrodomésticos',
            'slug' => 'electrodomesticos',
            'icon' => '⚡',
            'position' => 0,
        ]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Licuadora',
            'reference' => 'BLENDER-UNAUTHORIZED-001',
            'description' => 'Licuadora de prueba.',
            'base_price_cop' => 120000,
            'image_url' => '/media/imagenes/demo-product.svg',
            'stock' => 0,
            'is_demo' => false,
            'is_published' => true,
        ]);
        $admin = User::factory()->create(['role' => 'admin']);
        $token = $admin->createToken('test')->plainTextToken;

        $this->withToken($token)
            ->post("/api/stores/mine/inventory/{$product->id}/image", [
                'image' => UploadedFile::fake()->image('unauthorized.jpg'),
            ])
            ->assertForbidden();
    }
}
