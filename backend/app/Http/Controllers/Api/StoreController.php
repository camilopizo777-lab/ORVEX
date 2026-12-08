<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\CommissionerStoreAssignment;
use App\Models\StoreCategory;
use App\Models\StoreInventory;
use App\Models\StorePaymentMethod;
use App\Support\MediaUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class StoreController extends Controller
{
    public function index(): JsonResponse
    {
        // Respuesta ya serializada: con 25 lectores concurrentes no se repite
        // Eloquent ni json_encode; solo se lee el string desde caché.
        // Invalidado explícitamente por los model events en AppServiceProvider.
        $json = Cache::remember('catalogo:respuesta:publica', 60, function (): string {
            $payload = [
                'payment_methods' => StorePaymentMethod::query()
                    ->whereNull('store_id')
                    ->where('enabled', true)
                    ->get()
                    ->map(fn (StorePaymentMethod $method): array => [
                        'id' => $method->id,
                        'country' => $method->country,
                        'method' => $method->method,
                        'label' => $method->label,
                        'instructions' => $method->instructions,
                        'enabled' => $method->enabled,
                    ])->all(),
                'categories' => $this->categories(),
                'products' => Product::query()
                    ->with('category:id,name,slug,icon')
                    ->where('is_published', true)
                    ->orderBy('id')
                    ->get()
                    ->map(fn (Product $product): array => $this->productPayload($product))
                    ->all(),
            ];

            return json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
        });

        $payload = json_decode($json, true) ?: [];
        $payload['commissioner'] = $this->commissionerPayload();

        return response()->json($payload);
    }

    public function show(string $slug): JsonResponse
    {
        $store = Store::query()
            ->where('slug', $slug)
            ->where('status', 'active')
            ->firstOrFail();
        $inventario = StoreInventory::query()
            ->with(['product.category:id,name,slug,icon', 'storeCategory:id,name'])
            ->where('store_id', $store->id)
            ->where('stock', '>', 0)
            ->get()
            ->filter(fn (StoreInventory $inventory): bool => $inventory->product->is_published && ! $inventory->product->is_demo);

        $categoriasConStock = $inventario->pluck('product.product_category_id')->filter()->unique()->values()->all();
        $categoriasPropias = $inventario->pluck('store_category_id')->filter()->unique()->values()->all();
        $products = $inventario
            ->map(fn (StoreInventory $inventory): array => $this->productPayload(
                $inventory->product,
                $inventory->stock,
                $inventory->image_path,
                $inventory->retail_prices,
                $inventory->store_category_id,
                $inventory->storeCategory?->name,
            ))
            ->values();

        $assignment = CommissionerStoreAssignment::query()
            ->with('commissioner:id,name,role,ref_code')
            ->where('store_id', $store->id)
            ->where('assignment_scope_key', 'store:'.$store->id)
            ->first();
        $commissioner = $assignment?->commissioner;
        $commissionerPayload = $commissioner && $commissioner->role === 'commissioner' ? [
            'id' => $commissioner->id,
            'name' => $commissioner->name,
            'code' => $commissioner->ref_code,
        ] : null;

        return response()->json([
            'commissioner' => $commissionerPayload,
            'store' => [
                'id' => $store->id,
                'name' => $store->name,
                'slug' => $store->slug,
                'status' => $store->status,
                'country' => $store->owner?->country ?: 'Colombia',
                'currency' => match ($store->owner?->country) {
                    'Venezuela' => 'VES',
                    'Ecuador', 'Panamá' => 'USD',
                    default => 'COP',
                },
            ],
            'payment_methods' => (function () use ($store): array {
                $pais = $store->owner?->country ?: 'Colombia';
                $metodos = $store->paymentMethods()
                    ->where('enabled', true)
                    ->get()
                    ->map(fn ($method): array => [
                        'id' => $method->id,
                        'country' => $method->country,
                        'method' => $method->method,
                        'label' => $method->label,
                        'instructions' => $method->instructions,
                        'enabled' => $method->enabled,
                    ])->all();

                // Wompi Bancolombia es la pasarela oficial de ORVEX: se ofrece
                // siempre en tiendas colombianas aunque no tengan método propio.
                if ($pais === 'Colombia'
                    && ! collect($metodos)->contains(fn ($metodo) => $metodo['method'] === 'wompi')) {
                    $global = StorePaymentMethod::query()
                        ->whereNull('store_id')->where('country', 'Colombia')
                        ->where('method', 'wompi')->where('enabled', true)->first();
                    if ($global) {
                        $metodos[] = [
                            'id' => $global->id,
                            'country' => $global->country,
                            'method' => 'wompi',
                            'label' => 'Wompi Colombia · Pago en Línea',
                            'instructions' => 'Nequi, PSE, Bancolombia y tarjetas. Aprobación inmediata.',
                            'enabled' => true,
                        ];
                    }
                }

                return $metodos;
            })(),
            'categories' => array_merge(
                $this->categories($categoriasConStock),
                $this->storeCategories($categoriasPropias),
            ),
            'products' => $products,
        ]);
    }

    /** Categorías públicas del catálogo (endpoint dedicado ligero). */
    public function publicCategories(): JsonResponse
    {
        $categorias = Cache::remember('public:categories:all', 120, fn (): array => $this->categories());

        return response()->json(['categories' => $categorias]);
    }

    /** Categoría nueva del catálogo maestro, solo para administradores. */
    public function createCategory(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
        ]);
        $baseSlug = Str::slug($data['name']);
        $slug = $baseSlug;
        $suffix = 2;
        while (ProductCategory::query()->where('slug', $slug)->exists()) $slug = $baseSlug.'-'.$suffix++;
        $category = ProductCategory::query()->create([
            'name' => $data['name'], 'slug' => $slug,
            'position' => (int) ProductCategory::query()->max('position') + 1,
        ]);
        Cache::forget('public:categories:all');

        return response()->json(['message' => 'Categoría creada.', 'category' => $category], 201);
    }

    /**
     * @param  array<int, int>|null  $soloCategoriasConStock
     */
    private function categories(?array $soloCategoriasConStock = null): array
    {
        $query = ProductCategory::query()->orderBy('position');

        if ($soloCategoriasConStock !== null) {
            $query->whereIn('id', $soloCategoriasConStock);
        }

        return $query->get(['id', 'name', 'slug', 'icon'])->all();
    }

    /**
     * @param  array<int, int>  $ids
     * @return array<int, array{id: int, name: string, slug: string, icon: string|null, position: int}>
     */
    private function storeCategories(array $ids): array
    {
        if ($ids === []) {
            return [];
        }

        return StoreCategory::query()
            ->whereIn('id', $ids)
            ->orderBy('position')
            ->get()
            ->map(fn (StoreCategory $category): array => $category->payload())
            ->all();
    }

    /**
     * PVP oficial protegido: en la tienda madre nunca se exponen precios
     * inferiores al base (que es el PVP de lista). Escalas por volumen y
     * precios mayoristas viven solo en rutas autenticadas B2B.
     *
     * @return array<string, int|null>
     */
    private function preciosPublicos(Product $product): array
    {
        return $product->publicPricesByCountry();
    }

    private function productPayload(
        Product $product,
        ?int $storeStock = null,
        ?string $storeImagePath = null,
        ?array $storeRetailPrices = null,
        ?int $storeCategoryId = null,
        ?string $storeCategoryName = null,
    ): array {
        return [
            'id' => $product->id,
            'name' => $product->name,
            'reference' => $product->reference,
            'category' => $storeCategoryName ?? $product->category->name,
            'global_category' => $product->category->name,
            'store_category_id' => $storeCategoryId,
            'brand' => $product->brand,
            'style' => $product->style,
            // Anti-canibalización: el catálogo matriz (B2C) no expone lotes
            // mayoristas; solo la subtienda aliada muestra sus condiciones.
            'lot_size' => $storeStock !== null ? $product->lot_size : null,
            'description' => $product->description,
            'base_price_cop' => $storeStock !== null
                ? ($storeRetailPrices['Colombia'] ?? null)
                : $product->base_price_cop,
            'country_prices' => $storeStock !== null
                ? ($storeRetailPrices ?? [])
                : $this->preciosPublicos($product),
            'image_url' => $storeImagePath
                ? MediaUrl::for($storeImagePath)
                : $product->image_url,
            'technical_specs' => $product->technical_specs ?? [],
            'features' => $product->features ?? [],
            'stock' => $storeStock ?? $product->stock,
            'is_demo' => $product->is_demo,
        ];
    }

    /** Comisionista activo del catálogo matriz, nunca de una tienda aliada. */
    private function commissionerPayload(): ?array
    {
        $assignment = CommissionerStoreAssignment::query()
            ->with('commissioner:id,name,role,ref_code')
            ->whereNull('store_id')
            ->where('assignment_scope_key', 'orvex:principal')
            ->first();
        $commissioner = $assignment?->commissioner;

        return $commissioner && $commissioner->role === 'commissioner' ? [
            'id' => $commissioner->id,
            'name' => $commissioner->name,
            'code' => $commissioner->ref_code,
        ] : null;
    }
}
