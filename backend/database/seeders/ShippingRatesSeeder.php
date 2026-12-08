<?php

namespace Database\Seeders;

use App\Models\ShippingRate;
use Illuminate\Database\Seeder;

class ShippingRatesSeeder extends Seeder
{
    public function run(): void
    {
        $rates = [
            ['Colombia', 'Bogotá', 12000, 300000, 19],
            ['Colombia', 'Medellín', 15000, 350000, 19],
            ['Colombia', 'Cali', 15000, 350000, 19],
            ['Colombia', 'Barranquilla', 18000, 400000, 19],
            ['Colombia', null, 20000, 500000, 19],
            ['Venezuela', null, 35000, 800000, 16],
            ['Ecuador', null, 25000, 600000, 15],
            ['Panamá', null, 30000, 700000, 7],
        ];

        foreach ($rates as [$country, $city, $cost, $freeFrom, $tax]) {
            ShippingRate::firstOrCreate(
                ['country' => $country, 'city' => $city],
                ['shipping_cost' => $cost, 'free_from' => $freeFrom, 'tax_rate' => $tax, 'enabled' => true],
            );
        }

        $this->command?->info('Tarifas de envío e impuestos cargadas.');
    }
}
