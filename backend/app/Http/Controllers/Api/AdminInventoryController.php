<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\ProductPriceHistory;
use App\Models\ProductStockMovement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Controlador de Inventario Administrativo Central.
 * 
 * Gestiona el stock principal de la plataforma mayorista ORVEX,
 * actualización de precios multimoneda por país y registro
 * de movimientos con auditoría transaccional.
 */
class AdminInventoryController extends Controller
{
    /**
     * Registrar un ingreso de mercancía (restock) al inventario central.
     *
     * @param  \Illuminate\Http\Request  $request
     * @param  \App\Models\Product  $product
     * @return \Illuminate\Http\JsonResponse
     * @throws \Illuminate\Validation\ValidationException
     */
    public function restock(Request $request, Product $product): JsonResponse
    {
        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'min:1', 'max:1000000'],
            'reason' => ['required', 'string', 'max:255'],
        ]);

        $updatedProduct = DB::transaction(function () use ($request, $product, $validated): Product {
            $lockedProduct = Product::query()->lockForUpdate()->findOrFail($product->id);
            $stockBefore = $lockedProduct->stock;
            $stockAfter = $stockBefore + $validated['quantity'];

            if ($stockAfter > 4294967295) {
                throw ValidationException::withMessages([
                    'quantity' => ['La cantidad supera el límite de inventario permitido.'],
                ]);
            }

            $lockedProduct->update(['stock' => $stockAfter]);
            ProductStockMovement::create([
                'product_id' => $lockedProduct->id,
                'user_id' => $request->user()->id,
                'type' => 'restock',
                'quantity_change' => $validated['quantity'],
                'stock_before' => $stockBefore,
                'stock_after' => $stockAfter,
                'reason' => $validated['reason'],
            ]);

            return $lockedProduct->fresh();
        });

        return response()->json([
            'message' => 'Restock registrado correctamente.',
            'product' => [
                'id' => $updatedProduct->id,
                'stock' => $updatedProduct->stock,
            ],
        ]);
    }

    /**
     * Actualizar precios por mercado internacional con registro de histórico.
     *
     * @param  \Illuminate\Http\Request  $request
     * @param  \App\Models\Product  $product
     * @return \Illuminate\Http\JsonResponse
     * @throws \Illuminate\Validation\ValidationException
     */
    public function updatePrices(Request $request, Product $product): JsonResponse
    {
        $validated = $request->validate([
            'base_price_cop' => ['required', 'integer', 'min:1'],
            'country_prices' => ['required', 'array'],
            'country_prices.Venezuela' => ['nullable', 'integer', 'min:1'],
            'country_prices.Ecuador' => ['nullable', 'integer', 'min:1'],
            'country_prices.Panamá' => ['nullable', 'integer', 'min:1'],
            'confirm_as_real' => ['required', 'boolean'],
        ]);

        $updatedProduct = DB::transaction(function () use ($request, $product, $validated): Product {
            $lockedProduct = Product::query()->lockForUpdate()->findOrFail($product->id);

            if ($lockedProduct->is_demo && ! $validated['confirm_as_real']) {
                throw ValidationException::withMessages([
                    'confirm_as_real' => ['Confirma que los datos del producto fueron verificados para habilitarlo como producto real.'],
                ]);
            }

            $prices = [
                'Colombia' => (int) $validated['base_price_cop'],
                'Venezuela' => $validated['country_prices']['Venezuela'] ?? null,
                'Ecuador' => $validated['country_prices']['Ecuador'] ?? null,
                'Panamá' => $validated['country_prices']['Panamá'] ?? null,
            ];
            $currencies = [
                'Colombia' => 'COP',
                'Venezuela' => 'VES',
                'Ecuador' => 'USD',
                'Panamá' => 'USD',
            ];
            $previousPrices = $lockedProduct->country_prices ?? [];
            $previousPrices['Colombia'] = $lockedProduct->base_price_cop;

            foreach ($prices as $country => $newPrice) {
                $oldPrice = $previousPrices[$country] ?? null;
                $oldPrice = $oldPrice === null ? null : (int) $oldPrice;
                $newPrice = $newPrice === null ? null : (int) $newPrice;

                if ($oldPrice === $newPrice) {
                    continue;
                }

                ProductPriceHistory::create([
                    'product_id' => $lockedProduct->id,
                    'user_id' => $request->user()->id,
                    'country' => $country,
                    'currency' => $currencies[$country],
                    'old_price' => $oldPrice,
                    'new_price' => $newPrice,
                ]);
            }

            $lockedProduct->update([
                'base_price_cop' => $prices['Colombia'],
                'country_prices' => $prices,
                'is_demo' => false,
                'is_published' => true,
            ]);

            return $lockedProduct->fresh();
        });

        return response()->json([
            'message' => 'Precios guardados y producto publicado con datos verificados.',
            'product' => [
                'id' => $updatedProduct->id,
                'base_price_cop' => $updatedProduct->base_price_cop,
                'country_prices' => $updatedProduct->country_prices,
                'stock' => $updatedProduct->stock,
                'is_demo' => $updatedProduct->is_demo,
                'is_published' => $updatedProduct->is_published,
            ],
        ]);
    }

    /**
     * Consultar el historial de movimientos de inventario y cambios de precio.
     *
     * @param  \App\Models\Product  $product
     * @return \Illuminate\Http\JsonResponse
     */
    public function history(Product $product): JsonResponse
    {
        return response()->json([
            'stock_movements' => ProductStockMovement::query()
                ->with(['user:id,name', 'order:id,number'])
                ->where('product_id', $product->id)
                ->latest()
                ->limit(20)
                ->get()
                ->map(fn (ProductStockMovement $movement): array => [
                    'id' => $movement->id,
                    'type' => $movement->type,
                    'quantity_change' => $movement->quantity_change,
                    'stock_before' => $movement->stock_before,
                    'stock_after' => $movement->stock_after,
                    'reason' => $movement->reason,
                    'order_number' => $movement->order?->number,
                    'user' => $movement->user->name,
                    'created_at' => $movement->created_at,
                ]),
            'price_history' => ProductPriceHistory::query()
                ->with('user:id,name')
                ->where('product_id', $product->id)
                ->latest()
                ->limit(20)
                ->get()
                ->map(fn (ProductPriceHistory $history): array => [
                    'id' => $history->id,
                    'country' => $history->country,
                    'currency' => $history->currency,
                    'old_price' => $history->old_price,
                    'new_price' => $history->new_price,
                    'user' => $history->user->name,
                    'created_at' => $history->created_at,
                ]),
        ]);
    }
}
