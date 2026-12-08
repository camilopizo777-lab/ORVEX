<?php

namespace Database\Seeders;

use App\Models\Campaign;
use App\Models\ProductCategory;
use Illuminate\Database\Seeder;

class CampaignSeeder extends Seeder
{
    public function run(): void
    {
        $items = [
            ['internal_name' => 'snapbacks-mayoristas', 'title' => 'SNAPBACKS PREMIUM', 'subtitle' => 'Abastece tu negocio con gorras originales', 'description' => 'Colecciones snapback para boutiques, tiendas urbanas y distribuidores.', 'button_text' => 'EXPLORAR SNAPBACKS', 'category' => 'Snapbacks'],
            ['internal_name' => 'trucker-hats', 'title' => 'TRUCKER HATS', 'subtitle' => 'Malla, visera y estilo comercial', 'description' => 'Lotes de trucker hats para renovar tu exhibición mayorista.', 'button_text' => 'EXPLORAR TRUCKERS', 'category' => 'Trucker Hats (Malla)'],
            ['internal_name' => 'gorras-deportivas', 'title' => 'GORRAS DEPORTIVAS', 'subtitle' => 'Béisbol, golf y running', 'description' => 'Modelos deportivos para distribuidores especializados.', 'button_text' => 'VER DEPORTIVAS', 'category' => 'Deportivas (Béisbol, Golf, Running)'],
            ['internal_name' => 'streetwear', 'title' => 'URBANAS Y STREETWEAR', 'subtitle' => 'La cultura urbana se mueve por volumen', 'description' => 'Gorras urbanas para tiendas de moda y streetwear.', 'button_text' => 'EXPLORAR STREETWEAR', 'category' => 'Urbanas / Streetwear'],
            ['internal_name' => 'gorras-disenador', 'title' => 'PREMIUM Y DISEÑADOR', 'subtitle' => 'Selección exclusiva para tu negocio', 'description' => 'Marcas premium y acabados de diseñador para clientes exigentes.', 'button_text' => 'VER COLECCIÓN PREMIUM', 'category' => 'Premium / Diseñador'],
        ];
        foreach ($items as $position => $item) {
            $category = ProductCategory::where('name', $item['category'])->first();
            if (! $category) continue;
            Campaign::updateOrCreate(['internal_name' => $item['internal_name']], [
                'title' => $item['title'], 'subtitle' => $item['subtitle'], 'description' => $item['description'],
                'button_text' => $item['button_text'], 'destination_type' => 'category', 'product_category_id' => $category->id,
                'image_url' => null, 'image_alt' => $item['title'], 'status' => 'published', 'position' => $position,
            ]);
        }
    }
}
