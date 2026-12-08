<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use App\Models\SiteSetting;

/**
 * Seeder Principal de ORVEX B2B.
 *
 * Orquesta la inicialización transaccional de la base de datos:
 * 1. DemoAccountsSeeder: Seguridad de 2FA del administrador principal
 * 2. GorrasCatalogSeeder: Catálogo oficial de 75 referencias de gorras en 5 categorías
 * 3. CampaignSeeder: Campañas promocionales activas para el carrusel principal
 */
class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Ejecutar los seeders en el orden de dependencia correcto.
     */
    public function run(): void
    {
        $this->call([
            DemoAccountsSeeder::class,
            GorrasCatalogSeeder::class,
            CampaignSeeder::class,
        ]);

        SiteSetting::firstOrCreate(['id' => 1], [
            'brand_name' => 'ORVEX',
            'brand_suffix' => 'B2B',
            'tagline' => 'Marketplace mayorista multi-tienda',
            'primary_color' => '#fbbf24',
            'accent_color' => '#16202E',
            'product_label' => 'Productos',
            'category_label' => 'Categorías',
            'hero_title' => 'Ofertas locas de este mes',
            'hero_subtitle' => 'Hasta 50% de descuento en referencias seleccionadas para tu tienda.',
        ]);
    }
}
