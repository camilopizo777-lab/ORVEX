<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * Modelo Order (Pedido Mayorista B2B).
 *
 * @property int $id Identificador único
 * @property string $number Número de pedido legible (ej. ORV-261117-ABC123)
 * @property int $user_id ID del cliente B2B propietario
 * @property string $status Estado del pedido (pending, confirmed, cancelled, etc.)
 * @property string $country País destino (Colombia, Venezuela, Ecuador, Panamá)
 * @property string $currency Moneda de la transacción (COP, VES, USD)
 * @property int $total Monto total de la orden
 * @property string|null $payment_method_label Etiqueta descriptiva del método de pago
 * @property string|null $payment_status Estado del pago en pasarela o confirmación bancaria
 * @property string|null $wompi_reference Referencia asignada para Wompi Sandbox
 * @property string|null $wompi_transaction_id ID de la transacción retornado por Wompi
 * @property int|null $reviewed_by ID del administrador que auditó el pedido
 * @property Carbon|null $reviewed_at Fecha y hora de revisión
 * @property Carbon|null $confirmed_at Fecha y hora de confirmación oficial
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read User $customer
 * @property-read User|null $reviewer
 * @property-read Collection<int, OrderItem> $items
 * @property-read Receipt|null $receipt
 */
class Order extends Model
{
    protected $fillable = [
        'number',
        'user_id',
        'commissioner_user_id',
        'ref_code',
        'commission_cents',
        'status',
        'revision_status',
        'shipping_status',
        'country',
        'destination_city',
        'destination_address',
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
        'shipping_notes',
        'estimated_arrival',
        'currency',
        'channel',
        'total',
        'payment_method_label',
        'payment_status',
        'wompi_reference',
        'wompi_transaction_id',
        'payment_method_type',
        'paid_at',
        'payment_confirmation_sent_at',
        'commissioner_sale_email_sent_at',
        'reviewed_by',
        'reviewed_at',
        'confirmed_at',
    ];

    /**
     * Casts de tipos para fechas y atributos del modelo.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'reviewed_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'paid_at' => 'datetime',
            'payment_confirmation_sent_at' => 'datetime',
            'commissioner_sale_email_sent_at' => 'datetime',
            'shipped_at' => 'datetime',
            'delivered_at' => 'datetime',
            'estimated_arrival' => 'datetime',
        ];
    }

    /**
     * Relación: Cliente B2B que emitió el pedido.
     */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function commissioner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'commissioner_user_id');
    }

    /**
     * Relación: Administrador que revisó la orden.
     */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /**
     * Relación: Líneas de detalle del pedido (productos, cantidades y subtotales).
     */
    public function trackingEvents(): HasMany
    {
        return $this->hasMany(OrderTrackingEvent::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /**
     * Relación: Recibo o comprobante oficial generado al confirmar la orden.
     */
    public function receipt(): HasOne
    {
        return $this->hasOne(Receipt::class);
    }
}
