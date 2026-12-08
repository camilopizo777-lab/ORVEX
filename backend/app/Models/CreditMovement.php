<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Movimiento de cartera B2B: consumo por pedido, abono o reversión. */
class CreditMovement extends Model
{
    public const TIPO_SALE = 'sale';

    public const TIPO_PAYMENT = 'payment';

    public const TIPO_REVERSAL = 'reversal';

    protected $fillable = [
        'user_id',
        'type',
        'amount',
        'order_id',
        'created_by',
        'note',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return array<string, mixed> */
    public function payload(): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type,
            'amount' => $this->amount,
            'note' => $this->note,
            'order_id' => $this->order_id,
            'created_at' => $this->created_at,
        ];
    }
}
