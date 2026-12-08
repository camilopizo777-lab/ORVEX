<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StoreComisionista extends Model
{
    protected $table = 'store_comisionistas';

    protected $fillable = [
        'store_id',
        'active_store_id',
        'user_id',
        'email',
        'commission_rate',
        'referral_code',
        'invite_token',
        'status',
        'invited_at',
        'accepted_at',
    ];

    protected function casts(): array
    {
        return [
            'commission_rate' => 'decimal:2',
            'invited_at' => 'datetime',
            'accepted_at' => 'datetime',
        ];
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
