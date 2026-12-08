<?php

namespace App\Console\Commands;

use App\Models\Product;
use App\Models\Store;
use App\Models\StoreInventory;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class ConfigureAdrianStoreRetailPrices extends Command
{
    protected $signature = 'orvex:configure-adrian-store-pricing';

    protected $description = "Apply 25% retail margins to Adrian's store inventory without changing catalog prices";

    public function handle(): int
    {
        $store = Store::query()
            ->where('slug', 'adriancastillo-18')
            ->whereHas('owner', fn ($query) => $query->where('email', 'adrian@gmail.com'))
            ->first();

        if (! $store) {
            $this->error("No se encontró la tienda adriancastillo-18 asignada a adrian@gmail.com.");

            return self::FAILURE;
        }

        try {
            $updated = DB::transaction(function () use ($store): int {
                $inventory = StoreInventory::query()
                    ->where('store_id', $store->id)
                    ->lockForUpdate()
                    ->get();

                if ($inventory->isEmpty()) {
                    throw new InvalidArgumentException('La tienda de Adrián no tiene productos asignados en su inventario.');
                }

                $products = Product::query()
                    ->whereIn('id', $inventory->pluck('product_id'))
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                foreach ($inventory as $item) {
                    $product = $products->get($item->product_id);
                    if (! $product) {
                        throw new InvalidArgumentException("No se encontró el producto {$item->product_id} del inventario de Adrián.");
                    }

                    $basePrices = [
                        'Colombia' => $product->country_prices['Colombia'] ?? $product->base_price_cop,
                        'Venezuela' => $product->country_prices['Venezuela'] ?? null,
                        'Ecuador' => $product->country_prices['Ecuador'] ?? null,
                        'Panamá' => $product->country_prices['Panamá'] ?? null,
                    ];

                    foreach ($basePrices as $country => $basePrice) {
                        if (! is_numeric($basePrice) || (float) $basePrice <= 0) {
                            throw new InvalidArgumentException(
                                "El producto {$product->reference} no tiene un precio base válido para {$country}; no se aplicaron cambios."
                            );
                        }
                    }

                    $retailPrices = is_array($item->retail_prices) ? $item->retail_prices : [];
                    $retailPrices['Colombia'] = (int) round((float) $basePrices['Colombia'] * 1.25, -2);
                    $retailPrices['Venezuela'] = (int) round((float) $basePrices['Venezuela'] * 1.25, 0);
                    $retailPrices['Ecuador'] = round((float) $basePrices['Ecuador'] * 1.25, 2);
                    $retailPrices['Panamá'] = round((float) $basePrices['Panamá'] * 1.25, 2);

                    $item->retail_prices = $retailPrices;
                    $item->save();
                }

                return $inventory->count();
            });
        } catch (InvalidArgumentException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->info("Precios B2C actualizados para {$updated} productos de adriancastillo-18; el catálogo maestro no fue modificado.");

        return self::SUCCESS;
    }
}
