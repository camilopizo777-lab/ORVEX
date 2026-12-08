<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StoreInventory;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Regla B2B: la tienda recién creada nace con inventario y carrito vacíos. */
class NewStoreEmptyInventoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_nueva_tienda_b2b_nace_sin_inventario_ni_productos(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $solicitante = User::factory()->create([
            'role' => 'b2b_customer', 'approval_status' => 'pending',
            'name' => 'Distribuidora Nueva', 'country' => 'Colombia',
        ]);
        // Catálogo matriz publicado: NO debe copiarse a la tienda nueva.
        $categoria = ProductCategory::create([
            'name' => 'Gorras QA', 'slug' => 'gorras-qa-empty', 'icon' => 'G', 'position' => 1,
        ]);
        $producto = Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra QA matriz', 'reference' => 'QA-MATRIZ-1',
            'description' => 'Producto del catálogo matriz.', 'base_price_cop' => 65000,
            'country_prices' => ['Colombia' => 65000],
            'image_url' => '/media/imagenes/demo-product.svg',
            'stock' => 50, 'is_published' => true, 'is_demo' => false,
        ]);

        $this->actingAs($admin)->patchJson("/api/admin/requests/{$solicitante->id}/approve")
            ->assertOk()
            ->assertJsonPath('user.approval_status', 'approved');

        $tienda = Store::query()->where('owner_user_id', $solicitante->id)->firstOrFail();

        $this->assertSame(0, StoreInventory::query()->where('store_id', $tienda->id)->count());
        $this->assertSame(0, $tienda->inventory()->count());
        $this->assertSame(0, $tienda->customerOrders()->count());

        $respuesta = $this->actingAs($solicitante)->getJson("/api/stores/{$tienda->slug}");
        $respuesta->assertOk()->assertJsonPath('products', []);

        // El producto del catálogo matriz sigue intacto y no fue duplicado.
        $this->assertSame(1, Product::query()->where('reference', $producto->reference)->count());
    }
}
