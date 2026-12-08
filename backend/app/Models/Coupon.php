<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    protected $fillable = [
        'code', 'type', 'value', 'minimum_total', 'uses_limit',
        'uses_count', 'expires_at', 'enabled',
    ];

    protected $casts = [
        'value' => 'integer',
        'minimum_total' => 'integer',
        'uses_limit' => 'integer',
        'uses_count' => 'integer',
        'expires_at' => 'datetime',
        'enabled' => 'boolean',
    ];

    public function isValid(): bool
    {
        return $this->enabled
            && (! $this->expires_at || $this->expires_at->isFuture())
            && ($this->uses_limit === null || $this->uses_count < $this->uses_limit);
    }
}
