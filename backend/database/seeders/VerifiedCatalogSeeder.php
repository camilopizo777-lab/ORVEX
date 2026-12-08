<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\ProductPriceHistory;
use App\Models\ProductStockMovement;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class VerifiedCatalogSeeder extends Seeder
{
    private const CATEGORIES = [
        'ELEC' => ['name' => 'Electrodomésticos', 'slug' => 'electrodomesticos', 'icon' => '⚡', 'image' => '/media/imagenes/categories/electrodomesticos.svg'],
        'ROPA' => ['name' => 'Ropa de Moda', 'slug' => 'ropa-de-moda', 'icon' => '👕', 'image' => '/media/imagenes/categories/ropa.svg'],
        'ACCE' => ['name' => 'Accesorios', 'slug' => 'accesorios', 'icon' => '⌚', 'image' => '/media/imagenes/categories/accesorios.svg'],
        'MAQU' => ['name' => 'Maquinaria de Trabajo', 'slug' => 'maquinaria-de-trabajo', 'icon' => '🛠️', 'image' => '/media/imagenes/categories/maquinaria.svg'],
        'UTEN' => ['name' => 'Utensilios de Cocina', 'slug' => 'utensilios-de-cocina', 'icon' => '🍳', 'image' => '/media/imagenes/categories/cocina.svg'],
    ];

    public function run(): void
    {
        $rows = $this->readCatalog();
        $admin = User::query()->where('role', 'admin')->orderBy('id')->first();

        if (! $admin) {
            throw new RuntimeException('No existe una cuenta administradora para registrar la auditoría de importación.');
        }

        DB::transaction(function () use ($rows, $admin): void {
            foreach ($rows as $row) {
                $categoryData = self::CATEGORIES[$row['category_prefix']] ?? null;

                if (! $categoryData) {
                    throw new RuntimeException("La referencia {$row['referencia']} no tiene una categoría reconocida.");
                }

                $category = ProductCategory::firstOrCreate(
                    ['slug' => $categoryData['slug']],
                    [
                        'name' => $categoryData['name'],
                        'icon' => $categoryData['icon'],
                        'position' => array_search($row['category_prefix'], array_keys(self::CATEGORIES), true),
                    ],
                );
                $product = Product::query()->where('reference', $row['referencia'])->first();

                if ($product && ! $product->is_demo) {
                    if ($product->image_url === null || str_starts_with($product->image_url, '/media/imagenes/categories/')) {
                        $product->update(['image_url' => "/storage/products/catalog/{$row['referencia']}.png"]);
                    }

                    continue;
                }

                if ($product && (
                    (int) $product->stock !== 0
                    || $product->base_price_cop !== null
                    || ProductStockMovement::query()->where('product_id', $product->id)->exists()
                    || ProductPriceHistory::query()->where('product_id', $product->id)->exists()
                )) {
                    throw new RuntimeException("El producto {$row['referencia']} tiene datos o movimientos previos; no se modificó el catálogo.");
                }

                $countryPrices = [
                    'Colombia' => $row['precio_COP'],
                    'Venezuela' => $row['precio_VES'],
                    'Ecuador' => $row['precio_USD_Ecuador'],
                    'Panamá' => $row['precio_USD_Panama'],
                ];
                $description = 'Producto del catálogo comercial ORVEX. Los precios corresponden a la lista verificada; solicita al proveedor la ficha técnica detallada.';
                $productData = [
                    'product_category_id' => $category->id,
                    'name' => $row['producto'],
                    'description' => $description,
                    'base_price_cop' => $row['precio_COP'],
                    'country_prices' => $countryPrices,
                    'image_url' => "/storage/products/catalog/{$row['referencia']}.png",
                    'technical_specs' => [
                        ['name' => 'Referencia', 'value' => $row['referencia']],
                        ['name' => 'Categoría', 'value' => $categoryData['name']],
                    ],
                    'features' => [],
                    'stock' => $row['stock_central'],
                    'is_demo' => false,
                    'is_published' => true,
                ];

                if ($product) {
                    $product->update($productData);
                } else {
                    $product = Product::create([
                        ...$productData,
                        'reference' => $row['referencia'],
                    ]);
                }

                ProductStockMovement::create([
                    'product_id' => $product->id,
                    'user_id' => $admin->id,
                    'type' => 'initial',
                    'quantity_change' => $row['stock_central'],
                    'stock_before' => 0,
                    'stock_after' => $row['stock_central'],
                    'reason' => 'Inventario inicial importado desde el catálogo comercial ORVEX.',
                ]);

                foreach ([
                    'Colombia' => ['currency' => 'COP', 'price' => $row['precio_COP']],
                    'Venezuela' => ['currency' => 'VES', 'price' => $row['precio_VES']],
                    'Ecuador' => ['currency' => 'USD', 'price' => $row['precio_USD_Ecuador']],
                    'Panamá' => ['currency' => 'USD', 'price' => $row['precio_USD_Panama']],
                ] as $country => $price) {
                    ProductPriceHistory::create([
                        'product_id' => $product->id,
                        'user_id' => $admin->id,
                        'country' => $country,
                        'currency' => $price['currency'],
                        'old_price' => null,
                        'new_price' => $price['price'],
                    ]);
                }
            }
        });
    }

    /**
     * @return list<array{
     *     referencia: string,
     *     producto: string,
     *     stock_central: int,
     *     precio_COP: int,
     *     precio_VES: int,
     *     precio_USD_Ecuador: int,
     *     precio_USD_Panama: int,
     *     category_prefix: string
     * }>
     */
    private function readCatalog(): array
    {
        $path = __DIR__.'/data/catalogo_precios.csv';
        $file = fopen($path, 'rb');

        if ($file === false) {
            throw new RuntimeException("No se pudo abrir el catálogo comercial: {$path}");
        }

        try {
            $header = fgetcsv($file);

            if ($header === false) {
                throw new RuntimeException('El catálogo comercial está vacío.');
            }

            $header[0] = preg_replace('/^\xEF\xBB\xBF/', '', $header[0]);
            $expectedHeader = [
                'referencia',
                'producto',
                'stock_central',
                'precio_COP',
                'precio_VES',
                'precio_USD_Ecuador',
                'precio_USD_Panama',
            ];

            if ($header !== $expectedHeader) {
                throw new RuntimeException('Las columnas del catálogo comercial no coinciden con el formato esperado.');
            }

            $rows = [];
            $references = [];

            while (($values = fgetcsv($file)) !== false) {
                if ($values === [null]) {
                    continue;
                }

                if (count($values) !== count($expectedHeader)) {
                    throw new RuntimeException('El catálogo contiene una fila con columnas incompletas o adicionales.');
                }

                $row = array_combine($expectedHeader, $values);
                $referenceParts = explode('-', $row['referencia']);

                if (count($referenceParts) !== 3 || ! isset(self::CATEGORIES[$referenceParts[1]])) {
                    throw new RuntimeException("La referencia {$row['referencia']} no tiene un formato válido.");
                }

                if (isset($references[$row['referencia']])) {
                    throw new RuntimeException("La referencia {$row['referencia']} está duplicada.");
                }

                $references[$row['referencia']] = true;
                $row['category_prefix'] = $referenceParts[1];

                foreach (['stock_central', 'precio_COP', 'precio_VES', 'precio_USD_Ecuador', 'precio_USD_Panama'] as $field) {
                    if (! ctype_digit((string) $row[$field])) {
                        throw new RuntimeException("El valor de {$field} para {$row['referencia']} no es un entero válido.");
                    }

                    $row[$field] = (int) $row[$field];
                }

                if ($row['stock_central'] < 1 || min(
                    $row['precio_COP'],
                    $row['precio_VES'],
                    $row['precio_USD_Ecuador'],
                    $row['precio_USD_Panama'],
                ) < 1) {
                    throw new RuntimeException("La referencia {$row['referencia']} debe tener stock y precios mayores que cero.");
                }

                $rows[] = $row;
            }
        } finally {
            fclose($file);
        }

        if (count($rows) !== 50) {
            throw new RuntimeException('El catálogo comercial debe contener exactamente 50 productos.');
        }

        return $rows;
    }
}
