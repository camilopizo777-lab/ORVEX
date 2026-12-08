<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * Modelo Store (Tienda B2B / Multitienda).
 *
 * @property int $id Identificador único
 * @property int $owner_user_id ID del cliente B2B propietario de la tienda
 * @property string $name Nombre comercial de la tienda
 * @property string $slug Slug único de acceso web (ej: /tienda-alpha)
 * @property string $status Estado de la tienda (active, suspended, etc.)
 * @property \Illuminate\Support\Carbon|null $created_at
 * @property \Illuminate\Support\Carbon|null $updated_at
 * @property-read User $owner
 * @property-read \Illuminate\Database\Eloquent\Collection<int, User> $users
 * @property-read \Illuminate\Database\Eloquent\Collection<int, StoreInventory> $inventory
 * @property-read \Illuminate\Database\Eloquent\Collection<int, StoreOrder> $customerOrders
 * @property-read \Illuminate\Database\Eloquent\Collection<int, StorePaymentMethod> $paymentMethods
 * @property-read CommissionerStoreAssignment|null $commissionerAssignment
 */
class Store extends Model
{
    protected $fillable = [
        'owner_user_id',
        'name',
        'slug',
        'status',
        'business_stage',
        'tax_id',
        'whatsapp',
        'city',
        'country',
        'sales_channels',
        'monthly_volume',
        'social_url',
        'business_description',
        'approval_status',
        'rejection_reason',
    ];

    protected function casts(): array
    {
        return ['sales_channels' => 'array'];
    }

    /**
     * Relación: Propietario (Cliente B2B) titular de la tienda.
     */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_user_id');
    }

    /**
     * Relación: Usuarios asociados a la tienda.
     */
    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    /**
     * Relación: Inventario local asignado a esta tienda.
     */
    public function inventory(): HasMany
    {
        return $this->hasMany(StoreInventory::class);
    }

    /**
     * Relación: Pedidos realizados por clientes finales en esta tienda.
     */
    public function customerOrders(): HasMany
    {
        return $this->hasMany(StoreOrder::class);
    }

    /**
     * Relación: Métodos de pago configurados específicamente para esta tienda.
     */
    public function paymentMethods(): HasMany
    {
        return $this->hasMany(StorePaymentMethod::class);
    }

    /**
     * Relación: Asignación de comisionista a la tienda.
     */
    public function commissionerAssignment(): HasOne
    {
        return $this->hasOne(CommissionerStoreAssignment::class);
    }

    public function commissioners(): HasMany
    {
        return $this->hasMany(StoreComisionista::class);
    }
}
