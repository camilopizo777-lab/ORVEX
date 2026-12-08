<?php

namespace App\Models;

use App\Support\MediaUrl;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StoreOrder extends Model
{
    protected $fillable = [
        'store_id',
        'user_id',
        'commissioner_user_id',
        'ref_code',
        'number',
        'tracking_token',
        'reserved_until',
        'invoice_path',
        'status',
        'payment_status',
        'country',
        'currency',
        'channel',
        'wompi_reference',
        'wompi_transaction_id',
        'payment_method_type',
        'paid_at',
        'payment_confirmation_sent_at',
        'commissioner_sale_email_sent_at',
        'commission_cents',
        'payment_method',
        'payment_method_label',
        'payment_instructions',
        'customer_name',
        'customer_email',
        'customer_phone',
        'shipping_address',
        'destination_city',
        'destination_dane_code',
        'shipping_carrier_code',
        'shipping_carrier',
        'shipping_cost_cents',
        'n99_quote_id',
        'n99_shipment_id',
        'tracking_number',
        'shipping_label_url',
        'shipping_provider_status',
        'shipping_recipient',
        'shipping_phone',
        'shipping_department',
        'shipping_city',
        'shipping_address_text',
        'shipping_notes',
        'estimated_arrival',
        'subtotal',
        'total',
        'reviewed_by',
        'reviewed_at',
        'confirmed_at',
    ];

    protected function casts(): array
    {
        return [
            'shipping_address' => 'array',
            'estimated_arrival' => 'datetime',
            'reserved_until' => 'datetime',
            'reviewed_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'paid_at' => 'datetime',
            'payment_confirmation_sent_at' => 'datetime',
            'commissioner_sale_email_sent_at' => 'datetime',
        ];
    }

    public function getInvoiceUrlAttribute(): ?string
    {
        return $this->invoice_path ? MediaUrl::for($this->invoice_path) : null;
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function commissioner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'commissioner_user_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(StoreOrderItem::class);
    }
}
