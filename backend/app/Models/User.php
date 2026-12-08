<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Support\MediaUrl;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\HasApiTokens;

/**
 * Modelo User (Autenticación y Roles RBAC en ORVEX).
 *
 * @property int $id Identificador único
 * @property string $name Nombre completo de la persona o razón social
 * @property string $email Correo electrónico de inicio de sesión
 * @property string $password Hash Bcrypt de la contraseña
 * @property string $role Rol asignado ('admin', 'b2b_customer', 'commissioner')
 * @property string $approval_status Estado de aprobación ('approved', 'pending', 'rejected')
 * @property string|null $country País asignado ('Colombia', 'Venezuela', 'Ecuador', 'Panamá')
 * @property string|null $phone Teléfono de contacto
 * @property int|null $store_id ID de la tienda asociada (si aplica)
 * @property bool $must_change_password Indicador si debe actualizar su clave inicial
 * @property Carbon|null $email_verified_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Store|null $store
 * @property-read CommissionerStoreAssignment|null $commissionerAssignment
 */
#[Fillable(['name', 'email', 'password', 'role', 'approval_status', 'credit_limit', 'current_debt', 'country', 'phone', 'photo_path', 'address', 'city', 'region', 'postal_code', 'store_id', 'referred_store_id', 'must_change_password', 'is_demo', 'ref_code', 'document_id'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /** URL pública de la foto de perfil. */
    public function getPhotoUrlAttribute(): ?string
    {
        return $this->photo_path ? MediaUrl::for($this->photo_path) : null;
    }

    /**
     * @return array<string, mixed>
     */
    public function profilePayload(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'country' => $this->country,
            'credit_limit' => $this->credit_limit,
            'current_debt' => $this->current_debt,
            'available_credit' => $this->availableCredit(),
            'photo_path' => $this->photo_path,
            'photo_url' => $this->photo_url,
            'address' => $this->address,
            'city' => $this->city,
            'region' => $this->region,
            'postal_code' => $this->postal_code,
        ];
    }

    /** Movimientos de cartera B2B. */
    public function creditMovements(): HasMany
    {
        return $this->hasMany(CreditMovement::class);
    }

    /** Cupo disponible para nuevos pedidos a crédito. */
    public function availableCredit(): int
    {
        return max(0, (int) $this->credit_limit - (int) $this->current_debt);
    }

    /** ¿El cupo cubre el total del pedido? */
    public function hasCreditFor(int $total): bool
    {
        return $this->credit_limit > 0 && $this->availableCredit() >= $total;
    }

    /** Tarjetas guardadas por el cliente ordinario. */
    public function savedPaymentMethods(): HasMany
    {
        return $this->hasMany(SavedPaymentMethod::class);
    }

    /**
     * Relación: Tienda B2B perteneciente al usuario.
     */
    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    /** Aliado B2B que refirió al cliente detal (sticky partner lock). */
    public function referredStore(): BelongsTo
    {
        return $this->belongsTo(Store::class, 'referred_store_id');
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'email_otp_expires_at' => 'datetime',
            'email_otp_sent_at' => 'datetime',
            'password' => 'hashed',
            'must_change_password' => 'boolean',
        ];
    }

    /**
     * Relación: Asignación de comisionista vinculada al usuario.
     */
    public function commissionerAssignment(): HasOne
    {
        return $this->hasOne(CommissionerStoreAssignment::class, 'commissioner_user_id');
    }
}
