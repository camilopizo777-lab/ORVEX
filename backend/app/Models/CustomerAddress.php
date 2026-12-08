<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CustomerAddress extends Model
{
    protected $fillable = [
        'user_id', 'label', 'recipient', 'phone',
        'department', 'city', 'dane_code', 'address', 'is_default',
    ];

    protected function casts(): array
    {
        return ['is_default' => 'boolean'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return array<string, mixed> */
    public function payload(): array
    {
        return [
            'id' => $this->id,
            'label' => $this->label,
            'recipient' => $this->recipient,
            'phone' => $this->phone,
            'department' => $this->department,
            'city' => $this->city,
            'dane_code' => $this->dane_code,
            'address' => $this->address,
            'is_default' => $this->is_default,
        ];
    }
}
