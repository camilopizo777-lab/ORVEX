<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StoreInventory;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Sincronización de precios internacionales solo en el catálogo principal ORVEX. */
class GlobalPricesSyncTest extends TestCase
{
    use RefreshDatabase;

    public function test_command_fills_all_country_prices_in_main_catalog(): void
    {
        $producto = $this->producto(65000, ['Colombia' => 65000]);

        $this->artisan('orvex:sync-global-prices')->assertExitCode(0);

        $precios = $producto->fresh()->country_prices;
        foreach (['Colombia', 'Ecuador', 'Panamá', 'Venezuela'] as $pais) {
            $this->assertArrayHasKey($pais, $precios);
            $this->assertGreaterThan(0, $precios[$pais], "Falta precio para {$pais}");
        }
        $this->assertSame(65000, $precios['Colombia']);
        $this->assertEquals(16.0, $precios['Ecuador']);
        $this->assertEquals(16.5, $precios['Panamá']);
        $this->assertGreaterThan(0, $producto->fresh()->priceForCountryAndQuantity('Venezuela', 1));
    }

    public function test_command_is_idempotent_and_never_touches_b2b_store_prices(): void
    {
        $producto = $this->producto(65000, ['Colombia' => 65000]);
        $dueno = User::factory()->create(['role' => 'b2b_customer', 'country' => 'Colombia']);
        $tienda = Store::create([
            'owner_user_id' => $dueno->id, 'name' => 'Tienda Aliada', 'slug' => 'tienda-aliada', 'status' => 'active',
        ]);
        $inventario = StoreInventory::create([
            'store_id' => $tienda->id,
            'product_id' => $producto->id,
            'stock' => 20,
            'retail_prices' => ['Colombia' => 99999, 'Ecuador' => 25, 'Panamá' => 26, 'Venezuela' => 15000],
        ]);

        $this->artisan('orvex:sync-global-prices')->assertExitCode(0);
        $primera = $producto->fresh()->country_prices;

        $this->artisan('orvex:sync-global-prices')->assertExitCode(0);
        $this->assertSame($primera, $producto->fresh()->country_prices);
        $this->assertSame(
            ['Colombia' => 99999, 'Ecuador' => 25, 'Panamá' => 26, 'Venezuela' => 15000],
            $inventario->fresh()->retail_prices
        );
        $this->assertSame(99999, $inventario->fresh()->retail_prices['Colombia']);
    }

    private function producto(int $cop, array $precios): Product
    {
        $categoria = ProductCategory::create([
            'name' => 'Gorras Precios '.fake()->unique()->numberBetween(1, 99999),
            'slug' => 'gorras-precios-'.fake()->unique()->numberBetween(1, 99999),
            'icon' => 'G', 'position' => 1,
        ]);

        return Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra Precios Globales',
            'reference' => fake()->unique()->bothify('PRE-#####'),
            'description' => 'Producto de prueba de precios internacionales.',
            'base_price_cop' => $cop,
            'country_prices' => $precios,
            'stock' => 100,
            'is_demo' => false,
            'is_published' => true,
        ]);
    }
}
