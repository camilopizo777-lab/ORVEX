<?php

namespace App\Services;

use App\Models\Coupon;
use App\Models\Product;
use App\Models\ShippingRate;
use Illuminate\Validation\ValidationException;

class CartPricingService
{
    /**
     * Calcula el desglose completo del carrito en el servidor.
     * El navegador nunca envía precios, solo product_id y quantity.
     *
     * @param  array<int, array{product_id:int, quantity:int}>  $items
     * @return array<string, mixed>
     */
    public function quote(
        array $items,
        string $country,
        ?string $city = null,
        ?string $couponCode = null,
    ): array {
        $products = Product::query()
            ->whereIn('id', array_column($items, 'product_id'))
            ->where('is_published', true)
            ->get()
            ->keyBy('id');

        $lines = [];
        foreach ($items as $requested) {
            $product = $products->get($requested['product_id']);
            $quantity = (int) $requested['quantity'];

            if (! $product || $product->is_demo || $product->stock < $quantity) {
                throw ValidationException::withMessages([
                    'items' => [($product?->name ?? 'Un producto').' no está disponible en la cantidad solicitada.'],
                ]);
            }

            $unitPrice = $product->priceForCountryAndQuantity($country, $quantity);
            if ($unitPrice === null) {
                throw ValidationException::withMessages([
                    'items' => ["El precio de {$product->name} para {$country} debe confirmarse."],
                ]);
            }

            $lines[] = [
                'product_id' => $product->id,
                'reference' => $product->reference,
                'name' => $product->name,
                'quantity' => $quantity,
                'unit_price' => $unitPrice,
                'subtotal' => $unitPrice * $quantity,
            ];
        }

        $subtotal = collect($lines)->sum('subtotal');

        $descuento = 0;
        $cupon = null;
        if ($couponCode) {
            $cupon = Coupon::where('code', strtoupper(trim($couponCode)))->first();
            if (! $cupon || ! $cupon->isValid() || $subtotal < $cupon->minimum_total) {
                throw ValidationException::withMessages([
                    'coupon' => ['El cupón no es válido, venció o no alcanza el mínimo requerido.'],
                ]);
            }
            $descuento = $cupon->type === 'percent'
                ? (int) round($subtotal * ($cupon->value / 100))
                : min((int) $cupon->value, $subtotal);
        }

        $base = max(0, $subtotal - $descuento);

        $rate = ShippingRate::query()
            ->where('country', $country)
            ->where('enabled', true)
            ->where(function ($query) use ($city): void {
                $query->whereNull('city');
                if ($city) {
                    $query->orWhere('city', $city);
                }
            })
            ->orderByRaw('city IS NULL ASC')
            ->first();

        $envio = 0;
        $tasaImpuesto = 0;
        if ($rate) {
            $envio = $rate->free_from > 0 && $base >= $rate->free_from
                ? 0
                : (int) $rate->shipping_cost;
            $tasaImpuesto = (float) $rate->tax_rate;
        }

        $impuestos = (int) round($base * ($tasaImpuesto / 100));
        $total = $base + $envio + $impuestos;

        return [
            'country' => $country,
            'city' => $city,
            'items' => $lines,
            'currency' => match ($country) {
                'Venezuela' => 'VES',
                'Ecuador', 'Panamá' => 'USD',
                default => 'COP',
            },
            'subtotal' => $subtotal,
            'descuento' => $descuento,
            'cupon' => $cupon?->only(['code', 'type', 'value']),
            'base' => $base,
            'envio' => $envio,
            'envio_gratis_desde' => $rate?->free_from ?? 0,
            'tasa_impuesto' => $tasaImpuesto,
            'impuestos' => $impuestos,
            'total' => $total,
            'validated_at' => now()->toIso8601String(),
        ];
    }
}
