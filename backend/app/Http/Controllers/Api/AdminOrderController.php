<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\OrderStatusMail;
use App\Models\CreditMovement;
use App\Models\Order;
use App\Models\OrderTrackingEvent;
use App\Models\Product;
use App\Models\ProductStockMovement;
use App\Models\Receipt;
use App\Models\StockReservation;
use App\Models\Store;
use App\Models\User;
use App\Models\UserActivityNotification;
use App\Services\SurtirInventarioB2B;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

class AdminOrderController extends Controller
{
    public function __construct(private readonly SurtirInventarioB2B $surtidor) {}

    private const CITY_HOURS = [
        'Colombia' => 24, 'Venezuela' => 48, 'Ecuador' => 48, 'Panamá' => 72,
        'Bogotá' => 24, 'Medellín' => 36, 'Cali' => 36, 'Barranquilla' => 48,
    ];

    public function dispatchIndex(): JsonResponse
    {
        $orders = Order::query()
            ->with(['customer:id,name,email', 'items'])
            ->whereIn('shipping_status', ['pendiente_despacho', 'en_bodega', 'en_transito'])
            ->latest()
            ->limit(100)
            ->get()
            ->map(fn (Order $order): array => [
                'id' => $order->id,
                'number' => $order->number,
                'status' => $order->status,
                'shipping_status' => $order->shipping_status,
                'customer' => $order->customer ? ['name' => $order->customer->name, 'email' => $order->customer->email] : null,
                'store' => $order->customer?->store ? ['name' => $order->customer->store->name, 'url' => '/'.$order->customer->store->slug] : null,
                'country' => $order->country,
                'channel' => $order->channel,
                'payment_status' => $order->payment_status,
                'payment_method_label' => $order->payment_method_label,
                'payment_method_type' => $order->payment_method_type,
                'wompi_transaction_id' => $order->wompi_transaction_id,
                'destination_city' => $order->destination_city,
                'destination_dane_code' => $order->destination_dane_code,
                'shipping_carrier_code' => $order->shipping_carrier_code,
                'n99_quote_id' => $order->n99_quote_id,
                'tracking_number' => $order->tracking_number,
                'shipping_label_url' => $order->shipping_label_url,
                'destination_address' => $order->destination_address,
                'shipping_recipient' => $order->shipping_recipient,
                'shipping_phone' => $order->shipping_phone,
                'shipping_department' => $order->shipping_department,
                'shipping_notes' => $order->shipping_notes,
                'items_count' => $order->items->count(),
                'total' => $order->total,
                'currency' => $order->currency,
                'created_at' => $order->created_at?->toISOString(),
            ]);

        return response()->json(['pedidos' => $orders]);
    }

    public function dispatch(Request $request, Order $order): JsonResponse
    {
        $freshOrder = Order::query()->findOrFail($order->id);
        if (in_array($freshOrder->shipping_status, ['en_transito', 'entregado'], true)) {
            return response()->json(['message' => 'Este pedido ya fue despachado.', 'shipping_status' => $freshOrder->shipping_status]);
        }

        $validated = $request->validate([
            'destination_city' => ['sometimes', 'string', 'max:120'],
            'estimated_hours' => ['sometimes', 'integer', 'min:1', 'max:720'],
        ]);

        $city = $validated['destination_city'] ?? $order->country;
        $hours = $validated['estimated_hours'] ?? (self::CITY_HOURS[$city] ?? self::CITY_HOURS[$order->country] ?? 48);
        $eta = now()->addHours($hours);

        DB::transaction(function () use ($order, $city, $eta): void {
            $locked = Order::query()->lockForUpdate()->findOrFail($order->id);

            foreach ($locked->items as $item) {
                $product = Product::query()->lockForUpdate()->findOrFail($item->product_id);
                if ($product->stock < $item->quantity) {
                    throw ValidationException::withMessages(['stock' => ["Stock insuficiente para {$product->name}."]]);
                }

                $before = (int) $product->stock;
                $product->decrement('stock', $item->quantity);
                ProductStockMovement::create([
                    'product_id' => $product->id, 'user_id' => auth()->id(), 'order_id' => $locked->id,
                    'type' => 'sale', 'quantity_change' => -$item->quantity,
                    'stock_before' => $before, 'stock_after' => $before - $item->quantity,
                    'reason' => 'Despacho a bodega del cliente B2B',
                ]);

            }
            if ($locked->customer?->role === 'b2b_customer') {
                $this->surtidor->ejecutar($locked);
            }

            StockReservation::where('order_id', $locked->id)->delete();
            $locked->status = 'confirmed';
            $locked->shipping_status = 'en_transito';
            $locked->destination_city = $city;
            $locked->estimated_arrival = $eta;
            $locked->reviewed_by = auth()->id();
            $locked->reviewed_at = now();
            $locked->confirmed_at = now();
            $locked->save();
            OrderTrackingEvent::create([
                'order_id' => $locked->id, 'status' => 'en_transito',
                'title' => 'Pedido en camino',
                'description' => "Tu mercancía salió de bodega ORVEX hacia {$city}. Llegada estimada: ".$eta->format('d/m/Y H:i'),
                'location' => 'Ruta a '.$city, 'latitude' => 4.7110, 'longitude' => -74.0721,
                'occurred_at' => now(),
            ]);

            $esOrdinario = $locked->customer?->role === 'customer';
            UserActivityNotification::create([
                'user_id' => $locked->user_id,
                'type' => 'order_shipped',
                'title' => $esOrdinario ? 'Tu pedido va en camino a tu dirección' : 'Tu pedido está en camino a tu bodega',
                'body' => $esOrdinario
                    ? "El pedido {$locked->number} salió de bodega ORVEX hacia {$city}. Llegada estimada: ".$eta->format('d/m/Y H:i').'. Podrás seguirlo en el mapa de tu cuenta.'
                    : "El pedido {$locked->number} salió hacia {$city}. Llegada estimada: ".$eta->format('d/m/Y H:i').'.',
                'data' => ['order_id' => $locked->id, 'estimated_arrival' => $eta->toIso8601String(), 'city' => $city],
            ]);

            if ($locked->customer?->email) {
                Mail::to($locked->customer->email)->send(new OrderStatusMail(
                    'Tu pedido ORVEX está en camino',
                    "El pedido {$locked->number} salió de bodega hacia {$city}. Llegada estimada: ".$eta->format('d/m/Y H:i').'.',
                ));
            }
        });

        $freshOrder = Order::query()->findOrFail($order->id);

        return response()->json([
            'message' => 'Pedido despachado hacia '.$city.'.',
            'shipping_status' => $freshOrder->shipping_status, 'estimated_arrival' => $eta->toIso8601String(),
        ]);
    }

    public function deliver(Order $order): JsonResponse
    {
        $freshOrder = Order::query()->findOrFail($order->id);

        if ($freshOrder->shipping_status === 'entregado') {
            return response()->json(['message' => 'Este pedido ya fue entregado.']);
        }
        if ($freshOrder->shipping_status !== 'en_transito') {
            return response()->json(['message' => 'El pedido aún no está en tránsito.'], 422);
        }

        // Surtido automático al entregar (idempotente: no duplica si ya se hizo al aprobar).
        $surtido = $this->surtidor->ejecutar($freshOrder);

        $freshOrder->shipping_status = 'entregado';
        $freshOrder->delivered_at = now();
        $freshOrder->save();
        OrderTrackingEvent::create([
            'order_id' => $order->id, 'status' => 'entregado',
            'title' => 'Entregado en tu bodega',
            'description' => 'Tu pedido llegó a la bodega de tu tienda. Ya está disponible en tu inventario.',
            'location' => 'Bodega '.$freshOrder->destination_city,
            'occurred_at' => now(),
        ]);

        $esOrdinario = $freshOrder->customer?->role === 'customer';
        UserActivityNotification::create([
            'user_id' => $freshOrder->user_id,
            'type' => 'order_delivered',
            'title' => $esOrdinario ? '¡Tu pedido llegó a tu puerta!' : 'Tu pedido llegó a la bodega',
            'body' => $esOrdinario
                ? "El pedido {$freshOrder->number} fue entregado en {$freshOrder->destination_city}. Gracias por comprar en ORVEX."
                : "El pedido {$freshOrder->number} fue entregado. Ya está disponible en el inventario de tu tienda.",
            'data' => ['order_id' => $freshOrder->id, 'city' => $freshOrder->destination_city],
        ]);

        if ($freshOrder->customer?->email) {
            Mail::to($freshOrder->customer->email)->send(new OrderStatusMail(
                'Tu pedido ORVEX fue entregado',
                "El pedido {$freshOrder->number} llegó a la bodega de tu tienda. Ya puedes vender esas unidades en tu catálogo.",
            ));
        }

        return response()->json(['message' => 'Pedido marcado como entregado.', 'shipping_status' => 'entregado']);
    }

    public function index(): JsonResponse
    {
        return response()->json([
            'orders' => Order::query()
                ->with(['customer:id,name,email', 'items', 'receipt'])
                ->where('status', 'pending')
                ->latest()
                ->limit(100)
                ->get()
                ->map(fn (Order $order): array => OrderController::payload($order)),
        ]);
    }

    public function confirm(Order $order): JsonResponse
    {
        $confirmedOrder = DB::transaction(function () use ($order): Order {
            $lockedOrder = Order::query()->lockForUpdate()->with('items')->findOrFail($order->id);

            if ($lockedOrder->status !== 'pending') {
                abort(409, 'Este pedido ya fue procesado.');
            }

            foreach ($lockedOrder->items->sortBy('product_id') as $item) {
                $product = Product::query()
                    ->where('id', $item->product_id)
                    ->where('is_published', true)
                    ->where('is_demo', false)
                    ->lockForUpdate()
                    ->first();

                if (! $product || $product->stock < $item->quantity) {
                    throw ValidationException::withMessages([
                        'stock' => ["No hay stock suficiente de {$item->product_name}. No se confirmó la venta."],
                    ]);
                }

                $stockBefore = $product->stock;
                $product->decrement('stock', $item->quantity);
                ProductStockMovement::create([
                    'product_id' => $product->id,
                    'user_id' => auth()->id(),
                    'order_id' => $lockedOrder->id,
                    'type' => 'sale',
                    'quantity_change' => -$item->quantity,
                    'stock_before' => $stockBefore,
                    'stock_after' => $stockBefore - $item->quantity,
                    'reason' => 'Venta confirmada '.$lockedOrder->number,
                ]);
            }

            // Surtido idempotente en la tienda B2B del cliente (precio de reventa pendiente).
            $this->surtidor->ejecutar($lockedOrder);

            StockReservation::where('order_id', $lockedOrder->id)->delete();

            $lockedOrder->update([
                'status' => 'confirmed',
                'revision_status' => 'aprobado',
                'shipping_status' => 'en_proceso',
                'reviewed_by' => auth()->id(),
                'reviewed_at' => now(),
                'confirmed_at' => now(),
            ]);

            OrderTrackingEvent::create([
                'order_id' => $lockedOrder->id,
                'status' => 'en_proceso',
                'title' => 'Pedido aprobado y en proceso',
                'description' => 'ORVEX aprobó tu pedido. Estamos empacando las unidades para despacharlas a tu bodega.',
                'location' => 'Bodega central ORVEX',
                'latitude' => 4.7110,
                'longitude' => -74.0721,
                'occurred_at' => now(),
            ]);

            $issuedAt = now();
            $receiptNumber = 'ORV-REC-'.$issuedAt->format('Ymd').'-'.str_pad((string) $lockedOrder->id, 6, '0', STR_PAD_LEFT);
            Receipt::create([
                'order_id' => $lockedOrder->id,
                'number' => $receiptNumber,
                'issued_at' => $issuedAt,
                'snapshot' => [
                    'document_type' => 'Comprobante comercial de compra',
                    'receipt_number' => $receiptNumber,
                    'order_number' => $lockedOrder->number,
                    'issued_at' => $issuedAt->toISOString(),
                    'status' => 'confirmed',
                    'payment_status' => 'Verificado por el administrador fuera de ORVEX',
                    'payment_method' => $lockedOrder->payment_method_label,
                    'seller' => [
                        'name' => 'ORVEX Marketplace B2B',
                    ],
                    'buyer' => [
                        'name' => $lockedOrder->customer->name,
                        'email' => $lockedOrder->customer->email,
                        'country' => $lockedOrder->country,
                    ],
                    'currency' => $lockedOrder->currency,
                    'subtotal' => $lockedOrder->total,
                    'discount_total' => 0,
                    'tax_total' => null,
                    'total' => $lockedOrder->total,
                    'items' => $lockedOrder->items->map(fn ($item): array => [
                        'name' => $item->product_name,
                        'reference' => $item->product_reference,
                        'quantity' => $item->quantity,
                        'unit_price' => $item->unit_price,
                        'subtotal' => $item->subtotal,
                    ])->values()->all(),
                    'legal_notice' => 'Comprobante comercial no fiscal. No es una factura electrónica ni sustituye un documento tributario autorizado.',
                ],
            ]);

            return $lockedOrder->fresh(['customer:id,name,email', 'items', 'receipt']);
        });

        return response()->json([
            'message' => 'Venta confirmada y stock actualizado.',
            'order' => OrderController::payload($confirmedOrder),
            'store' => Store::query()
                ->where('owner_user_id', $confirmedOrder->user_id)
                ->first(['id', 'name', 'slug', 'status']),
        ]);
    }

    public function reject(Order $order): JsonResponse
    {
        DB::transaction(function () use ($order): void {
            $lockedOrder = Order::query()->lockForUpdate()->findOrFail($order->id);

            if ($lockedOrder->status !== 'pending') {
                abort(409, 'Este pedido ya fue procesado.');
            }

            StockReservation::where('order_id', $lockedOrder->id)->delete();

            // Reversión del cupo consumido por un pedido a crédito rechazado.
            if ($lockedOrder->payment_status === 'por_cobrar') {
                $cliente = User::query()->whereKey($lockedOrder->user_id)->lockForUpdate()->firstOrFail();
                $cliente->update([
                    'current_debt' => max(0, (int) $cliente->current_debt - (int) $lockedOrder->total),
                ]);
                CreditMovement::create([
                    'user_id' => $cliente->id,
                    'type' => CreditMovement::TIPO_REVERSAL,
                    'amount' => $lockedOrder->total,
                    'order_id' => $lockedOrder->id,
                    'note' => 'Reversión de cupo · pedido rechazado '.$lockedOrder->number,
                ]);
            }

            $lockedOrder->update([
                'status' => 'rejected',
                'reviewed_by' => auth()->id(),
                'reviewed_at' => now(),
            ]);
        });

        return response()->json(['message' => 'Pedido rechazado. No se modificó el inventario.']);
    }
}
