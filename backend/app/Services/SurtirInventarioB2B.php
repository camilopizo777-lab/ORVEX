<?php

namespace App\Services;

use App\Models\Order;
use App\Models\Store;
use App\Models\StoreInventory;
use App\Models\StoreInventoryMovement;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Surte el inventario local de la tienda B2B con los ítems de un pedido aprobado/entregado. */
class SurtirInventarioB2B
{
    /**
     * Idempotente: si el pedido ya generó movimientos de compra, no duplicate stock.
     *
     * @return array{store_id: int,items: int,unidades: int,ya_surtido: bool}
     */
    public function ejecutar(Order $pedido): array
    {
        return DB::transaction(function () use ($pedido): array {
            $orden = Order::query()->whereKey($pedido->id)->lockForUpdate()->firstOrFail();
            $cliente = $orden->customer()->lockForUpdate()->firstOrFail();

            $yaSurtido = StoreInventoryMovement::query()
                ->where('order_id', $orden->id)
                ->where('type', 'purchase')
                ->exists();
            if ($yaSurtido) {
                $store = Store::query()->where('owner_user_id', $cliente->id)->first();

                return ['store_id' => $store?->id ?? 0, 'items' => 0, 'unidades' => 0, 'ya_surtido' => true];
            }

            $store = Store::query()
                ->where('owner_user_id', $cliente->id)
                ->lockForUpdate()
                ->first();

            if (! $store) {
                $slug = Str::slug($cliente->name) ?: 'tienda';
                $store = Store::create([
                    'owner_user_id' => $cliente->id,
                    'name' => $cliente->name,
                    'slug' => $slug.'-'.$cliente->id,
                    'status' => 'active',
                ]);
                $cliente->update(['store_id' => $store->id]);
            }

            $items = 0;
            $unidades = 0;
            foreach ($orden->items()->with('product')->get()->sortBy('product_id') as $item) {
                $inventario = StoreInventory::query()
                    ->where('store_id', $store->id)
                    ->where('product_id', $item->product_id)
                    ->lockForUpdate()
                    ->first();

                if (! $inventario) {
                    $inventario = StoreInventory::create([
                        'store_id' => $store->id,
                        'product_id' => $item->product_id,
                        'stock' => 0,
                        'retail_prices' => $item->product?->publicPricesByCountry() ?? [],
                    ]);
                }

                $antes = (int) $inventario->stock;
                $despues = $antes + $item->quantity;
                if ($despues > 4294967295) {
                    throw ValidationException::withMessages([
                        'stock' => ["El inventario de tienda supera el límite permitido para {$item->name}."],
                    ]);
                }

                $retailPrices = array_replace(
                    $item->product?->publicPricesByCountry() ?? [],
                    is_array($inventario->retail_prices) ? $inventario->retail_prices : [],
                );
                $inventario->update([
                    'stock' => $despues,
                    'retail_prices' => $retailPrices,
                ]);
                StoreInventoryMovement::create([
                    'store_id' => $store->id,
                    'store_inventory_id' => $inventario->id,
                    'product_id' => $item->product_id,
                    'user_id' => $orden->user_id,
                    'order_id' => $orden->id,
                    'type' => 'purchase',
                    'quantity_change' => $item->quantity,
                    'stock_before' => $antes,
                    'stock_after' => $despues,
                ]);
                $items++;
                $unidades += $item->quantity;
            }

            return ['store_id' => $store->id, 'items' => $items, 'unidades' => $unidades, 'ya_surtido' => false];
        });
    }
}
