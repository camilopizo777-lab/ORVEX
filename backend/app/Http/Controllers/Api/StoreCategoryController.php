<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StoreCategory;
use App\Support\OwnsStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/** Categorías propias del revendedor B2B, aisladas por tienda. */
class StoreCategoryController extends Controller
{
    use OwnsStore;

    public function index(Request $request): JsonResponse
    {
        $store = $this->ownedStore($request);

        return response()->json([
            'categories' => StoreCategory::query()
                ->where('store_id', $store->id)
                ->orderBy('position')
                ->orderBy('id')
                ->get()
                ->map(fn (StoreCategory $category): array => $category->payload())
                ->all(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $store = $this->ownedStore($request);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:140', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/'],
            'icon' => ['nullable', 'string', 'max:8'],
            'position' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ]);

        $base = $data['slug'] ?? Str::slug($data['name']);
        $slug = $base;
        $sufijo = 2;
        while (StoreCategory::query()->where('store_id', $store->id)->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$sufijo++;
        }

        $category = StoreCategory::query()->create([
            'store_id' => $store->id,
            'name' => $data['name'],
            'slug' => $slug,
            'icon' => $data['icon'] ?? null,
            'position' => $data['position'] ?? 0,
        ]);

        return response()->json([
            'message' => 'Categoría creada.',
            'category' => $category->payload(),
        ], 201);
    }

    public function update(Request $request, int $category): JsonResponse
    {
        $store = $this->ownedStore($request);
        $registro = StoreCategory::query()
            ->where('id', $category)
            ->where('store_id', $store->id)
            ->firstOrFail();

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:140', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/'],
            'icon' => ['nullable', 'string', 'max:8'],
            'position' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ]);

        $slug = $data['slug'] ?? $registro->slug;
        $existe = StoreCategory::query()
            ->where('store_id', $store->id)
            ->where('slug', $slug)
            ->whereKeyNot($registro->id)
            ->exists();
        if ($existe) {
            $slug = $slug.'-'.$registro->id;
        }

        $registro->update([
            'name' => $data['name'],
            'slug' => $slug,
            'icon' => $data['icon'] ?? null,
            'position' => $data['position'] ?? 0,
        ]);

        return response()->json([
            'message' => 'Categoría actualizada.',
            'category' => $registro->payload(),
        ]);
    }

    public function destroy(Request $request, int $category): JsonResponse
    {
        $store = $this->ownedStore($request);
        $registro = StoreCategory::query()
            ->where('id', $category)
            ->where('store_id', $store->id)
            ->firstOrFail();
        $registro->delete();

        return response()->json(['message' => 'Categoría eliminada.']);
    }
}
