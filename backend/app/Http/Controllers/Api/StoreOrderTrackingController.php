<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StoreOrder;
use App\Support\DeliveryEstimate;
use Illuminate\Http\JsonResponse;

/**
 * Seguimiento público de pedidos de clientes ordinarios (B2C).
 * El token se entrega al confirmar la compra, así que no requiere login.
 */
class StoreOrderTrackingController extends Controller
{
    public function show(string $token): JsonResponse
    {
        $order = StoreOrder::query()
            ->with(['store:id,name', 'items:id,store_order_id,product_name,product_reference,quantity,unit_price,subtotal'])
            ->where('tracking_token', $token)
            ->firstOrFail();

        $hitos = [
            [
                'status' => 'registrado',
                'title' => 'Pedido recibido',
                'description' => 'Tu pedido fue registrado en la tienda y está en preparación.',
                'location' => 'Tienda '.$order->store?->name,
                'done' => true,
            ],
            [
                'status' => 'en_bodega',
                'title' => 'En bodega',
                'description' => 'Estamos alistando tus gorras para el despacho.',
                'location' => 'Bodega ORVEX',
                'done' => in_array($order->status, ['confirmed', 'shipped', 'delivered'], true),
            ],
            [
                'status' => 'en_transito',
                'title' => 'En camino',
                'description' => 'Tu pedido salió de bodega y viaja hacia tu ciudad.',
                'location' => 'Ruta a '.$order->destination_city,
                'done' => in_array($order->status, ['shipped', 'delivered'], true),
            ],
            [
                'status' => 'en_reparto',
                'title' => 'En reparto final',
                'description' => 'El repartidor está llegando a tu dirección.',
                'location' => $order->destination_city,
                'done' => $order->status === 'delivered',
            ],
            [
                'status' => 'entregado_en_direccion',
                'title' => 'Entregado en tu puerta',
                'description' => 'Tu pedido llegó a la dirección de entrega.',
                'location' => is_array($order->shipping_address)
                    ? ($order->shipping_address['line1'] ?? $order->destination_city)
                    : $order->destination_city,
                'done' => $order->status === 'delivered',
            ],
        ];

        return response()->json([
            'number' => $order->number,
            'store_name' => $order->store?->name,
            'status' => $order->status,
            'payment_status' => $order->payment_status,
            'currency' => $order->currency,
            'total' => $order->total,
            'estimated_arrival' => $order->estimated_arrival?->toISOString(),
            'destination_city' => $order->destination_city,
            'origin' => DeliveryEstimate::coordenadas($order->country),
            'destination' => DeliveryEstimate::coordenadas($order->country, $order->destination_city),
            'items' => $order->items->map(fn ($item): array => [
                'name' => $item->product_name,
                'reference' => $item->product_reference,
                'quantity' => $item->quantity,
                'unit_price' => $item->unit_price,
                'subtotal' => $item->subtotal,
            ])->values(),
            'events' => $hitos,
        ]);
    }
}
