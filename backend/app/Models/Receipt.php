<?php

namespace App\Models;

use App\Support\MediaUrl;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Receipt extends Model
{
    protected $fillable = [
        'order_id',
        'number',
        'snapshot',
        'issued_at',
        'invoice_path',
    ];

    protected function casts(): array
    {
        return [
            'snapshot' => 'array',
            'issued_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** URL del PDF de la factura en Object Storage. */
    public function getInvoiceUrlAttribute(): ?string
    {
        return $this->invoice_path ? MediaUrl::for($this->invoice_path) : null;
    }
}
