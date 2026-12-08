<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Modelo Product (Catálogo Matriz ORVEX).
 *
 * @property int $id Identificador único
 * @property int $product_category_id ID de la categoría asociada
 * @property string $name Nombre comercial del producto
 * @property string|null $brand Marca del producto
 * @property string|null $style Modelo o estilo
 * @property int|null $lot_size Tamaño de lote mayorista
 * @property string $reference Código SKU / Referencia única
 * @property string $description Descripción detallada
 * @property int $base_price_cop Precio base en COP para Colombia
 * @property array<string, int|null> $country_prices Precios específicos por país (Colombia, Venezuela, Ecuador, Panamá)
 * @property string $image_url URL pública de la imagen principal
 * @property array|null $technical_specs Especificaciones técnicas estructuradas
 * @property array|null $features Características destacadas
 * @property int $stock Cantidad disponible en inventario central
 * @property bool $is_demo Indicador si el producto es de demostración
 * @property bool $is_published Visibilidad pública en el catálogo
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read ProductCategory $category
 * @property-read Collection<int, ProductVolumePrice> $volumePrices
 */
class Product extends Model
{
    use HasFactory;

    protected $fillable = [
        'product_category_id',
        'name',
        'brand',
        'style',
        'lot_size',
        'reference',
        'description',
        'base_price_cop',
        'country_prices',
        'image_url',
        'technical_specs',
        'features',
        'stock',
        'is_demo',
        'is_published',
    ];

    /**
     * Casts de tipos para atributos del modelo.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'country_prices' => 'array',
            'technical_specs' => 'array',
            'features' => 'array',
            'is_demo' => 'boolean',
            'is_published' => 'boolean',
        ];
    }

    /**
     * Relación: Categoría a la que pertenece el producto.
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(ProductCategory::class, 'product_category_id');
    }

    /**
     * Relación: Escalas de precio por volumen.
     */
    public function volumePrices(): HasMany
    {
        return $this->hasMany(ProductVolumePrice::class);
    }

    /**
     * Calcula el precio unitario correspondiente según el país y la cantidad solicitada.
     * Si existe una escala por volumen que cubra la cantidad, aplica dicho precio; si no, aplica el precio base del país.
     *
     * @param  string  $country  País destino ('Colombia', 'Venezuela', 'Ecuador', 'Panamá')
     * @param  int  $quantity  Cantidad de unidades solicitadas
     * @return int|null Precio unitario en la moneda del país o null si no está definido
     */
    public function priceForCountryAndQuantity(string $country, int $quantity): ?int
    {
        $basePrice = $this->country_prices[$country] ?? null;
        if ($country === 'Colombia') {
            $basePrice ??= $this->base_price_cop;
        }
        if (! is_numeric($basePrice) || (float) $basePrice <= 0) {
            $basePrice = null;
        }

        $tierPrice = $this->volumePrices()
            ->where('country', $country)
            ->where('minimum_quantity', '<=', $quantity)
            ->orderByDesc('minimum_quantity')
            ->value('unit_price');

        if (is_numeric($tierPrice) && (float) $tierPrice > 0) {
            return (int) $tierPrice;
        }

        return is_numeric($basePrice) ? (int) $basePrice : null;
    }

    /**
     * Public PVP by country, preserving the matrix's Colombian base-price floor.
     *
     * @return array<string, int|null>
     */
    public function publicPricesByCountry(): array
    {
        $prices = is_array($this->country_prices) ? $this->country_prices : [];
        $basePrice = (int) ($this->base_price_cop ?? 0);
        if ($basePrice > 0) {
            $colombiaPrice = $prices['Colombia'] ?? null;
            if (! is_numeric($colombiaPrice) || (int) $colombiaPrice < $basePrice) {
                $prices['Colombia'] = $basePrice;
            }
        }

        return $prices;
    }
}
