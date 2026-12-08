<?php

namespace App\Models;

use App\Support\MediaUrl;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Identidad visual de una tienda B2B. Una fila por tienda.
 *
 * @property int $id
 * @property int $store_id
 * @property string|null $brand_name
 * @property string|null $brand_suffix
 * @property string|null $tagline
 * @property string|null $logo_path
 * @property string $primary_color
 * @property string $accent_color
 * @property string|null $hero_title
 * @property string|null $hero_subtitle
 * @property float|null $latitude
 * @property float|null $longitude
 * @property int $coverage_radius_km
 */
class StoreSetting extends Model
{
    protected $fillable = [
        'store_id',
        'brand_name',
        'brand_suffix',
        'tagline',
        'logo_path',
        'primary_color',
        'accent_color',
        'hero_title',
        'hero_subtitle',
        'latitude',
        'longitude',
        'coverage_radius_km',
    ];

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    /** URL pública del logo, resolviendo el disco configurado (local u object storage). */
    public function getLogoUrlAttribute(): ?string
    {
        return $this->logo_path ? MediaUrl::for($this->logo_path) : null;
    }

    /** Obtiene (o crea) la configuración de identidad de una tienda. */
    public static function currentFor(Store $store): self
    {
        return static::firstOrCreate(['store_id' => $store->id]);
    }

    /**
     * @return array<string, mixed>
     */
    public function payload(): array
    {
        return [
            'id' => $this->id,
            'store_id' => $this->store_id,
            'brand_name' => $this->brand_name,
            'brand_suffix' => $this->brand_suffix,
            'tagline' => $this->tagline,
            'logo_path' => $this->logo_path,
            'logo_url' => $this->logo_url,
            'primary_color' => $this->primary_color,
            'accent_color' => $this->accent_color,
            'hero_title' => $this->hero_title,
            'hero_subtitle' => $this->hero_subtitle,
            'latitude' => $this->latitude === null ? null : (float) $this->latitude,
            'longitude' => $this->longitude === null ? null : (float) $this->longitude,
            'coverage_radius_km' => (int) $this->coverage_radius_km,
        ];
    }
}
