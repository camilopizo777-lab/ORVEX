<?php

namespace App\Http\Controllers\Api;

use App\Support\MediaUrl;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\ProductPriceHistory;
use App\Models\ProductStockMovement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/**
 * Controlador de Productos del Catálogo Oficial ORVEX.
 *
 * Gestiona la adición de nuevos productos al catálogo matriz, registro
 * de stock inicial, trazabilidad de historial de precios multidivisa,
 * y actualización de imágenes oficiales con eliminación segura del recurso previo.
 */
class ProductController extends Controller
{
    /**
     * Registra un nuevo producto en el catálogo oficial de ORVEX.
     * Genera automáticamente el movimiento de inventario inicial y el historial de precios por país.
     *
     * @param  Request  $request  [name, reference, product_category_id, description, base_price_cop, country_prices, stock, image/image_url, technical_specs, features]
     * @return JsonResponse 201 con los datos del producto creado.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'reference' => ['required', 'string', 'max:80', 'unique:products,reference'],
            'product_category_id' => ['required', 'integer', Rule::exists('product_categories', 'id')],
            'description' => ['required', 'string', 'max:2000'],
            'base_price_cop' => ['required', 'integer', 'min:1'],
            'country_prices' => ['nullable', 'array'],
            'country_prices.Venezuela' => ['nullable', 'integer', 'min:1'],
            'country_prices.Ecuador' => ['nullable', 'integer', 'min:1'],
            'country_prices.Panamá' => ['nullable', 'integer', 'min:1'],
            'stock' => ['required', 'integer', 'min:0'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120', 'dimensions:max_width=4000,max_height=4000'],
            'image_url' => ['nullable', 'url:http,https', 'max:2048'],
            'technical_specs' => ['nullable', 'array', 'max:30'],
            'technical_specs.*.name' => ['required', 'string', 'max:100'],
            'technical_specs.*.value' => ['required', 'string', 'max:500'],
            'features' => ['nullable', 'array', 'max:30'],
            'features.*' => ['required', 'string', 'max:255'],
        ]);

        $imagePath = $request->file('image')?->store('products/catalog/uploads', config('filesystems.default'));
        if ($request->hasFile('image') && ! is_string($imagePath)) {
            return response()->json(['message' => 'No se pudo guardar la imagen del producto. Intenta nuevamente.'], 500);
        }
        unset($validated['image']);

        $product = DB::transaction(function () use ($request, $validated, $imagePath): Product {
            $product = Product::create([
                ...$validated,
                'country_prices' => [
                    'Colombia' => $validated['base_price_cop'],
                    'Venezuela' => $validated['country_prices']['Venezuela'] ?? null,
                    'Ecuador' => $validated['country_prices']['Ecuador'] ?? null,
                    'Panamá' => $validated['country_prices']['Panamá'] ?? null,
                ],
                'image_url' => isset($imagePath)
                    ? MediaUrl::for($imagePath)
                    : ($validated['image_url'] ?? '/media/imagenes/demo-product.svg'),
                'is_demo' => false,
                'is_published' => true,
            ]);

            if ($product->stock > 0) {
                ProductStockMovement::create([
                    'product_id' => $product->id,
                    'user_id' => $request->user()->id,
                    'type' => 'initial',
                    'quantity_change' => $product->stock,
                    'stock_before' => 0,
                    'stock_after' => $product->stock,
                    'reason' => 'Stock inicial al crear el producto.',
                ]);
            }

            foreach ([
                'Colombia' => ['currency' => 'COP', 'price' => $product->base_price_cop],
                'Venezuela' => ['currency' => 'VES', 'price' => $product->country_prices['Venezuela'] ?? null],
                'Ecuador' => ['currency' => 'USD', 'price' => $product->country_prices['Ecuador'] ?? null],
                'Panamá' => ['currency' => 'USD', 'price' => $product->country_prices['Panamá'] ?? null],
            ] as $country => $priceData) {
                if ($priceData['price'] === null) {
                    continue;
                }

                ProductPriceHistory::create([
                    'product_id' => $product->id,
                    'user_id' => $request->user()->id,
                    'country' => $country,
                    'currency' => $priceData['currency'],
                    'old_price' => null,
                    'new_price' => $priceData['price'],
                ]);
            }

            return $product->load('category:id,name,slug,icon');
        });

        return response()->json([
            'message' => 'Producto guardado en el catálogo.',
            'product' => [
                'id' => $product->id,
                'name' => $product->name,
                'reference' => $product->reference,
                'category' => $product->category->name,
                'brand' => $product->brand,
                'style' => $product->style,
                'lot_size' => $product->lot_size,
                'description' => $product->description,
                'base_price_cop' => $product->base_price_cop,
                'country_prices' => $product->country_prices,
                'image_url' => $product->image_url,
                'technical_specs' => $product->technical_specs ?? [],
                'features' => $product->features ?? [],
                'stock' => $product->stock,
                'is_demo' => $product->is_demo,
            ],
        ], 201);
    }

    /**
     * Actualiza la imagen oficial de un producto en el almacenamiento público.
     * Limpia de forma segura el archivo anterior si pertenecía al directorio de subidas.
     *
     * @param  Request  $request  [image: archivo de imagen]
     * @param  Product  $product  Modelo inyectado por Route Model Binding
     * @return JsonResponse Con la nueva URL pública de la imagen
     */
    public function updateImage(Request $request, Product $product): JsonResponse
    {
        $validated = $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120', 'dimensions:max_width=4000,max_height=4000'],
        ]);
        $imagePath = $validated['image']->store('products/catalog/uploads', config('filesystems.default'));

        if (! is_string($imagePath)) {
            return response()->json(['message' => 'No se pudo guardar la imagen del producto. Intenta nuevamente.'], 500);
        }

        $previousImageUrl = $product->image_url;
        $product->update(['image_url' => MediaUrl::for($imagePath)]);

        if ($previousImageUrl && str_starts_with($previousImageUrl, MediaUrl::for('products/catalog/uploads/'))) {
            $previousPath = ltrim((string) parse_url($previousImageUrl, PHP_URL_PATH), '/');
            $previousPath = preg_replace('#^storage/#', '', $previousPath);
            if ($previousPath && ! Storage::disk(config('filesystems.default'))->delete($previousPath)) {
                Log::warning('No se pudo limpiar la imagen anterior del producto.', ['product_id' => $product->id]);
            }
        }

        return response()->json([
            'message' => 'Imagen oficial del catálogo actualizada.',
            'image_url' => $product->image_url,
        ]);
    }
}
