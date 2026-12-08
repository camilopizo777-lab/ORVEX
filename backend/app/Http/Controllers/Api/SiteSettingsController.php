<?php

namespace App\Http\Controllers\Api;

use App\Support\MediaUrl;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class SiteSettingsController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json($this->payload(SiteSetting::current()));
    }

    public function adminShow(): JsonResponse
    {
        return response()->json($this->payload(SiteSetting::current()));
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'brand_name' => ['required', 'string', 'max:120'],
            'brand_suffix' => ['nullable', 'string', 'max:60'],
            'tagline' => ['nullable', 'string', 'max:180'],
            'description' => ['nullable', 'string', 'max:4000'],
            'primary_color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'accent_color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'product_label' => ['required', 'string', 'max:80'],
            'category_label' => ['required', 'string', 'max:80'],
            'hero_title' => ['required', 'string', 'max:180'],
            'hero_subtitle' => ['nullable', 'string', 'max:2000'],
        ]);

        $settings = SiteSetting::current();
        $settings->update($validated);

        return response()->json([
            'message' => 'Personalización actualizada.',
            'settings' => $this->payload($settings),
        ]);
    }

    public function uploadLogo(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'logo' => ['required', 'mimes:jpg,jpeg,png,webp,svg', 'max:5120'],
        ]);

        $settings = SiteSetting::current();
        $file = $request->file('logo');
        $extension = $file->getClientOriginalExtension();
        $path = $file->storeAs('settings', 'logo-'.Str::random(12).'.'.$extension, config('filesystems.default'));

        if ($settings->logo_path && str_starts_with($settings->logo_path, 'settings/')) {
            Storage::disk(config('filesystems.default'))->delete($settings->logo_path);
        }

        $settings->update(['logo_path' => $path]);

        return response()->json([
            'message' => 'Logo actualizado.',
            'settings' => $this->payload($settings),
        ]);
    }

    private function payload(SiteSetting $settings): array
    {
        return [
            'id' => $settings->id,
            'brand_name' => $settings->brand_name,
            'brand_suffix' => $settings->brand_suffix,
            'tagline' => $settings->tagline,
            'description' => $settings->description,
            'logo_path' => $settings->logo_path,
            'logo_url' => $settings->logo_url,
            'primary_color' => $settings->primary_color,
            'accent_color' => $settings->accent_color,
            'product_label' => $settings->product_label,
            'category_label' => $settings->category_label,
            'hero_title' => $settings->hero_title,
            'hero_subtitle' => $settings->hero_subtitle,
        ];
    }
}
