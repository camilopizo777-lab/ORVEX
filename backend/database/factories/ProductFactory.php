<?php

namespace Database\Factories;

use App\Models\Product;
use App\Models\ProductCategory;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Product>
 */
class ProductFactory extends Factory
{
    private const CATALOG = [
        ['brand' => 'New Era', 'style' => 'Snapbacks', 'name' => 'Gorra New Era 9FIFTY mayorista'],
        ['brand' => 'Mitchell & Ness', 'style' => 'Snapbacks', 'name' => 'Gorra Mitchell & Ness Hardwood Classics'],
        ['brand' => 'Goorin Bros', 'style' => 'Trucker Hats (Malla)', 'name' => 'Lote Trucker Goorin Bros'],
        ['brand' => 'Richardson', 'style' => 'Trucker Hats (Malla)', 'name' => 'Trucker Richardson 112 premium'],
        ['brand' => 'Flexfit', 'style' => 'Fitted Hats (A la medida)', 'name' => 'Gorra Flexfit Pro-Baseball fitted'],
        ['brand' => 'New Era', 'style' => 'Fitted Hats (A la medida)', 'name' => 'New Era 59FIFTY colección deportiva'],
        ['brand' => 'Carhartt', 'style' => 'Dad Hats (Clásicas)', 'name' => 'Dad Hat Carhartt algodón lavado'],
        ['brand' => 'Polo Ralph Lauren', 'style' => 'Dad Hats (Clásicas)', 'name' => 'Dad Hat Polo bordado clásico'],
        ['brand' => 'Nike', 'style' => 'Deportivas (Béisbol, Golf, Running)', 'name' => 'Gorra Nike Dri-FIT deportiva'],
        ['brand' => 'Adidas', 'style' => 'Deportivas (Béisbol, Golf, Running)', 'name' => 'Gorra Adidas Performance golf'],
        ['brand' => 'Jordan', 'style' => 'Deportivas (Béisbol, Golf, Running)', 'name' => 'Gorra Jordan Jumpman performance'],
        ['brand' => 'Vans', 'style' => 'Urbanas / Streetwear', 'name' => 'Gorra Vans Classic Patch streetwear'],
        ['brand' => 'Supreme', 'style' => 'Urbanas / Streetwear', 'name' => 'Gorra Supreme Box Logo urbana'],
        ['brand' => 'Stüssy', 'style' => 'Urbanas / Streetwear', 'name' => 'Gorra Stüssy Stock Logo'],
        ['brand' => 'Lacoste', 'style' => 'Premium / Diseñador', 'name' => 'Gorra Lacoste petit piqué premium'],
        ['brand' => 'Hugo Boss', 'style' => 'Premium / Diseñador', 'name' => 'Gorra Hugo Boss algodón mercerizado'],
        ['brand' => 'Gucci', 'style' => 'Premium / Diseñador', 'name' => 'Gorra Gucci GG canvas de diseñador'],
        ['brand' => 'Emporio Armani', 'style' => 'Premium / Diseñador', 'name' => 'Gorra Emporio Armani logo metálico'],
    ];

    public function definition(): array
    {
        $item = self::randomElement(self::CATALOG);
        $category = ProductCategory::query()->where('name', $item['style'])->firstOrFail();
        return $this->attributesFor($item, $category);
    }

    public function forCategory(ProductCategory $category): static
    {
        return $this->state(function () use ($category): array {
            $item = self::randomElement(array_values(array_filter(
                self::CATALOG,
                fn (array $catalogItem): bool => $catalogItem['style'] === $category->name,
            )));

            return $this->attributesFor($item, $category);
        });
    }

    /**
     * @param array{brand: string, style: string, name: string} $item
     */
    private function attributesFor(array $item, ProductCategory $category): array
    {
        $lotSize = self::randomElement([12, 24, 50]);
        $reference = 'GOR-'.$category->id.'-'.strtoupper(bin2hex(random_bytes(3)));
        $price = random_int(45000, 185000);

        return [
            'product_category_id' => $category->id,
            'name' => $item['name'],
            'brand' => $item['brand'],
            'style' => $item['style'],
            'lot_size' => $lotSize,
            'reference' => $reference,
            'description' => "Paquete mayorista de {$lotSize} unidades. {$item['brand']} {$item['style']} para boutiques, tiendas urbanas y distribuidores. Solicita disponibilidad de colores y tallas antes de confirmar el pedido.",
            'base_price_cop' => $price,
            'country_prices' => [
                'Colombia' => $price,
                'Venezuela' => null,
                'Ecuador' => null,
                'Panamá' => null,
            ],
            'image_url' => '/media/imagenes/demo-product.svg',
            'technical_specs' => [
                ['name' => 'Marca', 'value' => $item['brand']],
                ['name' => 'Estilo', 'value' => $item['style']],
                ['name' => 'Unidades por lote', 'value' => (string) $lotSize],
                ['name' => 'Referencia', 'value' => $reference],
            ],
            'features' => ['Venta mayorista', "Lote de {$lotSize} unidades", 'Disponibilidad sujeta a confirmación'],
            'stock' => random_int(24, 500),
            'is_demo' => true,
            'is_published' => true,
        ];
    }

    /**
     * @template T
     *
     * @param array<int, T> $values
     * @return T
     */
    private static function randomElement(array $values): mixed
    {
        return $values[array_rand($values)];
    }
}
