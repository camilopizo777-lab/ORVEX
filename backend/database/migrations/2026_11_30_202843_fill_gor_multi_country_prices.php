<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Asigna precios demo accesibles y coherentes a los 75 productos GOR-* en los 4
 * países (CO, VE, EC, PA). Idempotente: recalcula desde la referencia del producto.
 */
return new class extends Migration
{
    public function up(): void
    {
        $productos = DB::table('products')
            ->where('reference', 'like', 'GOR-%')
            ->orderBy('reference')
            ->get(['id', 'reference']);

        $ahora = now();

        foreach ($productos as $producto) {
            if (! preg_match('/^GOR-(\d{2})-(\d{2})$/', $producto->reference, $m)) {
                continue;
            }

            $cat = (int) $m[1];
            $num = (int) $m[2];
            $idx = (($cat - 1) * 15) + ($num - 1); // 0..74

            $co = 45000 + (int) (round($idx * 40000 / 74 / 1000) * 1000);
            $ec = 12 + (int) round($idx * 10 / 74);
            $pa = 12 + (int) round($idx * 9 / 74);
            $ve = 680 + (int) (round($idx * 670 / 74 / 10) * 10);

            $co = max(45000, min(85000, $co));
            $ec = max(12, min(22, $ec));
            $pa = max(12, min(21, $pa));
            $ve = max(680, min(1350, $ve));

            DB::table('products')->where('id', $producto->id)->update([
                'base_price_cop' => $co,
                'country_prices' => json_encode([
                    'Colombia' => $co,
                    'Venezuela' => $ve,
                    'Ecuador' => $ec,
                    'Panamá' => $pa,
                ], JSON_UNESCAPED_UNICODE),
                'is_published' => true,
                'updated_at' => $ahora,
            ]);

            DB::table('product_volume_prices')->where('product_id', $producto->id)->delete();

            $filas = [];
            foreach ([
                'Colombia' => ['base' => $co, 'floor' => 36000],
                'Venezuela' => ['base' => $ve, 'floor' => 540],
                'Ecuador' => ['base' => $ec, 'floor' => 10],
                'Panamá' => ['base' => $pa, 'floor' => 9],
            ] as $pais => $cfg) {
                $base = $cfg['base'];
                $floor = $cfg['floor'];
                foreach ([12 => 0.93, 24 => 0.87, 50 => 0.80] as $cantidad => $factor) {
                    $precio = (int) round($base * $factor);
                    if ($pais === 'Colombia') {
                        $precio = (int) (round($precio / 500) * 500);
                    } elseif ($pais === 'Venezuela') {
                        $precio = (int) (round($precio / 10) * 10);
                    }
                    $precio = max($floor, min($base, $precio));
                    $filas[] = [
                        'product_id' => $producto->id,
                        'country' => $pais,
                        'minimum_quantity' => $cantidad,
                        'unit_price' => $precio,
                        'created_at' => $ahora,
                        'updated_at' => $ahora,
                    ];
                }
            }

            DB::table('product_volume_prices')->insert($filas);
        }
    }

    public function down(): void
    {
        // Precios demo: no se revierten para evitar dejar productos sin precio.
    }
};
