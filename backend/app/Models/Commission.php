<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class Commission extends Model
{
    protected $fillable = [
        'commissioner_user_id', 'order_type', 'order_id',
        'sale_cents', 'commission_cents', 'rate_percent', 'status',
    ];

    public function commissioner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'commissioner_user_id');
    }

    public function order(): MorphTo
    {
        return $this->morphTo();
    }
}
