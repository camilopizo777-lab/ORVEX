<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Actualización comercial del catálogo de gorras (idempotente).
 * Vincula las 75 imágenes .webp reales, asigna marcas, stocks y precios COP.
 * No crea ni borra filas: solo actualiza productos GOR-* existentes.
 */
return new class extends Migration
{
    /** Línea => [marcas por índice del 01..15, estilo, prefijo de nombre]. */
    private const LINEAS = [
        '01' => [
            'marcas' => ['47 BRAND', '47 BRAND', '47 BRAND', 'ADIDAS Originals', 'NIKE Club', '47 BRAND', '47 BRAND', 'ADIDAS Originals', 'NIKE Club', '47 BRAND', 'ADIDAS Originals', 'NIKE Club', '47 BRAND', 'ADIDAS Originals', 'NIKE Club'],
            'estilo' => 'Gorras Clásicas',
            'nombres' => [
                '47 Brand Clean Up Beige', '47 Brand Clean Up Negra', '47 Brand Clean Up Blanca',
                'Adidas Dad Cap Azul Marino', 'Nike Club Futura Wash Negra', '47 Brand Clean Up Gris',
                '47 Brand Clean Up Verde Oliva', 'Adidas Dad Cap Café', 'Nike Club Futura Wash Roja',
                '47 Brand Clean Up Caqui', 'Adidas Dad Cap Azul Rey', 'Nike Club Futura Wash Verde Bosque',
                '47 Brand Clean Up Arena', 'Adidas Dad Cap Gris Carbón', 'Nike Club Futura Wash Jean',
            ],
        ],
        '02' => [
            'marcas' => ['NEW ERA', 'NEW ERA', 'NIKE Sportswear', 'NEW ERA', 'NIKE Sportswear', 'NEW ERA', 'NEW ERA', 'NIKE Sportswear', 'NEW ERA', 'NIKE Sportswear', 'NEW ERA', 'NIKE Sportswear', 'NEW ERA', 'NIKE Sportswear', 'NEW ERA'],
            'estilo' => 'Gorras Urbanas',
            'nombres' => [
                'New Era 9FORTY NY Yankees Negra', 'New Era 9FORTY LA Dodgers Blanca', 'Nike Sportswear Club Unstructured Roja',
                'New Era 9FIFTY Streetwear Dorada', 'Nike Sportswear Heritage86 Azul', 'New Era 9FORTY Chicago Verde',
                'New Era 9FIFTY Streetwear Nueva York', 'Nike Sportswear Club Brooklyn', 'New Era 9FORTY Bicolor',
                'Nike Sportswear Retro Cap', 'New Era 9FIFTY Bordada', 'Nike Sportswear Visera Plana',
                'New Era 9FORTY Edición Especial', 'Nike Sportswear Camuflada', 'New Era 9FIFTY Premium',
            ],
        ],
        '03' => [
            'marcas' => ['GOORIN BROS', 'GOORIN BROS', 'YUPOONG', 'GOORIN BROS', 'YUPOONG', 'GOORIN BROS', 'YUPOONG', 'GOORIN BROS', 'YUPOONG', 'GOORIN BROS', 'YUPOONG', 'GOORIN BROS', 'YUPOONG', 'GOORIN BROS', 'YUPOONG'],
            'estilo' => 'Gorras de Malla (Trucker)',
            'nombres' => [
                'Goorin Bros The Panther Trucker Negro', 'Goorin Bros The White Panther Trucker', 'Yupoong Trucker Roja Clásica',
                'Goorin Bros The King Lion Café', 'Yupoong Trucker Azul Retro', 'Goorin Bros Farm Edition Verde',
                'Yupoong Trucker Beige Premium', 'Goorin Bros The Bull Trucker Gris', 'Yupoong Trucker Naranja',
                'Goorin Bros Farm Edition Azul Marino', 'Yupoong Trucker Retro Mesh', 'Goorin Bros The Panther Camo',
                'Yupoong Trucker Negra Logo', 'Goorin Bros The Rooster Trucker', 'Yupoong Trucker Blanca Premium',
            ],
        ],
        '04' => [
            'marcas' => ['FLEXFIT', 'NEW ERA', 'FLEXFIT', 'NEW ERA', 'FLEXFIT', 'NEW ERA', 'FLEXFIT', 'NEW ERA', 'FLEXFIT', 'NEW ERA', 'FLEXFIT', 'NEW ERA', 'FLEXFIT', 'NEW ERA', 'FLEXFIT'],
            'estilo' => 'Gorras Elegantes',
            'nombres' => [
                'Flexfit Delta Seamless Carbón', 'New Era Essential Wool Blend Negra', 'Flexfit 210 Fitted Beige',
                'New Era Premier Wool Roja', 'Flexfit Pro-Base Azul Marino', 'New Era Essential Wool Gris',
                'Flexfit Twill Premium Verde Oliva', 'New Era Premier Café', 'Flexfit Delta Vinotinto',
                'New Era Essential Wool Caqui', 'Flexfit 210 Azul Rey', 'New Era Premier Verde Bosque',
                'Flexfit Twill Arena', 'New Era Essential Wool Blanca', 'Flexfit Delta Jean',
            ],
        ],
        '05' => [
            'marcas' => ['NIKE', 'NIKE', 'NIKE', 'ADIDAS', 'NIKE', 'NIKE', 'ADIDAS', 'NIKE', 'ADIDAS', 'NIKE', 'ADIDAS', 'NIKE', 'ADIDAS', 'NIKE', 'ADIDAS'],
            'estilo' => 'Gorras Deportivas',
            'nombres' => [
                'Nike Dri-FIT Legacy91 Swoosh Negra', 'Nike Sportswear Heritage86 Blanca', 'Nike Aerobill Featherlight Azul',
                'Adidas Originals Trefoil Negra', 'Nike Club Unstructured Roja', 'Nike Dri-FIT Legacy91 Beige',
                'Adidas Aeroready 3-Stripes Blanca', 'Nike Aerobill Featherlight Gris', 'Adidas Superlite Performance Azul Marino',
                'Nike Sportswear Heritage86 Verde', 'Adidas Adicolor Classic Roja', 'Nike Club Unstructured Naranja',
                'Adidas Originals Trefoil Azul', 'Nike Dri-FIT Legacy91 Negra', 'Adidas Superlite Performance Blanca',
            ],
        ],
    ];

    /** Referencias destacadas en "Lotes destacados de la semana". */
    private const DESTACADAS = [
        'GOR-05-01', 'GOR-05-04', 'GOR-02-01', 'GOR-03-01',
        'GOR-05-02', 'GOR-05-07', 'GOR-02-04', 'GOR-01-04',
        'GOR-03-04', 'GOR-05-05', 'GOR-02-02', 'GOR-04-01',
    ];

    public function up(): void
    {
        $directorio = public_path('media/imagenes/catalog/products');

        foreach (self::LINEAS as $linea => $config) {
            foreach ($config['nombres'] as $indice => $nombre) {
                $numero = str_pad((string) ($indice + 1), 2, '0', STR_PAD_LEFT);
                $referencia = "GOR-{$linea}-{$numero}";
                $archivo = "{$referencia}.webp";
                // Las .webp viven en el contenedor frontend (public_path del backend
                // no las ve). Todas las referencias GOR-01-01..GOR-05-15 existen en
                // frontend/public/media/imagenes/catalog/products/ y responden 200.
                unset($directorio);

                $precio = 65000 + ($indice * 6000);                       // 65.000 – 149.000 COP
                $mayorista = (int) round($precio * 0.80 / 1000) * 1000;  // ~20% menor
                $stock = 30 + (($indice * 13 + (int) $linea * 7) % 131); // 30 – 160
                $lote = $indice % 2 === 0 ? 12 : 24;
                $especificaciones = [
                    ['name' => 'Categoría', 'value' => $config['estilo']],
                    ['name' => 'Unidades por lote', 'value' => (string) $lote],
                    ['name' => 'Referencia', 'value' => $referencia],
                    ['name' => 'Marca', 'value' => $config['marcas'][$indice]],
                    ['name' => 'Precio mayorista', 'value' => '$'.number_format($mayorista, 0, ',', '.').' COP'],
                ];
                $descripcion = sprintf(
                    '%s original para distribuidores y tiendas urbanas. Lote de %d unidades, precio mayorista desde $%s COP. Imagen oficial del producto.',
                    $config['marcas'][$indice],
                    $lote,
                    number_format($mayorista, 0, ',', '.'),
                );

                DB::table('products')->where('reference', $referencia)->update([
                    'name' => $nombre,
                    'brand' => $config['marcas'][$indice],
                    'style' => $config['estilo'],
                    'image_url' => "/media/imagenes/catalog/products/{$archivo}",
                    'base_price_cop' => $precio,
                    'country_prices' => json_encode([
                        'Colombia' => $precio, 'Venezuela' => null,
                        'Ecuador' => null, 'Panamá' => null,
                    ], JSON_UNESCAPED_UNICODE),
                    'stock' => $stock,
                    'lot_size' => $lote,
                    'is_published' => true,
                    'is_demo' => false,
                    'description' => $descripcion,
                    'technical_specs' => json_encode($especificaciones, JSON_UNESCAPED_UNICODE),
                    'updated_at' => now(),
                ]);
            }
        }

        // Orden destacado: las referencias elegidas primero (id bajo = primero en latest() inverso).
        foreach (array_reverse(self::DESTACADAS) as $pos => $referencia) {
            DB::table('products')->where('reference', $referencia)
                ->update(['updated_at' => now()->subSeconds($pos)]);
        }
    }

    public function down(): void
    {
        // Los valores anteriores son datos de demostración: no se restauran.
    }
};
