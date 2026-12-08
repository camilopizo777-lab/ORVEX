<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\ProductVolumePrice;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class GorrasCatalogSeeder extends Seeder
{
    private const CATEGORIES = [
        'Gorras Clásicas' => [
            'Gorra Clásica Negra', 'Gorra Clásica Blanca', 'Gorra Clásica Azul Marino',
            'Gorra Clásica Roja', 'Gorra Clásica Beige', 'Gorra Clásica Gris',
            'Gorra Clásica Verde Oliva', 'Gorra Clásica Café', 'Gorra Clásica Vinotinto',
            'Gorra Clásica Caqui', 'Gorra Clásica Azul Rey', 'Gorra Clásica Verde Bosque',
            'Gorra Clásica Arena', 'Gorra Clásica Gris Carbón', 'Gorra Clásica de Jean',
        ],
        'Gorras Urbanas / Flat Caps' => [
            'Gorra Urbana Negra', 'Gorra Urbana Blanca', 'Gorra Urbana Roja',
            'Gorra Urbana Dorada', 'Gorra Urbana Azul', 'Gorra Urbana Verde',
            'Gorra Urbana Estilo Nueva York', 'Gorra Urbana Estilo Brooklyn',
            'Gorra Urbana Bicolor', 'Gorra Urbana Retro', 'Gorra Urbana Bordada',
            'Gorra Urbana Visera Plana', 'Gorra Urbana Edición Especial',
            'Gorra Urbana Camuflada', 'Gorra Urbana Premium',
        ],
        'Gorras de Malla (Trucker)' => [
            'Gorra de Malla Negra', 'Gorra de Malla Blanca', 'Gorra de Malla Roja',
            'Gorra de Malla Azul', 'Gorra de Malla Verde', 'Gorra de Malla Beige',
            'Gorra de Malla Gris', 'Gorra de Malla Naranja', 'Gorra de Malla Azul Marino',
            'Gorra de Malla Estilo Retro', 'Gorra de Malla Deportiva',
            'Gorra de Malla Camuflada', 'Gorra de Malla Bicolor', 'Gorra de Malla Café',
            'Gorra de Malla Transpirable',
        ],
        'Gorras Elegantes' => [
            'Gorra Elegante Negra', 'Gorra Elegante Blanca', 'Gorra Elegante Dorada',
            'Gorra Elegante Azul Real', 'Gorra Elegante Beige', 'Gorra de Terciopelo Negro',
            'Gorra de Gamuza Café', 'Gorra con Bordado Exclusivo',
            'Gorra de Diseño Minimalista', 'Gorra con Monograma', 'Gorra Gris Carbón',
            'Gorra Azul Marino', 'Gorra de Estilo Cuero', 'Gorra Vintage Café',
            'Gorra de Colección Exclusiva',
        ],
        'Gorras Deportivas' => [
            'Gorra Deportiva Negra', 'Gorra Deportiva Blanca', 'Gorra Deportiva Azul',
            'Gorra Deportiva Gris', 'Gorra Deportiva Roja', 'Gorra Deportiva Verde',
            'Gorra para Correr', 'Gorra para Entrenamiento', 'Gorra Liviana',
            'Gorra Transpirable', 'Gorra de Secado Rápido',
            'Gorra para Actividades al Aire Libre', 'Gorra Deportiva Ajustable',
            'Gorra Deportiva Profesional', 'Gorra Deportiva Ultraligera',
        ],
    ];

    private const BRANDS_BY_CATEGORY = [
        'Gorras Clásicas' => 'NEW ERA',
        'Gorras Urbanas / Flat Caps' => '47 BRAND',
        'Gorras de Malla (Trucker)' => 'FLEXFIT',
        'Gorras Elegantes' => 'GOORIN BROS',
        'Gorras Deportivas' => 'YUPOONG',
    ];

    public function run(): void
    {
        if ((bool) env('ORVEX_RESET_CATALOG', false)) {
            $this->resetCatalog();
        }

        $products = collect();

        foreach (array_values(self::CATEGORIES) as $position => $names) {
            $categoryName = array_keys(self::CATEGORIES)[$position];
            $category = ProductCategory::updateOrCreate(
                ['slug' => Str::slug($categoryName)],
                ['name' => $categoryName, 'icon' => '🧢', 'position' => $position],
            );

            foreach ($names as $index => $name) {
                $products->push(Product::updateOrCreate(
                    ['reference' => sprintf('GOR-%02d-%02d', $position + 1, $index + 1)],
                    $this->productAttributes($category, $name, $position, $index),
                ));
            }
        }

        foreach ($products as $product) {
            $prices = is_array($product->country_prices) ? $product->country_prices : [];
            $bases = [
                'Colombia' => ['base' => (int) ($prices['Colombia'] ?? $product->base_price_cop ?? 45000), 'floor' => 36000],
                'Venezuela' => ['base' => (int) ($prices['Venezuela'] ?? 680), 'floor' => 540],
                'Ecuador' => ['base' => (int) ($prices['Ecuador'] ?? 12), 'floor' => 10],
                'Panamá' => ['base' => (int) ($prices['Panamá'] ?? 12), 'floor' => 9],
            ];

            foreach ($bases as $country => $cfg) {
                foreach ([12 => 0.93, 24 => 0.87, 50 => 0.80] as $minimumQuantity => $factor) {
                    $unitPrice = (int) round($cfg['base'] * $factor);
                    if ($country === 'Colombia') {
                        $unitPrice = (int) (round($unitPrice / 500) * 500);
                    } elseif ($country === 'Venezuela') {
                        $unitPrice = (int) (round($unitPrice / 10) * 10);
                    }
                    $unitPrice = max($cfg['floor'], min($cfg['base'], $unitPrice));

                    ProductVolumePrice::updateOrCreate(
                        [
                            'product_id' => $product->id,
                            'country' => $country,
                            'minimum_quantity' => $minimumQuantity,
                        ],
                        ['unit_price' => $unitPrice],
                    );
                }
            }
        }
    }

    private function productAttributes(ProductCategory $category, string $name, int $categoryIndex, int $productIndex): array
    {
        $prices = $this->pricesFor($categoryIndex, $productIndex);
        $lotSize = [12, 24, 50][$productIndex % 3];

        return [
            'product_category_id' => $category->id,
            'name' => $name,
            'brand' => self::BRANDS_BY_CATEGORY[$category->name] ?? 'ORVEX Collection',
            'style' => $category->name,
            'lot_size' => $lotSize,
            'description' => "Gorra {$category->name} para distribuidores, boutiques y tiendas urbanas. Precio mayorista desde {$lotSize} unidades.",
            'base_price_cop' => $prices['Colombia'],
            'country_prices' => $prices,
            'image_url' => '/media/imagenes/demo-product.svg',
            'technical_specs' => [
                ['name' => 'Categoría', 'value' => $category->name],
                ['name' => 'Unidades por lote', 'value' => (string) $lotSize],
                ['name' => 'Referencia', 'value' => sprintf('GOR-%02d-%02d', $categoryIndex + 1, $productIndex + 1)],
            ],
            'features' => ['Venta mayorista', "Lote inicial de {$lotSize} unidades", 'Disponibilidad sujeta a confirmación'],
            'stock' => 24 + ($productIndex * 12),
            'is_demo' => false,
            'is_published' => true,
        ];
    }

    /**
     * @return array{Colombia: int, Venezuela: int, Ecuador: int, Panamá: int}
     */
    private function pricesFor(int $categoryIndex, int $productIndex): array
    {
        $idx = ($categoryIndex * 15) + $productIndex;

        $co = 45000 + (int) (round($idx * 40000 / 74 / 1000) * 1000);
        $ec = 12 + (int) round($idx * 10 / 74);
        $pa = 12 + (int) round($idx * 9 / 74);
        $ve = 680 + (int) (round($idx * 670 / 74 / 10) * 10);

        return [
            'Colombia' => max(45000, min(85000, $co)),
            'Venezuela' => max(680, min(1350, $ve)),
            'Ecuador' => max(12, min(22, $ec)),
            'Panamá' => max(12, min(21, $pa)),
        ];
    }

    private function resetCatalog(): void
    {
        Schema::disableForeignKeyConstraints();

        foreach ([
            'product_volume_prices', 'saved_list_items', 'quote_request_items',
            'store_order_items', 'order_items', 'product_price_history',
            'product_stock_movements', 'store_inventory_movements', 'store_inventory',
            'products', 'product_categories',
        ] as $table) {
            if (Schema::hasTable($table)) {
                DB::table($table)->delete();
            }
        }

        Schema::enableForeignKeyConstraints();
    }
}
