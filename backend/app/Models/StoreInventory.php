<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StoreInventory extends Model
{
    protected $table = 'store_inventory';

    protected $fillable = [
        'store_id',
        'product_id',
        'store_category_id',
        'stock',
        'image_path',
        'retail_prices',
    ];

    protected function casts(): array
    {
        return [
            'stock' => 'integer',
            'retail_prices' => 'array',
        ];
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function storeCategory(): BelongsTo
    {
        return $this->belongsTo(StoreCategory::class);
    }

    public function movements(): HasMany
    {
        return $this->hasMany(StoreInventoryMovement::class);
    }
}
