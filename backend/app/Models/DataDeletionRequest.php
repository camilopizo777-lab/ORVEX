<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DataDeletionRequest extends Model
{
    protected $fillable = [
        'reference',
        'full_name',
        'email',
        'request_type',
        'details',
        'identity_confirmed',
        'status',
        'ip_address',
        'user_agent',
    ];

    protected function casts(): array
    {
        return ['identity_confirmed' => 'boolean'];
    }
}
