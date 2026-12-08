<?php

namespace App\Console\Commands;

use App\Models\Product;
use App\Models\ProductPriceHistory;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 *Completa los precios internacionales del catálogo principal ORVEX.
 *
 * Regla de negocio: los productos de la matriz viven en `products` (sin store_id)
 * y los precios de reventa de cada aliado B2B en `store_inventory.retail_prices`.
 * Este comando NUNCA toca la tabla store_inventory: respeta al 100 % la autonomía
 * de precios de las subtiendas `/{slug}`.
 */
class SyncGlobalPrices extends Command
{
    protected $signature = 'orvex:sync-global-prices {--force : Recalcular también los precios ya configurados}';

    protected $description = 'Completa precios USD/VES faltantes en el catálogo principal ORVEX sin alterar subtiendas B2B';

    /** Tasa comercial COP → USD (Ecuador). */
    private const TASA_ECUADOR = 4100;

    /** Tasa competitiva de hub logístico COP → USD (Panamá). */
    private const TASA_PANAMA = 3950;

    /** Tasa referencial COP → VES (bolívares). */
    private const TASA_VENEZUELA = 0.239;

    public function handle(): int
    {
        $actualizados = 0;
        $omitidos = 0;
        $usuarioId = User::query()->where('role', 'admin')->value('id')
            ?? User::query()->value('id');

        DB::transaction(function () use (&$actualizados, &$omitidos, $usuarioId): void {
            Product::query()
                ->where('is_published', true)
                ->orderBy('id')
                ->chunkById(100, function ($productos) use (&$actualizados, &$omitidos, $usuarioId): void {
                    foreach ($productos as $producto) {
                        $cop = (int) ($producto->country_prices['Colombia'] ?? $producto->base_price_cop ?? 0);
                        if ($cop <= 0) {
                            $omitidos++;

                            continue;
                        }

                        $precios = is_array($producto->country_prices) ? $producto->country_prices : [];
                        $cambios = [];

                        foreach ([
                            'Ecuador' => $this->precioUsd($cop, self::TASA_ECUADOR),
                            'Panamá' => $this->precioUsd($cop, self::TASA_PANAMA),
                            'Venezuela' => $this->precioVes($cop),
                        ] as $pais => $precio) {
                            $actual = $precios[$pais] ?? null;
                            $debeActualizar = $this->option('force') || ! is_numeric($actual) || (int) $actual <= 0;
                            if (! $debeActualizar) {
                                continue;
                            }
                            $precios[$pais] = $precio;
                            $cambios[$pais] = $precio;

                            if ($usuarioId !== null) {
                                ProductPriceHistory::create([
                                    'product_id' => $producto->id,
                                    'user_id' => $usuarioId,
                                    'country' => $pais,
                                    'currency' => $pais === 'Venezuela' ? 'VES' : 'USD',
                                    'old_price' => is_numeric($actual) ? (int) $actual : null,
                                    'new_price' => $precio,
                                ]);
                            }
                        }

                        if ($cambios === []) {
                            $omitidos++;

                            continue;
                        }

                        $precios['Colombia'] = $cop;
                        $producto->update(['country_prices' => $precios]);
                        $actualizados++;
                    }
                });
        });

        $this->info("Catálogo principal ORVEX: {$actualizados} productos actualizados, {$omitidos} sin cambios.");
        $this->comment('Las subtiendas B2B (store_inventory.retail_prices) no fueron modificadas.');

        return self::SUCCESS;
    }

    /** Precio real en dólares, redondeado comercialmente a .00 o .50 USD. */
    private function precioUsd(int $cop, int $tasa): float
    {
        $usd = $cop / $tasa;
        $entero = floor($usd);
        $decimal = $usd - $entero;

        return $entero + ($decimal >= 0.75 ? 1.0 : ($decimal >= 0.25 ? 0.5 : 0.0));
    }

    /** Bolívares referenciales redondeados a decena. */
    private function precioVes(int $cop): int
    {
        return (int) (round($cop * self::TASA_VENEZUELA / 10) * 10);
    }
}
