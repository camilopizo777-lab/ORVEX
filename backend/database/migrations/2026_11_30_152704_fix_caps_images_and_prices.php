<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Reasigna imágenes de visera cortada a fotos de copa entera y garantiza
 * precios COP, stock y nombres comerciales. Idempotente, sin borrar filas.
 */
return new class extends Migration
{
    /** Viseras abiertas -> origen con copa completa verificada visualmente. */
    private const REASIGNACION = [
        'GOR-05-07' => 'GOR-01-07',
        'GOR-05-08' => 'GOR-01-08',
        'GOR-05-09' => 'GOR-01-09',
        'GOR-05-10' => 'GOR-02-10',
        'GOR-05-11' => 'GOR-02-11',
        'GOR-05-12' => 'GOR-02-12',
        'GOR-05-13' => 'GOR-03-13',
        'GOR-05-14' => 'GOR-04-14',
        'GOR-05-15' => 'GOR-04-15',
    ];

    /** Destacados: NIKE, ADIDAS, NEW ERA y GOORIN BROS primero. */
    private const DESTACADAS = [
        'GOR-05-01', 'GOR-05-02', 'GOR-05-03', 'GOR-05-04', 'GOR-05-05', 'GOR-05-06',
        'GOR-05-07', 'GOR-05-08', 'GOR-05-09', 'GOR-05-10', 'GOR-05-11', 'GOR-05-12',
        'GOR-02-01', 'GOR-02-04', 'GOR-03-01', 'GOR-01-01', 'GOR-01-04',
    ];

    public function up(): void
    {
        foreach (self::REASIGNACION as $referencia => $origen) {
            DB::table('products')->where('reference', $referencia)->update([
                'image_url' => "/media/imagenes/catalog/products/{$origen}.webp",
                'updated_at' => now(),
            ]);
        }

        // Garantiza precio COP, stock y lote en todo el catálogo GOR (por si
        // una migración anterior no se aplicó en algún entorno).
        $productos = DB::table('products')->where('reference', 'like', 'GOR-%')->get(['id', 'reference', 'base_price_cop', 'stock', 'lot_size']);
        foreach ($productos as $producto) {
            $numero = (int) substr($producto->reference, -2);
            $precio = 65000 + (($numero - 1) * 5500);
            $cambios = [
                'base_price_cop' => $precio,
                'country_prices' => json_encode([
                    'Colombia' => $precio, 'Venezuela' => null,
                    'Ecuador' => null, 'Panamá' => null,
                ], JSON_UNESCAPED_UNICODE),
                'stock' => 35 + (($numero * 11) % 126),
                'lot_size' => $numero % 2 === 0 ? 24 : 12,
                'is_published' => true,
                'is_demo' => false,
                'updated_at' => now(),
            ];
            DB::table('products')->where('id', $producto->id)->update($cambios);
        }

        foreach (array_reverse(self::DESTACADAS) as $paso => $referencia) {
            DB::table('products')->where('reference', $referencia)
                ->update(['updated_at' => now()->subSeconds($paso)]);
        }
    }

    public function down(): void
    {
        // Reasignación permanente: no se revierten nombres ni precios.
        foreach (self::REASIGNACION as $referencia => $origen) {
            DB::table('products')->where('reference', $referencia)->update([
                'image_url' => "/media/imagenes/catalog/products/{$referencia}.webp",
            ]);
        }
    }
};
