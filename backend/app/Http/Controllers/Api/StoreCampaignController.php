<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StoreCampaign;
use App\Support\MediaUrl;
use App\Support\OwnsStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/** Carrusel de campañas propio de cada tienda B2B. */
class StoreCampaignController extends Controller
{
    use OwnsStore;

    public function index(Request $request): JsonResponse
    {
        $store = $this->ownedStore($request);

        return response()->json([
            'campaigns' => StoreCampaign::query()
                ->where('store_id', $store->id)
                ->with('category:id,name,slug')
                ->orderBy('position')
                ->orderBy('id')
                ->get(),
        ]);
    }

    /** Carrusel público de una tienda por slug (solo campañas publicadas y vigentes). */
    public function publicIndex(string $slug): JsonResponse
    {
        $campaigns = StoreCampaign::query()
            ->whereHas('store', fn ($query) => $query->where('slug', $slug)->where('status', 'active'))
            ->published()
            ->with('category:id,name,slug')
            ->orderBy('position')
            ->orderBy('id')
            ->get();

        return response()->json(['campaigns' => $campaigns]);
    }

    public function store(Request $request): JsonResponse
    {
        $store = $this->ownedStore($request);
        $campaign = new StoreCampaign;
        $campaign->store_id = $store->id;

        return $this->save($request, $campaign);
    }

    public function update(Request $request, StoreCampaign $campaign): JsonResponse
    {
        $store = $this->ownedStore($request);
        abort_unless($campaign->store_id === $store->id, 404, 'Campaña no encontrada en tu tienda.');

        return $this->save($request, $campaign);
    }

    public function destroy(Request $request, StoreCampaign $campaign): JsonResponse
    {
        $store = $this->ownedStore($request);
        abort_unless($campaign->store_id === $store->id, 404, 'Campaña no encontrada en tu tienda.');

        $this->removeStoredImage($campaign->image_url);
        $campaign->delete();

        return response()->json(['message' => 'Campaña eliminada.']);
    }

    private function save(Request $request, StoreCampaign $campaign): JsonResponse
    {
        $data = $request->validate([
            'internal_name' => ['required', 'string', 'max:120'],
            'title' => ['required', 'string', 'max:120'],
            'subtitle' => ['nullable', 'string', 'max:180'],
            'description' => ['nullable', 'string', 'max:500'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120', 'dimensions:min_width=800,min_height=450,max_width=4000,max_height=4000,ratio=16/9'],
            'image_alt' => ['nullable', 'string', 'max:180'],
            'button_text' => ['required', 'string', 'max:60'],
            'destination_type' => ['required', Rule::in(['category', 'url'])],
            'destination_url' => ['nullable', 'url:http,https', 'max:2048', 'required_if:destination_type,url'],
            'product_category_id' => ['nullable', 'integer', 'exists:product_categories,id', 'required_if:destination_type,category'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'status' => ['required', Rule::in(['draft', 'published', 'paused'])],
            'position' => ['required', 'integer', 'min:0', 'max:999'],
        ]);

        if ($request->hasFile('image')) {
            $previousImage = $campaign->image_url;
            $path = $request->file('image')->store(
                'campaigns/stores/'.$campaign->store_id,
                config('filesystems.default')
            );
            $data['image_url'] = MediaUrl::for($path);
            $this->removeStoredImage($previousImage);
        }

        unset($data['image']);
        $campaign->fill($data)->save();

        return response()->json(
            ['campaign' => $campaign->load('category:id,name,slug')],
            $campaign->wasRecentlyCreated ? 201 : 200
        );
    }

    private function removeStoredImage(?string $imageUrl): void
    {
        if (! $imageUrl || ! str_contains($imageUrl, '/storage/')) {
            return;
        }

        $relativePath = ltrim((string) parse_url($imageUrl, PHP_URL_PATH), '/');
        $relativePath = preg_replace('#^storage/#', '', $relativePath);

        if ($relativePath) {
            Storage::disk(config('filesystems.default'))->delete($relativePath);
        }
    }
}
