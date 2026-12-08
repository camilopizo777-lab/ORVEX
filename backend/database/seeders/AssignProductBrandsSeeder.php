<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * Asigna marcas reales a los productos segun su categoria para que el filtro
 * de "Marcas aliadas" del catálogo tenga datos coherentes.
 * Idempotente: solo actualiza productos sin marca.
 */
class AssignProductBrandsSeeder extends Seeder
{
    private const BRANDS_BY_CATEGORY = [
        'Gorras Clásicas' => 'NEW ERA',
        'Gorras Urbanas' => '47 BRAND',
        'Gorras Urbanas / Flat Caps' => '47 BRAND',
        'Gorras de Malla (Trucker)' => 'FLEXFIT',
        'Gorras Elegantes' => 'GOORIN BROS',
        'Gorras Deportivas' => 'YUPOONG',
    ];

    public function run(): void
    {
        $updated = 0;

        foreach (Product::query()->get() as $product) {
            if (! empty($product->brand) && $product->brand !== 'ORVEX Collection') {
                continue;
            }

            $categoryName = $product->category()->value('name');
            $brand = $categoryName ? (self::BRANDS_BY_CATEGORY[$categoryName] ?? null) : null;
            if (! $brand) {
                continue;
            }

            $product->update(['brand' => $brand]);
            $updated++;
        }

        $this->command?->info("Marcas asignadas a {$updated} productos.");
    }
}
