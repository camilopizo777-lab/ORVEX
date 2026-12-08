<?php

namespace App\Models;

use Database\Factories\StoreCategoryFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Categoría propia de un revendedor B2B, aislada del catálogo global ORVEX.
 *
 * @property int $id
 * @property int $store_id
 * @property string $name
 * @property string $slug
 * @property string|null $icon
 * @property int $position
 */
class StoreCategory extends Model
{
    /** @use HasFactory<StoreCategoryFactory> */
    use HasFactory;

    protected $fillable = [
        'store_id',
        'name',
        'slug',
        'icon',
        'position',
    ];

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    /** @return HasMany<StoreInventory, $this> */
    public function inventory(): HasMany
    {
        return $this->hasMany(StoreInventory::class);
    }

    /**
     * @return array{id: int, name: string, slug: string, icon: string|null, position: int}
     */
    public function payload(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'icon' => $this->icon,
            'position' => $this->position,
        ];
    }
}
