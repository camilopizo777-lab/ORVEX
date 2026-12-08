<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductStockMovement;
use App\Models\User;
use Database\Seeders\DemoCatalogSeeder;
use Database\Seeders\ProductCatalogImagesSeeder;
use Database\Seeders\VerifiedCatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class VerifiedCatalogSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_catalog_image_seeder_maps_all_product_photos_without_overwriting_custom_images(): void
    {
        $this->seed(DemoCatalogSeeder::class);
        $this->seed(ProductCatalogImagesSeeder::class);

        $this->assertSame(
            50,
            Product::query()->where('image_url', 'like', '/storage/products/catalog/DEMO-%')->count(),
        );

        $customImageProduct = Product::where('reference', 'DEMO-ELEC-001')->firstOrFail();
        $customImageProduct->update(['image_url' => 'https://example.com/custom.png']);
        $this->seed(ProductCatalogImagesSeeder::class);

        $this->assertSame('https://example.com/custom.png', $customImageProduct->fresh()->image_url);
    }

    public function test_verified_catalog_imports_prices_stock_and_auditable_history(): void
    {
        $this->seed(DemoCatalogSeeder::class);
        $admin = User::factory()->create(['role' => 'admin']);

        $this->seed(VerifiedCatalogSeeder::class);

        $this->assertDatabaseCount('products', 50);
        $this->assertDatabaseCount('product_stock_movements', 50);
        $this->assertDatabaseCount('product_price_history', 200);
        $this->assertDatabaseHas('products', [
            'reference' => 'DEMO-ELEC-001',
            'name' => 'Licuadora compacta de 1.5 L',
            'base_price_cop' => 119900,
            'stock' => 10,
            'is_demo' => false,
            'is_published' => true,
        ]);
        $product = Product::where('reference', 'DEMO-ELEC-001')->firstOrFail();
        $this->assertSame(10, (int) $product->stock);
        $this->assertSame(35819, $product->country_prices['Venezuela']);
        $this->assertSame(38, $product->country_prices['Ecuador']);
        $this->assertSame(40, $product->country_prices['Panamá']);
        $this->assertSame('/storage/products/catalog/DEMO-ELEC-001.png', $product->image_url);
        $this->assertDatabaseHas('product_stock_movements', [
            'product_id' => $product->id,
            'user_id' => $admin->id,
            'type' => 'initial',
            'quantity_change' => 10,
            'stock_before' => 0,
            'stock_after' => 10,
        ]);
        $this->assertDatabaseHas('product_price_history', [
            'product_id' => $product->id,
            'user_id' => $admin->id,
            'country' => 'Panamá',
            'currency' => 'USD',
            'old_price' => null,
            'new_price' => 40,
        ]);
    }

    public function test_repeating_import_does_not_restore_sold_stock_or_duplicate_history(): void
    {
        $this->seed(DemoCatalogSeeder::class);
        User::factory()->create(['role' => 'admin']);
        $this->seed(VerifiedCatalogSeeder::class);

        $product = Product::where('reference', 'DEMO-ELEC-001')->firstOrFail();
        $product->update(['stock' => 3]);

        $this->seed(VerifiedCatalogSeeder::class);

        $this->assertSame(3, (int) $product->fresh()->stock);
        $this->assertDatabaseCount('product_stock_movements', 50);
        $this->assertDatabaseCount('product_price_history', 200);
    }

    public function test_import_does_not_overwrite_demo_product_with_prior_inventory_activity(): void
    {
        $this->seed(DemoCatalogSeeder::class);
        $admin = User::factory()->create(['role' => 'admin']);
        $product = Product::where('reference', 'DEMO-ELEC-001')->firstOrFail();
        $product->update(['stock' => 5]);
        ProductStockMovement::create([
            'product_id' => $product->id,
            'user_id' => $admin->id,
            'type' => 'restock',
            'quantity_change' => 5,
            'stock_before' => 0,
            'stock_after' => 5,
            'reason' => 'Existing inventory',
        ]);

        try {
            $this->seed(VerifiedCatalogSeeder::class);
            $this->fail('The import must reject products with existing inventory movements.');
        } catch (\RuntimeException $exception) {
            $this->assertStringContainsString('tiene datos o movimientos previos', $exception->getMessage());
        }

        $this->assertDatabaseHas('products', [
            'id' => $product->id,
            'stock' => 5,
            'is_demo' => true,
        ]);
        $this->assertDatabaseCount('product_price_history', 0);
    }
}
