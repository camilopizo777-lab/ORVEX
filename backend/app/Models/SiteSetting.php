<?php

namespace App\Models;

use App\Support\MediaUrl;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class SiteSetting extends Model
{
    protected $fillable = [
        'brand_name',
        'brand_suffix',
        'tagline',
        'description',
        'logo_path',
        'primary_color',
        'accent_color',
        'product_label',
        'category_label',
        'hero_title',
        'hero_subtitle',
    ];

    public function getLogoUrlAttribute(): ?string
    {
        return $this->logo_path ? MediaUrl::for($this->logo_path) : null;
    }

    public static function current(): self
    {
        return static::firstOrCreate(['id' => 1]);
    }
}
