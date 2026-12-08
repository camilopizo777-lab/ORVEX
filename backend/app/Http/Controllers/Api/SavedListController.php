<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SavedList;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SavedListController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json([
            'lists' => SavedList::query()
                ->where('user_id', $request->user()->id)
                ->with('items.product:id,name,reference,image_url,is_published')
                ->latest()
                ->get()
                ->map(fn (SavedList $list): array => $this->payload($list)),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'items' => ['nullable', 'array', 'max:100'],
            'items.*.product_id' => ['required', 'integer', Rule::exists('products', 'id')],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:10000'],
        ]);

        $list = DB::transaction(function () use ($request, $validated): SavedList {
            $list = SavedList::create(['user_id' => $request->user()->id, 'name' => $validated['name']]);
            if (! empty($validated['items'])) {
                $list->items()->createMany($validated['items']);
            }
            return $list->load('items.product:id,name,reference,image_url,is_published');
        });

        return response()->json(['list' => $this->payload($list)], 201);
    }

    public function update(Request $request, SavedList $list): JsonResponse
    {
        abort_unless($list->user_id === $request->user()->id, 404);
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'items' => ['sometimes', 'array', 'max:100'],
            'items.*.product_id' => ['required', 'integer', Rule::exists('products', 'id')],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:10000'],
        ]);

        DB::transaction(function () use ($list, $validated): void {
            if (array_key_exists('name', $validated)) $list->update(['name' => $validated['name']]);
            if (array_key_exists('items', $validated)) {
                $list->items()->delete();
                $list->items()->createMany($validated['items']);
            }
        });

        return response()->json(['list' => $this->payload($list->fresh()->load('items.product:id,name,reference,image_url,is_published'))]);
    }

    public function destroy(Request $request, SavedList $list): JsonResponse
    {
        abort_unless($list->user_id === $request->user()->id, 404);
        $list->delete();
        return response()->json(['message' => 'Lista guardada eliminada.']);
    }

    private function payload(SavedList $list): array
    {
        return [
            'id' => $list->id,
            'name' => $list->name,
            'created_at' => $list->created_at,
            'updated_at' => $list->updated_at,
            'items' => $list->items->map(fn ($item): array => [
                'product_id' => $item->product_id,
                'quantity' => $item->quantity,
                'product' => $item->product ? [
                    'id' => $item->product->id,
                    'name' => $item->product->name,
                    'reference' => $item->product->reference,
                    'image_url' => $item->product->image_url,
                    'is_published' => $item->product->is_published,
                ] : null,
            ])->all(),
        ];
    }
}
