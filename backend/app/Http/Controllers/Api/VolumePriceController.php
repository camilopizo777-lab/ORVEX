<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\ProductVolumePrice;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class VolumePriceController extends Controller
{
    public function show(Product $product): JsonResponse
    {
        return response()->json([
            'product_id' => $product->id,
            'tiers' => $product->volumePrices()->orderBy('country')->orderBy('minimum_quantity')->get(),
        ]);
    }

    public function replace(Request $request, Product $product): JsonResponse
    {
        $validated = $request->validate([
            'tiers' => ['required', 'array', 'max:100'],
            'tiers.*.country' => ['required', 'string', Rule::in(['Colombia', 'Venezuela', 'Ecuador', 'Panamá'])],
            'tiers.*.minimum_quantity' => ['required', 'integer', 'min:1', 'max:100000'],
            'tiers.*.unit_price' => ['required', 'integer', 'min:0'],
        ]);

        DB::transaction(function () use ($product, $validated): void {
            $product->volumePrices()->delete();
            $product->volumePrices()->createMany($validated['tiers']);
        });

        return response()->json(['tiers' => $product->volumePrices()->orderBy('country')->orderBy('minimum_quantity')->get()]);
    }
}
