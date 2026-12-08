<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Respuesta cacheada de una operación idempotente.
 *
 * @property int $id
 * @property string $key
 * @property string $endpoint
 * @property int|null $user_id
 * @property array<string, mixed> $response_body
 * @property int $response_status
 */
class IdempotencyKey extends Model
{
    protected $fillable = [
        'key',
        'endpoint',
        'scope',
        'user_id',
        'response_body',
        'response_status',
    ];

    protected function casts(): array
    {
        return ['response_body' => 'array', 'expires_at' => 'datetime'];
    }
}
