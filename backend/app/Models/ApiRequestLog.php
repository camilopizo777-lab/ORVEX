<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ApiRequestLog extends Model
{
    protected $fillable = [
        'request_id', 'user_id', 'method', 'route', 'status', 'duration_ms', 'ip',
    ];
}
