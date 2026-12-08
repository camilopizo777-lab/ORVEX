<?php

namespace App\Http\Controllers\Api;

use App\Support\MediaUrl;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\Store;
use App\Models\StoreInventory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class StoreInventoryImageController extends Controller
{
    public function store(Request $request, Product $product): JsonResponse
    {
        $validated = $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120', 'dimensions:max_width=4000,max_height=4000'],
        ]);
        $store = Store::query()
            ->whereKey($request->user()->store_id)
            ->where('status', 'active')
            ->firstOrFail();
        $inventory = StoreInventory::query()
            ->where('store_id', $store->id)
            ->where('product_id', $product->id)
            ->where('stock', '>', 0)
            ->firstOrFail();
        $imagePath = $validated['image']->store("products/stores/{$store->id}", config('filesystems.default'));

        if (! is_string($imagePath)) {
            return response()->json(['message' => 'No se pudo guardar la imagen de tu tienda. Intenta nuevamente.'], 500);
        }

        $previousPath = $inventory->image_path;
        $inventory->update(['image_path' => $imagePath]);

        if ($previousPath && str_starts_with($previousPath, "products/stores/{$store->id}/")
            && ! Storage::disk(config('filesystems.default'))->delete($previousPath)) {
            Log::warning('No se pudo limpiar la imagen anterior de una tienda.', [
                'store_id' => $store->id,
                'store_inventory_id' => $inventory->id,
            ]);
        }

        return response()->json([
            'message' => 'La imagen de este producto se actualizó en tu tienda.',
            'image_url' => MediaUrl::for($imagePath),
        ]);
    }
}
