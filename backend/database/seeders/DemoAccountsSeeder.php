<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class DemoAccountsSeeder extends Seeder
{
    public function run(): void
    {
        User::query()
            ->where('email', 'adminorvex41@gmail.com')
            ->update([
                'two_factor_forced' => true,
                'is_demo' => false,
            ]);
    }
}
