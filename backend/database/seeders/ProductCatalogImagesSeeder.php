<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class ProductCatalogImagesSeeder extends Seeder
{
    public function run(): void
    {
        $disk = Storage::disk('public');

        foreach (Product::query()->where('reference', 'like', 'DEMO-%')->get() as $product) {
            $imagePath = "products/catalog/{$product->reference}.png";

            if (! $disk->exists($imagePath)) {
                throw new RuntimeException("No se encontró la imagen de catálogo para {$product->reference}.");
            }

            if ($product->image_url === null
                || $product->image_url === '/media/imagenes/demo-product.svg'
                || str_starts_with($product->image_url, '/media/imagenes/categories/')) {
                $product->update(['image_url' => "/storage/{$imagePath}"]);
            }
        }
    }
}
