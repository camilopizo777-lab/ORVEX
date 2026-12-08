<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StoreSetting;
use App\Support\OwnsStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Identidad visual aislada de la tienda B2B del usuario autenticado. */
class StoreBrandingController extends Controller
{
    use OwnsStore;

    public function show(Request $request): JsonResponse
    {
        $store = $this->ownedStore($request);

        return response()->json(StoreSetting::currentFor($store)->payload());
    }

    public function publicShow(string $slug): JsonResponse
    {
        $setting = StoreSetting::query()
            ->whereHas('store', fn ($query) => $query->where('slug', $slug)->where('status', 'active'))
            ->first();

        abort_unless($setting, 404, 'Tienda no encontrada.');

        return response()->json($setting->payload());
    }

    public function update(Request $request): JsonResponse
    {
        $store = $this->ownedStore($request);
        $data = $request->validate([
            'brand_name' => ['nullable', 'string', 'max:120'],
            'brand_suffix' => ['nullable', 'string', 'max:60'],
            'tagline' => ['nullable', 'string', 'max:180'],
            'primary_color' => ['required', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'accent_color' => ['required', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'hero_title' => ['nullable', 'string', 'max:180'],
            'hero_subtitle' => ['nullable', 'string', 'max:2000'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'coverage_radius_km' => ['sometimes', 'integer', 'min:1', 'max:1000'],
        ]);

        if (array_key_exists('latitude', $data) !== array_key_exists('longitude', $data)) {
            throw ValidationException::withMessages([
                'latitude' => 'Latitud y longitud deben configurarse juntas.',
            ]);
        }

        if (($data['latitude'] ?? null) === null) {
            $data['latitude'] = null;
            $data['longitude'] = null;
        }

        $setting = StoreSetting::currentFor($store);
        $setting->update($data);

        return response()->json([
            'message' => 'Identidad de tu tienda actualizada.',
            'settings' => $setting->payload(),
        ]);
    }

    public function uploadLogo(Request $request): JsonResponse
    {
        $store = $this->ownedStore($request);
        $validated = $request->validate([
            'logo' => ['required', 'mimes:jpg,jpeg,png,webp,svg', 'max:5120'],
        ]);

        $setting = StoreSetting::currentFor($store);
        $file = $request->file('logo');
        $extension = $file->getClientOriginalExtension();
        $path = $file->storeAs(
            'settings/stores/'.$store->id,
            'logo-'.Str::random(12).'.'.$extension,
            config('filesystems.default')
        );

        if ($setting->logo_path) {
            Storage::disk(config('filesystems.default'))->delete($setting->logo_path);
        }

        $setting->update(['logo_path' => $path]);

        return response()->json([
            'message' => 'Logo de tu tienda actualizado.',
            'settings' => $setting->payload(),
        ]);
    }

    public function removeLogo(Request $request): JsonResponse
    {
        $store = $this->ownedStore($request);
        $setting = StoreSetting::currentFor($store);

        if ($setting->logo_path) {
            Storage::disk(config('filesystems.default'))->delete($setting->logo_path);
        }

        $setting->update(['logo_path' => null]);

        return response()->json([
            'message' => 'Logo eliminado.',
            'settings' => $setting->payload(),
        ]);
    }
}
