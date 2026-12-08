<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CreditMovement;
use App\Models\Order;
use App\Models\OrderTrackingEvent;
use App\Models\Product;
use App\Models\StockReservation;
use App\Models\StorePaymentMethod;
use App\Models\User;
use App\Models\UserActivityNotification;
use App\Services\AdminAlertService;
use App\Services\CommissionService;
use App\Services\WompiCheckoutService;
use App\Support\DeliveryEstimate;
use App\Support\MediaUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Controlador de Pedidos Mayoristas B2B.
 *
 * Administra la creación transaccional de órdenes de compra B2B,
 * verificación estricta de stock disponible, cálculo de precios por país
 * y consulta del histórico de pedidos del cliente mayorista autenticado.
 */
class OrderController extends Controller
{
    /**
     * Crea un nuevo pedido mayorista para el cliente B2B autenticado.
     * Ejecuta una transacción atómica verificando disponibilidad, stock y métodos de pago habilitados.
     *
     * @param  Request  $request  [country, payment_method_id, items: [{product_id, quantity}]]
     * @return JsonResponse 201 con la orden creada y las instrucciones de pago.
     *
     * @throws ValidationException En caso de falta de stock o método de pago inválido.
     */
    public function store(Request $request): JsonResponse
    {
        $cliente = $request->user();

        // El flujo B2C (rol customer, compra al detal con Wompi) NUNCA exige
        // aprobación mayorista. Solo el cliente B2B mayorista debe estar aprobado.
        if ($cliente->role === 'b2b_customer' && $cliente->approval_status !== 'approved') {
            abort(403, 'Solo los clientes B2B mayoristas aprobados pueden hacer pedidos a crédito.');
        }

        // TC-BB-03: el tope de 100 aplica a B2C/invitados; el mayorista
        // b2b_customer conserva su límite de 10000 unidades por referencia.
        $esMayorista = $cliente !== null && $cliente->role === 'b2b_customer';
        $topeUnidades = $esMayorista ? 10000 : 100;

        $validated = $request->validate([
            'country' => ['required', 'string', Rule::in(['Colombia', 'Venezuela', 'Ecuador', 'Panamá'])],
            'city' => ['nullable', 'string', 'max:120'],
            'shipping_recipient' => ['nullable', 'string', 'max:120'],
            'shipping_phone' => ['nullable', 'string', 'max:40'],
            'shipping_department' => ['nullable', 'string', 'max:120'],
            'shipping_city' => ['nullable', 'string', 'max:120'],
            'shipping_address' => ['nullable', 'string', 'max:500'],
            'shipping_notes' => ['nullable', 'string', 'max:500'],
            'destination_dane_code' => ['nullable', 'string', 'size:8', 'regex:/^\d{8}$/'],
            'shipping_carrier_code' => ['nullable', 'string', 'max:40'],
            'shipping_carrier' => ['nullable', 'string', 'max:120'],
            'shipping_cost_cents' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'n99_quote_id' => ['nullable', 'string', 'max:120'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.product_id' => ['required', 'integer', 'distinct', Rule::exists('products', 'id')],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:'.$topeUnidades],
            'payment_method_id' => ['nullable', 'integer', 'exists:store_payment_methods,id'],
            'credit_terms' => ['nullable', 'boolean'],
            'use_credit' => ['nullable', 'boolean'],
            'channel' => ['nullable', 'string', Rule::in(['web', 'mobile_app'])],
            'ref_code' => ['nullable', 'string', 'max:24'],
            'referral_code' => ['nullable', 'string', 'max:24'],
            'commissioner_id' => ['nullable', 'integer', 'exists:users,id'],
        ]);
        $aCredito = (bool) ($validated['credit_terms'] ?? false);
        $esB2C = $cliente->role === 'customer';
        $codigoReferido = $validated['referral_code'] ?? $validated['ref_code'] ?? null;
        if (! $codigoReferido && isset($validated['commissioner_id'])) {
            $codigoReferido = User::query()->whereKey($validated['commissioner_id'])
                ->where('role', 'commissioner')->value('ref_code');
        }
        $comisionista = app(CommissionService::class)->resolver($codigoReferido);
        if (isset($validated['commissioner_id']) && $comisionista?->id !== (int) $validated['commissioner_id']) {
            throw ValidationException::withMessages(['commissioner_id' => ['El comisionista no coincide con el código activo de ORVEX.']]);
        }
        // El flujo estándar B2B es una solicitud de abastecimiento a revisión:
        // sólo usa línea de crédito si el cliente tiene cupo > 0 o lo pide explícitamente.
        $usaLineaCredito = ! $esB2C && $aCredito
            && ((float) ($cliente?->credit_limit ?? 0) > 0 || (bool) ($validated['use_credit'] ?? false));
        if ($esB2C && $aCredito) {
            throw ValidationException::withMessages(['credit_terms' => ['El cliente ordinario debe pagar con Wompi; no aplica crédito mayorista.']]);
        }

        $currency = match ($validated['country']) {
            'Venezuela' => 'VES',
            'Ecuador', 'Panamá' => 'USD',
            default => 'COP',
        };
        $availablePaymentMethods = StorePaymentMethod::query()
            ->whereNull('store_id')
            ->where('country', $validated['country'])
            ->where('enabled', true)
            ->whereIn('method', ['bank_transfer', 'bank_deposit', 'wompi'])
            ->exists();

        if (! $availablePaymentMethods && ! $aCredito) {
            throw ValidationException::withMessages([
                'payment_method_id' => ["ORVEX aún no configuró un método de pago para {$validated['country']}."],
            ]);
        }

        $esColombia = ($validated['country'] ?? '') === 'Colombia';
        if (! isset($validated['payment_method_id']) && ! $aCredito && ! $esColombia) {
            throw ValidationException::withMessages([
                'payment_method_id' => ['Selecciona un método de pago configurado por ORVEX o solicita compra a crédito.'],
            ]);
        }

        $paymentInstructions = null;
        $order = DB::transaction(function () use ($request, $cliente, $validated, $currency, $aCredito, $esB2C, $esColombia, $usaLineaCredito, $comisionista, $codigoReferido, &$paymentInstructions): Order {
            // Bloqueo pesimista del cliente para evitar carreras al consumir el cupo.
            $clienteBloqueado = User::query()->whereKey($cliente->id)->lockForUpdate()->firstOrFail();

            $paymentMethod = null;
            if (isset($validated['payment_method_id'])) {
                $metodosPermitidos = $esB2C ? ['wompi'] : ['bank_transfer', 'bank_deposit', 'wompi'];
                $paymentMethod = StorePaymentMethod::query()
                    ->whereKey($validated['payment_method_id'])
                    ->whereNull('store_id')
                    ->where('country', $validated['country'])
                    ->where('enabled', true)
                    ->whereIn('method', $metodosPermitidos)
                    ->first();

                if (! $paymentMethod) {
                    throw ValidationException::withMessages([
                        'payment_method_id' => ['El método no está habilitado para ORVEX en el país seleccionado.'],
                    ]);
                }
                $paymentInstructions = $paymentMethod->instructions;
            } elseif (! $aCredito && $esColombia) {
                // Colombia: Wompi Bancolombia es la pasarela por defecto (fallback a llaves globales ORVEX).
                $paymentMethod = StorePaymentMethod::query()
                    ->whereNull('store_id')
                    ->where('country', 'Colombia')
                    ->where('enabled', true)
                    ->where('method', 'wompi')
                    ->first();
            }

            $productIds = array_column($validated['items'], 'product_id');
            // Bloqueo pesimista: evita sobreventa cuando dos requests reservan
            // el mismo stock en paralelo (TC-concurrencia).
            $products = Product::query()
                ->whereIn('id', $productIds)
                ->where('is_published', true)
                ->lockForUpdate()
                ->get()
                ->keyBy('id');
            $lineItems = [];
            $total = 0;

            foreach ($validated['items'] as $requestedItem) {
                $product = $products->get($requestedItem['product_id']);
                $quantity = $requestedItem['quantity'];

                if (! $product || $product->is_demo) {
                    throw ValidationException::withMessages([
                        'items' => ['Uno o más productos ya no están disponibles para la venta.'],
                    ]);
                }

                $reservado = StockReservation::query()
                    ->where('product_id', $product->id)
                    ->where('expires_at', '>', now())
                    ->sum('quantity');

                if (($product->stock - $reservado) < $quantity) {
                    throw ValidationException::withMessages([
                        'items' => ["Stock insuficiente para {$product->name}; disponible: ".max(0, $product->stock - $reservado).'.'],
                    ]);
                }

                $unitPrice = $product->priceForCountryAndQuantity($validated['country'], $quantity);
                if ($unitPrice === null) {
                    throw ValidationException::withMessages([
                        'items' => ["El precio para {$validated['country']} de {$product->name} debe confirmarse antes de pedirlo."],
                    ]);
                }

                $subtotal = $unitPrice * $quantity;
                $total += $subtotal;
                $lineItems[] = [
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'product_reference' => $product->reference,
                    'quantity' => $quantity,
                    'unit_price' => $unitPrice,
                    'subtotal' => $subtotal,
                ];
            }

            // Flete real de 99Envíos: solo se suma cuando el checkout cotizó con DANE.
            // Los pedidos sin cotización mantienen su total histórico (cero regresiones).
            $costoEnvioCentavos = ! empty($validated['destination_dane_code'])
                ? (int) ($validated['shipping_cost_cents'] ?? 0)
                : 0;
            $total += $costoEnvioCentavos;

            // Control de cupo B2B: el precio ya fue recalculado en servidor (ignora unit_price del front).
            // Sin línea de crédito activa, el pedido es una solicitud de abastecimiento a revisión.
            if ($usaLineaCredito) {
                if (! $clienteBloqueado->hasCreditFor($total)) {
                    throw ValidationException::withMessages([
                        'credit_terms' => [
                            'Cupo insuficiente. Disponible: '.number_format($clienteBloqueado->availableCredit(), 0, ',', '.')
                            .' · Solicitado: '.number_format($total, 0, ',', '.').'.',
                        ],
                    ]);
                }
            }

            $numeroPedido = 'ORV-'.now()->format('ymd').'-'.Str::upper(Str::random(6));
            // AI-WOMPI-2.0: ninguna orden de contado se considera pagada al crearla.
            $pagaConWompi = ! $aCredito && (($paymentMethod?->method === 'wompi') || ($esColombia && ! $paymentMethod));
            $referenciaWompi = $pagaConWompi
                ? sprintf('ORVEX-%s-%d-%d', $esB2C ? 'B2C' : 'B2B', random_int(1, 999999), time())
                : null;
            $order = Order::create([
                'number' => $numeroPedido,
                'wompi_reference' => $referenciaWompi,
                'user_id' => $request->user()->id,
                'commissioner_user_id' => $comisionista?->id,
                'ref_code' => $comisionista ? strtoupper(trim((string) $codigoReferido)) : null,
                'status' => $pagaConWompi ? 'pending_payment' : 'pending',
                'revision_status' => ! $esB2C ? 'pendiente_revision' : 'no_aplica',
                'shipping_status' => 'pendiente_despacho',
                'country' => $validated['country'],
                'currency' => $currency,
                'channel' => $validated['channel'] ?? 'web',
                'total' => $total,
                'payment_method_label' => $usaLineaCredito
                    ? 'Cuenta corriente ORVEX (pago a crédito)'
                    : (isset($validated['payment_method_id'])
                        ? $paymentMethod?->label
                        : ($esB2C ? $paymentMethod?->label : 'Abastecimiento ORVEX (sin pago en sitio)')),
                'payment_status' => $usaLineaCredito
                    ? 'por_cobrar'
                    : ($pagaConWompi ? 'pending' : 'sin_pago'),
                'destination_city' => $validated['shipping_city'] ?? $validated['city'] ?? $validated['country'],
                'destination_address' => $validated['shipping_address'] ?? null,
                'destination_dane_code' => $validated['destination_dane_code'] ?? null,
                'shipping_carrier_code' => $validated['shipping_carrier_code'] ?? null,
                'shipping_carrier' => $validated['shipping_carrier'] ?? null,
                'shipping_cost_cents' => $costoEnvioCentavos,
                'n99_quote_id' => $validated['n99_quote_id'] ?? null,
                'shipping_recipient' => $validated['shipping_recipient'] ?? null,
                'shipping_phone' => $validated['shipping_phone'] ?? null,
                'shipping_department' => $validated['shipping_department'] ?? null,
                'shipping_notes' => $validated['shipping_notes'] ?? null,
                'estimated_arrival' => DeliveryEstimate::para(
                    $validated['country'],
                    $validated['shipping_city'] ?? $validated['city'] ?? null,
                ),
            ]);
            $order->items()->createMany($lineItems);

            if ($usaLineaCredito) {
                $clienteBloqueado->increment('current_debt', $total);
                CreditMovement::create([
                    'user_id' => $clienteBloqueado->id,
                    'type' => CreditMovement::TIPO_SALE,
                    'amount' => $total,
                    'order_id' => $order->id,
                    'note' => 'Consumo de cupo · pedido '.$order->number,
                ]);
            }

            OrderTrackingEvent::create([
                'order_id' => $order->id,
                'status' => 'pendiente_despacho',
                'title' => 'Pedido registrado',
                'description' => 'Tu carrito fue recibido. PREPAREX lo está alistando en bodega para enviarlo a tu tienda.',
                'location' => 'Bodega central ORVEX',
                'latitude' => 4.7110,
                'longitude' => -74.0721,
                'occurred_at' => now(),
            ]);

            UserActivityNotification::create([
                'user_id' => $cliente->id,
                'type' => $aCredito && ! $esB2C ? 'b2b_order_confirmed' : 'order_confirmed',
                'title' => $usaLineaCredito
                    ? 'Tu pedido a crédito fue recibido'
                    : (! $esB2C && ! $aCredito ? 'Tu solicitud de abastecimiento fue recibida' : ($esB2C ? 'Tu compra en ORVEX fue registrada' : 'Tu pedido mayorista fue recibido')),
                'body' => $aCredito && ! $esB2C
                    ? "Recibimos tu pedido {$order->number}. PREPAREX lo está alistando en bodega y te avisaremos cuando salga hacia tu bodega."
                    : ($esB2C
                        ? "Tu compra {$order->number} por ".number_format((float) $order->total, 0, ',', '.')." {$order->currency} fue registrada. Tu factura ORVEX ya está disponible; te avisaremos en cada avance hasta la entrega."
                        : "Recibimos tu pedido {$order->number}. Está pendiente de revisión por ORVEX; cuando lo aprobemos preparamos y despachamos las unidades a tu bodega."),
                'data' => ['order_id' => $order->id, 'order_number' => $order->number],
            ]);

            // Aviso al administrador principal: hay un pedido B2B listo para despachar.
            $destino = $validated['city'] ?? $validated['country'];
            User::query()->where('role', 'admin')->get()->each(function (User $admin) use ($order, $cliente, $destino, $aCredito): void {
                UserActivityNotification::create([
                    'user_id' => $admin->id,
                    'type' => 'b2b_order_pending_dispatch',
                    'title' => 'Nuevo pedido B2B por despachar',
                    'body' => "{$cliente->name} ({$cliente->email}) registró el pedido {$order->number} por ".number_format((float) $order->total, 0, ',', '.')." {$order->currency} hacia {$destino}.".($aCredito ? ' Pedido a crédito.' : ''),
                    'data' => ['order_id' => $order->id, 'order_number' => $order->number, 'customer_id' => $cliente->id],
                ]);
            });

            foreach ($lineItems as $lineItem) {
                StockReservation::create([
                    'order_id' => $order->id,
                    'product_id' => $lineItem['product_id'],
                    'quantity' => $lineItem['quantity'],
                    'expires_at' => now()->addMinutes(30),
                ]);
            }

            // La factura ORVEX del B2C se emite SOLO cuando Wompi aprueba el pago (webhook).

            return $order->load(['customer:id,name,email', 'items', 'receipt']);
        });

        $ordenReciente = $order->load('customer:id,name,email');
        $desdeApp = $esB2C && ($validated['channel'] ?? 'web') === 'mobile_app';
        app(AdminAlertService::class)->enviar(
            $desdeApp ? 'compra_b2c_movil' : ($esB2C ? 'compra_b2c' : 'pedido_b2b'),
            $ordenReciente->number,
            [
                'Cliente' => $ordenReciente->customer?->name ?? 'N/D',
                'Correo' => $ordenReciente->customer?->email ?? 'N/D',
                'País' => $ordenReciente->country,
                'Total' => number_format((float) $ordenReciente->total, 0, ',', '.').' '.$ordenReciente->currency,
                'Método de pago' => $ordenReciente->payment_method_label ?? 'N/D',
                'Origen' => $desdeApp ? 'App Móvil B2C (APK/PWA)' : 'Portal web',
                'Modalidad' => $usaLineaCredito ? 'Crédito B2B' : ($esB2C ? 'Al detal' : 'Abastecimiento a revisión'),
            ],
        );

        return response()->json([
            'message' => $usaLineaCredito
                ? 'Pedido a crédito registrado. PREPAREX lo está alistando en bodega; recibirás tu comprobante y podrás seguir su ruta hacia tu bodega.'
                : ($esB2C
                    ? 'Pedido registrado. Procede al pago con Wompi; al aprobarse recibirás tu factura ORVEX por correo.'
                    : 'Solicitud de abastecimiento enviada a revisión ORVEX. Cuando la aprobemos, preparamos y despachamos las unidades a tu tienda.'),
            'order' => $this->payload($order),
            'payment_instructions' => $paymentInstructions,
            ...($order->wompi_reference ? ['wompi_checkout' => app(WompiCheckoutService::class)->parametros($order, $esB2C ? 'B2C' : 'B2B')] : []),
        ], 201);
    }

    /**
     * Devuelve la línea de tiempo de seguimiento del pedido del cliente autenticado.
     */
    public function tracking(Request $request, Order $order): JsonResponse
    {
        abort_unless($order->user_id === $request->user()->id, 404);

        $fresh = Order::query()->findOrFail($order->id);

        $events = $fresh->trackingEvents()->orderBy('occurred_at')->get()->map(fn ($event) => [
            'id' => $event->id,
            'status' => $event->status,
            'title' => $event->title,
            'description' => $event->description,
            'location' => $event->location,
            'latitude' => $event->latitude,
            'longitude' => $event->longitude,
            'occurred_at' => $event->occurred_at?->toISOString(),
        ]);

        return response()->json([
            'order' => ['id' => $fresh->id, 'number' => $fresh->number, 'status' => $fresh->status],
            'shipping_status' => $fresh->shipping_status,
            'estimated_arrival' => $fresh->estimated_arrival?->toISOString(),
            'destination_city' => $fresh->destination_city,
            'destination' => DeliveryEstimate::coordenadas($fresh->country, $fresh->destination_city),
            'origin' => ['lat' => 4.7110, 'lng' => -74.0721, 'etiqueta' => 'Bodega ORVEX'],
            'events' => $events,
        ]);
    }

    /**
     * Consulta el historial de pedidos B2B pertenecientes al usuario autenticado.
     *
     * @return JsonResponse Lista de órdenes con recibo, items y cliente.
     */
    /** Cancela una orden B2C propia mientras siga pendiente de pago. */
    public function cancel(Request $request, Order $order): JsonResponse
    {
        abort_unless($order->user_id === $request->user()->id, 404);
        abort_unless(
            $order->status === 'pending_payment'
                && ! in_array($order->payment_status, ['paid', 'approved'], true),
            422,
            'Solo se pueden cancelar pedidos pendientes de pago.',
        );

        $order->forceFill([
            'status' => 'cancelled',
            'payment_status' => 'cancelled',
        ])->save();

        return response()->json([
            'message' => 'Pedido cancelado.',
            'order' => self::payload($order->fresh()),
        ]);
    }

    public function mine(Request $request): JsonResponse
    {
        return response()->json([
            'orders' => Order::query()
                ->where('user_id', $request->user()->id)
                ->with(['items.product:id,name,reference,image_url,technical_specs,features', 'customer:id,name,email', 'receipt'])
                ->latest()
                ->limit(100)
                ->get()
                ->map(fn (Order $order): array => $this->payload($order)),
        ]);
    }

    /** Resuelve la miniatura del producto al disco configurado (Object Storage en producción). */
    private static function resolverImagenItem($item): ?string
    {
        $producto = $item->product;
        if (! $producto) {
            return null;
        }
        $ruta = $producto->image_path ?? $producto->image_url;
        if (! $ruta) {
            return null;
        }
        if (str_starts_with($ruta, 'http://') || str_starts_with($ruta, 'https://')) {
            return $ruta;
        }

        // Normalizar prefijos históricos: "media/...", "/api/media/media/..." -> una sola vez.
        $limpia = ltrim($ruta, '/');
        $limpia = preg_replace('#^(?:api/)?media/#', '', $limpia) ?? $limpia;

        return MediaUrl::for($limpia);
    }

    /**
     * Transforma una orden en un formato estándar para consumo de la API.
     */
    public static function payload(Order $order): array
    {
        return [
            'id' => $order->id,
            'number' => $order->number,
            'status' => $order->status,
            'revision_status' => $order->revision_status,
            'shipping_status' => $order->shipping_status,
            'channel' => $order->channel,
            'country' => $order->country,
            'destination_city' => $order->destination_city,
            'estimated_arrival' => $order->estimated_arrival?->toISOString(),
            'currency' => $order->currency,
            'total' => $order->total,
            'payment_method' => $order->payment_method_label,
            'payment_status' => $order->payment_status,
            'wompi_reference' => $order->wompi_reference,
            'wompi_transaction_id' => $order->wompi_transaction_id,
            'tracking_number' => $order->tracking_number,
            'shipping_carrier' => $order->shipping_carrier,
            'shipping_provider_status' => $order->shipping_provider_status,
            'created_at' => $order->created_at,
            'confirmed_at' => $order->confirmed_at,
            'receipt' => $order->receipt ? [
                'number' => $order->receipt->number,
                'issued_at' => $order->receipt->issued_at,
            ] : null,
            'customer' => $order->customer ? [
                'name' => $order->customer->name,
                'email' => $order->customer->email,
            ] : null,
            'items' => $order->items->map(fn ($item): array => [
                'product_id' => $item->product_id,
                'name' => $item->product_name,
                'reference' => $item->product_reference,
                'quantity' => $item->quantity,
                'unit_price' => $item->unit_price,
                'subtotal' => $item->subtotal,
                'image_url' => self::resolverImagenItem($item),
                'product' => $item->product ? [
                    'id' => $item->product->id,
                    'image_url' => self::resolverImagenItem($item),
                ] : null,
                'technical_specs' => $item->product?->technical_specs ?? [],
                'features' => $item->product?->features ?? [],
            ])->all(),
        ];
    }
}
