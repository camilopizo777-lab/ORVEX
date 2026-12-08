<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ShippingRate extends Model
{
    protected $fillable = [
        'country', 'city', 'shipping_cost', 'free_from', 'tax_rate', 'enabled',
    ];

    protected $casts = [
        'shipping_cost' => 'integer',
        'free_from' => 'integer',
        'tax_rate' => 'float',
        'enabled' => 'boolean',
    ];
}
