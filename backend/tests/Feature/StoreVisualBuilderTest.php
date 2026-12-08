<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StoreInventory;
use App\Models\StoreSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StoreVisualBuilderTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_can_save_geolocation_and_guest_reads_it_publicly(): void
    {
        [$owner, $store] = $this->createStore('tienda-mapa');
        $token = $owner->createToken('owner')->plainTextToken;

        $this->withToken($token)
            ->putJson('/api/stores/mine/settings', [
                'brand_name' => 'Tienda Mapa',
                'primary_color' => '#D4AF37',
                'accent_color' => '#16202E',
                'latitude' => 4.7110,
                'longitude' => -74.0721,
                'coverage_radius_km' => 35,
            ])
            ->assertOk()
            ->assertJsonPath('settings.latitude', 4.711)
            ->assertJsonPath('settings.coverage_radius_km', 35);

        $this->getJson('/api/stores/tienda-mapa/settings')
            ->assertOk()
            ->assertJsonPath('latitude', 4.711)
            ->assertJsonPath('longitude', -74.0721)
            ->assertJsonPath('coverage_radius_km', 35);

        // Coordenadas fuera de rango o incompletas se rechazan.
        $this->withToken($token)
            ->putJson('/api/stores/mine/settings', [
                'brand_name' => 'Tienda Mapa',
                'primary_color' => '#D4AF37',
                'accent_color' => '#16202E',
                'latitude' => 95,
                'longitude' => -74.0721,
            ])
            ->assertUnprocessable();
    }

    public function test_owner_manages_own_categories_and_assigns_inventory_and_guest_sees_them(): void
    {
        [$owner, $store, $product] = $this->createStore('tienda-categorias');
        $token = $owner->createToken('owner')->plainTextToken;

        $creada = $this->withToken($token)
            ->postJson('/api/stores/mine/categories', ['name' => 'Gorras Premium', 'icon' => 'G'])
            ->assertCreated()
            ->assertJsonPath('category.name', 'Gorras Premium')
            ->assertJsonPath('category.slug', 'gorras-premium');
        $categoriaId = $creada->json('category.id');

        $this->withToken($token)
            ->getJson('/api/stores/mine/categories')
            ->assertOk()
            ->assertJsonCount(1, 'categories');

        $this->withToken($token)
            ->putJson("/api/stores/mine/inventory/{$product->id}/category", ['store_category_id' => $categoriaId])
            ->assertOk()
            ->assertJsonPath('store_category_id', $categoriaId);

        // El visitante ve la categoría propia y el producto queda enlazado a ella.
        $vitrina = $this->getJson('/api/stores/tienda-categorias')->assertOk();
        $categorias = collect($vitrina->json('categories'));
        $this->assertTrue($categorias->contains('name', 'Gorras Premium'));
        $vitrina->assertJsonPath('products.0.store_category_id', $categoriaId)
            ->assertJsonPath('products.0.category', 'Gorras Premium')
            ->assertJsonPath('products.0.global_category', 'Gorras Tienda-categorias');

        // Otra tienda no puede usar ni borrar la categoría ajena.
        [, $otraTienda] = $this->createStore('tienda-ajena');
        $otroOwner = $otraTienda->owner;
        $this->actingAs($otroOwner, 'sanctum')
            ->deleteJson("/api/stores/mine/categories/{$categoriaId}")
            ->assertNotFound();
        $this->actingAs($otroOwner, 'sanctum')
            ->putJson("/api/stores/mine/inventory/{$product->id}/category", ['store_category_id' => $categoriaId])
            ->assertNotFound();

        $this->actingAs($owner, 'sanctum')
            ->deleteJson("/api/stores/mine/categories/{$categoriaId}")
            ->assertOk();
        $this->assertDatabaseMissing('store_categories', ['id' => $categoriaId]);
    }

    public function test_guest_cannot_manage_categories(): void
    {
        [$owner, $store] = $this->createStore('tienda-segura');

        $this->getJson('/api/stores/mine/categories')->assertUnauthorized();
        $this->postJson('/api/stores/mine/categories', ['name' => 'Hack'])->assertUnauthorized();
        $this->putJson('/api/stores/mine/inventory/1/category', ['store_category_id' => null])->assertUnauthorized();
    }

    /**
     * @return array{0: User, 1: Store, 2: Product}
     */
    private function createStore(string $slug): array
    {
        $owner = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
        ]);
        $store = Store::create([
            'owner_user_id' => $owner->id,
            'name' => ucfirst($slug),
            'slug' => $slug,
            'status' => 'active',
        ]);
        $categoriaGlobal = ProductCategory::create([
            'name' => 'Gorras '.ucfirst($slug),
            'slug' => 'gorras-'.$slug,
            'icon' => 'G',
            'position' => 1,
        ]);
        $product = Product::create([
            'product_category_id' => $categoriaGlobal->id,
            'name' => 'Gorra Test',
            'reference' => 'CAP-'.$slug,
            'description' => 'Gorra para prueba del constructor visual.',
            'base_price_cop' => 100000,
            'country_prices' => ['Colombia' => 100000],
            'stock' => 10,
            'is_demo' => false,
            'is_published' => true,
        ]);
        StoreInventory::create([
            'store_id' => $store->id,
            'product_id' => $product->id,
            'stock' => 10,
            'retail_prices' => ['Colombia' => 199000],
        ]);
        StoreSetting::query()->create([
            'store_id' => $store->id,
            'brand_name' => ucfirst($slug),
            'primary_color' => '#D4AF37',
            'accent_color' => '#16202E',
        ]);

        return [$owner, $store, $product];
    }
}
