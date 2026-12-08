<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SavedListItem extends Model
{
    protected $fillable = ['saved_list_id', 'product_id', 'quantity'];

    public function list(): BelongsTo
    {
        return $this->belongsTo(SavedList::class, 'saved_list_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
