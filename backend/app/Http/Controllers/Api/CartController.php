<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Services\CartPricingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CartController extends Controller
{
    public function quote(Request $request): JsonResponse
    {
        if ($request->user()->approval_status !== 'approved') {
            abort(403, 'Solo los clientes B2B aprobados pueden cotizar un carrito.');
        }

        $validated = $request->validate([
            'country' => ['required', 'string', Rule::in(['Colombia', 'Venezuela', 'Ecuador', 'Panamá'])],
            'city' => ['nullable', 'string', 'max:120'],
            'coupon' => ['nullable', 'string', 'max:40'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.product_id' => ['required', 'integer', 'distinct', Rule::exists('products', 'id')],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:10000'],
        ]);

        return response()->json(
            app(CartPricingService::class)->quote(
                $validated['items'],
                $validated['country'],
                $validated['city'] ?? null,
                $validated['coupon'] ?? null,
            )
        );
    }

    public function validateCart(Request $request): JsonResponse
    {
        if ($request->user()->approval_status !== 'approved') {
            abort(403, 'Solo los clientes B2B aprobados pueden validar un carrito.');
        }

        $validated = $request->validate([
            'country' => ['required', 'string', Rule::in(['Colombia', 'Venezuela', 'Ecuador', 'Panamá'])],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.product_id' => ['required', 'integer', 'distinct', Rule::exists('products', 'id')],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:10000'],
        ]);

        $products = Product::query()
            ->whereIn('id', array_column($validated['items'], 'product_id'))
            ->where('is_published', true)
            ->get()
            ->keyBy('id');

        $items = [];
        foreach ($validated['items'] as $requestedItem) {
            $product = $products->get($requestedItem['product_id']);
            $quantity = $requestedItem['quantity'];
            if (! $product || $product->is_demo || $product->stock < $quantity) {
                $productName = $product ? $product->name : 'El producto';
                throw ValidationException::withMessages([
                    'items' => ["{$productName} no tiene stock suficiente."],
                ]);
            }

            $unitPrice = $product->priceForCountryAndQuantity($validated['country'], $quantity);
            if ($unitPrice === null) {
                throw ValidationException::withMessages([
                    'items' => ["El precio de {$product->name} debe confirmarse antes de pedirlo."],
                ]);
            }

            $items[] = [
                'product_id' => $product->id,
                'reference' => $product->reference,
                'name' => $product->name,
                'quantity' => $quantity,
                'unit_price' => $unitPrice,
                'subtotal' => $unitPrice * $quantity,
            ];
        }

        return response()->json([
            'country' => $validated['country'],
            'items' => $items,
            'total' => collect($items)->sum('subtotal'),
            'validated_at' => now()->toIso8601String(),
        ]);
    }
}
