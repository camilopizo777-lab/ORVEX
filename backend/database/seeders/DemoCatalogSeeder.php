<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\ProductCategory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DemoCatalogSeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            ['name' => 'Electrodomésticos', 'icon' => '⚡'],
            ['name' => 'Ropa de Moda', 'icon' => '👕'],
            ['name' => 'Accesorios', 'icon' => '⌚'],
            ['name' => 'Maquinaria de Trabajo', 'icon' => '🛠️'],
            ['name' => 'Utensilios de Cocina', 'icon' => '🍳'],
        ];

        foreach ($categories as $position => $categoryData) {
            ProductCategory::firstOrCreate(
                ['slug' => Str::slug($categoryData['name'])],
                [...$categoryData, 'position' => $position],
            );
        }

        if (! app()->environment(['local', 'testing']) && ! (bool) env('ORVEX_DEMO_CATALOG', false)) {
            return;
        }

        $productsByCategory = [
            'Electrodomésticos' => [
                'Licuadora compacta de 1.5 L',
                'Freidora de aire digital de 5 L',
                'Horno tostador de convección',
                'Cafetera de goteo programable',
                'Hervidor eléctrico de acero de 1.7 L',
                'Batidora de pedestal de 4 L',
                'Ventilador de mesa oscilante',
                'Plancha de vapor con suela cerámica',
                'Aspiradora compacta ciclónica',
                'Horno microondas digital de 20 L',
            ],
            'Ropa de Moda' => [
                'Camiseta de algodón de manga corta',
                'Pantalón jogger de corte clásico',
                'Chaqueta liviana con cierre frontal',
                'Vestido casual de manga corta',
                'Sudadera unisex de cuello redondo',
                'Camisa casual de manga larga',
                'Pantalón recto de uso diario',
                'Polo de algodón con cuello tejido',
                'Chaqueta deportiva con capucha',
                'Blusa casual de corte relajado',
            ],
            'Accesorios' => [
                'Reloj digital deportivo básico',
                'Gafas de sol de montura clásica',
                'Mochila urbana de compartimento doble',
                'Cartera compacta con cierre',
                'Cinturón ajustable de hebilla metálica',
                'Bolso cruzado de uso diario',
                'Gorra de visera curva',
                'Estuche organizador de viaje',
                'Billetera plegable de perfil delgado',
                'Paraguas plegable de apertura manual',
            ],
            'Maquinaria de Trabajo' => [
                'Taladro percutor eléctrico de 13 mm',
                'Esmeril angular de 4.5 pulgadas',
                'Compresor de aire portátil de 24 L',
                'Hidrolavadora compacta de uso general',
                'Sierra circular eléctrica de 7.25 pulgadas',
                'Soldador inversor compacto',
                'Bomba de agua periférica de uso general',
                'Mezcladora eléctrica para mortero',
                'Gato hidráulico de botella de 5 toneladas',
                'Generador portátil de uso general',
            ],
            'Utensilios de Cocina' => [
                'Juego de cuchillos de cocina de 5 piezas',
                'Set de recipientes herméticos de 8 piezas',
                'Olla de acero inoxidable de 24 cm',
                'Sartén antiadherente de 28 cm',
                'Tabla de corte reversible de cocina',
                'Juego de cucharones y espátulas de 6 piezas',
                'Báscula digital de cocina',
                'Colador de acero inoxidable de 20 cm',
                'Set de vasos reutilizables de 6 piezas',
                'Termo de acero inoxidable de 750 ml',
            ],
        ];

        foreach ($productsByCategory as $categoryName => $names) {
            $category = ProductCategory::where('name', $categoryName)->firstOrFail();
            $prefix = strtoupper(substr(Str::slug($categoryName), 0, 4));

            foreach ($names as $index => $name) {
                $reference = sprintf('DEMO-%s-%03d', $prefix, $index + 1);

                Product::firstOrCreate(
                    ['reference' => $reference],
                    [
                        'product_category_id' => $category->id,
                        'name' => $name,
                        'description' => 'Artículo ilustrativo de demostración. La información comercial, ficha técnica, precio y disponibilidad deben ser confirmados por ORVEX antes de cualquier venta.',
                        'base_price_cop' => null,
                        'country_prices' => [
                            'Colombia' => null,
                            'Venezuela' => null,
                            'Ecuador' => null,
                            'Panamá' => null,
                        ],
                        'image_url' => '/media/imagenes/demo-product.svg',
                        'technical_specs' => [
                            ['name' => 'Referencia', 'value' => $reference],
                            ['name' => 'Categoría', 'value' => $categoryName],
                            ['name' => 'Estado', 'value' => 'Demostración; datos pendientes de validación'],
                        ],
                        'features' => ['Producto de demostración', 'No disponible para compra'],
                        'stock' => 0,
                        'is_demo' => true,
                        'is_published' => true,
                    ],
                );
            }
        }
    }
}
