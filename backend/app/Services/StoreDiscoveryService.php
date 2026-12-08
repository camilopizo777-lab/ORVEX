<?php

namespace App\Services;

use App\Models\Product;
use App\Models\Store;
use App\Support\MediaUrl;

/** Descubrimiento público de subtiendas B2B con inventario real (AI-B2C-2.0). */
class StoreDiscoveryService
{
    /**
     * @return list<array<string, mixed>>
     */
    public function tiendasActivas(): array
    {
        return Store::query()
            ->where('status', 'active')
            ->whereHas('owner', fn ($q) => $q->where('role', 'b2b_customer')->where('approval_status', 'approved'))
            ->whereHas('inventory', fn ($q) => $q->where('stock', '>', 0))
            ->with(['owner:id,name,country,city,photo_url', 'inventory' => fn ($q) => $q->where('stock', '>', 0)->with('product:id,name,reference,image_url,is_published,is_demo')])
            ->orderBy('id')
            ->get()
            ->map(fn (Store $store): array => $this->payload($store))
            ->all();
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function tiendasConProducto(int $productoId, ?string $pais = null): array
    {
        $producto = Product::query()->whereKey($productoId)->where('is_published', true)->first();
        if (! $producto) {
            return [];
        }

        return Store::query()
            ->where('status', 'active')
            ->whereHas('owner', fn ($q) => $q->where('role', 'b2b_customer')->where('approval_status', 'approved'))
            ->whereHas('inventory', function ($q) use ($productoId): void {
                $q->where('product_id', $productoId)->where('stock', '>', 0);
            })
            ->with(['owner:id,name,country', 'inventory' => fn ($q) => $q->where('product_id', $productoId)->where('stock', '>', 0)])
            ->orderBy('id')
            ->get()
            ->filter(function (Store $store) use ($pais): bool {
                if ($pais === null) {
                    return true;
                }

                return ($store->owner?->country ?? 'Colombia') === $pais;
            })
            ->map(function (Store $store) use ($productoId): array {
                $inventario = $store->inventory->firstWhere('product_id', $productoId);
                $precios = is_array($inventario?->retail_prices) ? $inventario->retail_prices : [];
                $precio = collect($precios)->first(fn ($valor) => is_numeric($valor) && (int) $valor > 0);

                return [
                    'id' => $store->id,
                    'name' => $store->name,
                    'slug' => $store->slug,
                    'country' => $store->owner?->country ?? 'Colombia',
                    'price' => $precio === null ? null : (int) $precio,
                    'stock' => (int) ($inventario?->stock ?? 0),
                    'url' => '/'.$store->slug,
                ];
            })
            ->values()
            ->all();
    }

    /** @return array<string, mixed> */
    private function payload(Store $store): array
    {
        $inventario = $store->inventory->filter(fn ($item) => $item->product?->is_published && ! $item->product?->is_demo);
        $destacados = $inventario->take(3)->map(function ($item): array {
            $precios = is_array($item->retail_prices) ? $item->retail_prices : [];
            $precio = collect($precios)->first(fn ($valor) => is_numeric($valor) && (int) $valor > 0);

            return [
                'id' => $item->product_id,
                'name' => $item->product?->name,
                'reference' => $item->product?->reference,
                'price' => $precio === null ? null : (int) $precio,
                'image' => $item->image_path ? MediaUrl::for($item->image_path) : ($item->product?->image_url ?? null),
            ];
        })->all();

        return [
            'id' => $store->id,
            'name' => $store->name,
            'slug' => $store->slug,
            'country' => $store->owner?->country ?? 'Colombia',
            'city' => $store->owner?->city,
            'logo' => $store->owner?->photo_url,
            'available_products_count' => $inventario->count(),
            'total_units' => (int) $inventario->sum('stock'),
            'featured_products' => $destacados,
            'url' => '/'.$store->slug,
        ];
    }
}
