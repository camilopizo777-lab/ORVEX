<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\GenerateInvoiceAndMail;
use App\Models\Store;
use App\Models\StoreCategory;
use App\Models\StoreInventory;
use App\Models\StoreInventoryMovement;
use App\Models\StoreOrder;
use App\Models\StorePaymentMethod;
use App\Models\UserActivityNotification;
use App\Services\CommissionService;
use App\Services\WompiCheckoutService;
use App\Support\DeliveryEstimate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class StoreCustomerOrderController extends Controller
{
    private const COUNTRIES = ['Colombia', 'Venezuela', 'Ecuador', 'Panamá'];

    private const CURRENCIES = [
        'Colombia' => 'COP',
        'Venezuela' => 'VES',
        'Ecuador' => 'USD',
        'Panamá' => 'USD',
    ];

    private const MANUAL_METHODS = ['bank_transfer', 'bank_deposit'];

    public function store(Request $request, string $slug): JsonResponse
    {
        $validated = $request->validate([
            'customer.name' => ['required', 'string', 'max:255'],
            'customer.email' => ['required', 'email:rfc', 'max:255'],
            'customer.phone' => ['required', 'string', 'max:40'],
            'country' => ['required', 'string', Rule::in(self::COUNTRIES)],
            'shipping_address.line1' => ['required', 'string', 'max:255'],
            'shipping_address.line2' => ['nullable', 'string', 'max:255'],
            'shipping_address.city' => ['required', 'string', 'max:120'],
            'shipping_address.region' => ['nullable', 'string', 'max:120'],
            'shipping_address.postal_code' => ['nullable', 'string', 'max:30'],
            'shipping_recipient' => ['nullable', 'string', 'max:120'],
            'shipping_phone' => ['nullable', 'string', 'max:40'],
            'shipping_department' => ['nullable', 'string', 'max:120'],
            'shipping_city' => ['nullable', 'string', 'max:120'],
            'shipping_address_text' => ['nullable', 'string', 'max:500'],
            'shipping_notes' => ['nullable', 'string', 'max:500'],
            'destination_dane_code' => ['nullable', 'string', 'size:8', 'regex:/^\d{8}$/'],
            'shipping_carrier_code' => ['nullable', 'string', 'max:40'],
            'shipping_carrier' => ['nullable', 'string', 'max:120'],
            'shipping_cost_cents' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'n99_quote_id' => ['nullable', 'string', 'max:120'],
            'payment_method_id' => ['nullable', 'integer', 'exists:store_payment_methods,id'],
            'pay_with_wompi' => ['nullable', 'boolean'],
            'channel' => ['nullable', 'string', Rule::in(['web', 'mobile_app'])],
            'ref_code' => ['nullable', 'string', 'max:24'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_id' => ['required', 'integer', 'distinct', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100'],
        ]);

        $paymentMethod = null;
        $order = DB::transaction(function () use ($validated, $slug, $request, &$paymentMethod): StoreOrder {
            $store = Store::query()
                ->where('slug', $slug)
                ->where('status', 'active')
                ->lockForUpdate()
                ->firstOrFail();

            $comisionista = app(CommissionService::class)->resolver($validated['ref_code'] ?? null, $store->id);

            $paymentMethod = null;
            if (isset($validated['payment_method_id'])) {
                $paymentMethod = StorePaymentMethod::query()
                    ->whereKey($validated['payment_method_id'])
                    ->where('store_id', $store->id)
                    ->where('country', $validated['country'])
                    ->where('enabled', true)
                    ->whereIn('method', $request->boolean('pay_with_wompi')
                        ? [...self::MANUAL_METHODS, 'wompi']
                        : self::MANUAL_METHODS)
                    ->first();

                if (! $paymentMethod && $request->boolean('pay_with_wompi') && $validated['country'] === 'Colombia') {
                    // Wompi Bancolombia es la pasarela oficial de ORVEX: si la tienda
                    // no configuró un método propio, usamos el global sin 422.
                    $paymentMethod = StorePaymentMethod::query()
                        ->whereNull('store_id')
                        ->where('country', 'Colombia')
                        ->where('method', 'wompi')
                        ->where('enabled', true)
                        ->first();
                }

                                if (! $paymentMethod && ! $request->boolean('pay_with_wompi')) {
                    // Fallback demo/transferencia: permitir metodo manual global solo cuando la tienda
                    // no configuro metodos manuales propios para ese pais (no permite saltar la config de otra tienda).
                    $storeHasManual = StorePaymentMethod::query()
                        ->where('store_id', $store->id)
                        ->where('country', $validated['country'])
                        ->where('enabled', true)
                        ->whereIn('method', self::MANUAL_METHODS)
                        ->exists();

                    if (! $storeHasManual) {
                        $paymentMethod = StorePaymentMethod::query()
                            ->whereNull('store_id')
                            ->whereKey($validated['payment_method_id'])
                            ->where('country', $validated['country'])
                            ->where('enabled', true)
                            ->whereIn('method', self::MANUAL_METHODS)
                            ->first();
                    }
                }

                if (! $paymentMethod) {
                    throw ValidationException::withMessages([
                        'payment_method_id' => ['El método de pago no está disponible para esta tienda y país.'],
                    ]);
                }
            }

            $requestedItems = collect($validated['items'])->keyBy('product_id');
            $inventory = StoreInventory::query()
                ->with('product')
                ->where('store_id', $store->id)
                ->whereIn('product_id', $requestedItems->keys())
                ->orderBy('product_id')
                ->lockForUpdate()
                ->get()
                ->keyBy('product_id');
            $lines = [];
            $subtotal = 0;

            foreach ($requestedItems as $productId => $requestedItem) {
                $stock = $inventory->get($productId);
                $product = $stock?->product;
                $quantity = $requestedItem['quantity'];
                $unitPrice = $stock?->retail_prices[$validated['country']] ?? null;

                if (! $stock || ! $product || ! $product->is_published || $product->is_demo) {
                    throw ValidationException::withMessages([
                        'items' => ['Uno o más productos ya no están disponibles en esta tienda.'],
                    ]);
                }

                if ($stock->stock < $quantity) {
                    throw ValidationException::withMessages([
                        'items' => ["Stock insuficiente para {$product->name}; disponible: {$stock->stock}."],
                    ]);
                }

                if (! is_int($unitPrice) || $unitPrice < 1) {
                    throw ValidationException::withMessages([
                        'items' => ["{$product->name} no tiene precio de venta configurado para {$validated['country']}."],
                    ]);
                }

                if ($unitPrice > intdiv(PHP_INT_MAX - $subtotal, $quantity)) {
                    throw ValidationException::withMessages([
                        'items' => ['El total del pedido supera el límite permitido.'],
                    ]);
                }

                $lineSubtotal = $unitPrice * $quantity;
                $subtotal += $lineSubtotal;
                $lines[] = [
                    'inventory' => $stock,
                    'product' => $product,
                    'quantity' => $quantity,
                    'unit_price' => $unitPrice,
                    'subtotal' => $lineSubtotal,
                ];
            }

            $costoEnvioCentavos = ! empty($validated['destination_dane_code'])
                ? (int) ($validated['shipping_cost_cents'] ?? 0)
                : 0;
            $total = $subtotal + $costoEnvioCentavos;

            $order = StoreOrder::create([
                'store_id' => $store->id,
                'user_id' => Auth::guard('sanctum')->user()?->role === 'customer'
                    ? Auth::guard('sanctum')->id()
                    : null,
                'commissioner_user_id' => $comisionista?->id,
                'ref_code' => $comisionista ? strtoupper(trim((string) $validated['ref_code'])) : null,
                'number' => 'ST-'.$store->id.'-'.now()->format('ymd').'-'.Str::upper(Str::random(6)),
                'tracking_token' => Str::random(48),
                'status' => $request->boolean('pay_with_wompi') ? 'pending_payment' : 'pending',
                'wompi_reference' => $request->boolean('pay_with_wompi')
                    ? sprintf('ORVEX-B2C-ST-%d-%d', random_int(1, 999999), time())
                    : null,
                'payment_status' => $paymentMethod ? 'pending' : 'por_cobrar',
                'reserved_until' => now()->addMinutes(30),
                'country' => $validated['country'],
                'currency' => self::CURRENCIES[$validated['country']],
                'channel' => $validated['channel'] ?? 'web',
                'payment_method' => $paymentMethod?->method ?? 'credito_orvex',
                'payment_method_label' => $paymentMethod?->label ?? 'Surtido a crédito · ORVEX coordina contigo',
                'payment_instructions' => $paymentMethod?->instructions
                    ?? 'Pedido registrado sin pago en este sitio. ORVEX preparará tu mercancía y te avisará cuando salga hacia tu bodega.',
                'customer_name' => $validated['customer']['name'],
                'customer_email' => $validated['customer']['email'],
                'customer_phone' => $validated['customer']['phone'],
                'shipping_address' => $validated['shipping_address'],
                'destination_city' => $validated['shipping_city'] ?? $validated['shipping_address']['city'],
                'destination_dane_code' => $validated['destination_dane_code'] ?? null,
                'shipping_carrier_code' => $validated['shipping_carrier_code'] ?? null,
                'shipping_carrier' => $validated['shipping_carrier'] ?? null,
                'shipping_cost_cents' => $costoEnvioCentavos,
                'n99_quote_id' => $validated['n99_quote_id'] ?? null,
                'shipping_recipient' => $validated['shipping_recipient'] ?? $validated['customer']['name'],
                'shipping_phone' => $validated['shipping_phone'] ?? $validated['customer']['phone'],
                'shipping_department' => $validated['shipping_department'] ?? ($validated['shipping_address']['region'] ?? null),
                'shipping_city' => $validated['shipping_city'] ?? $validated['shipping_address']['city'],
                'shipping_address_text' => $validated['shipping_address_text'] ?? $validated['shipping_address']['line1'],
                'shipping_notes' => $validated['shipping_notes'] ?? ($validated['shipping_address']['line2'] ?? null),
                'estimated_arrival' => DeliveryEstimate::para(
                    $validated['country'],
                    $validated['shipping_address']['city'],
                ),
                'subtotal' => $subtotal,
                'total' => $total,
            ]);

            foreach ($lines as $line) {
                $order->items()->create([
                    'product_id' => $line['product']->id,
                    'product_name' => $line['product']->name,
                    'product_reference' => $line['product']->reference,
                    'quantity' => $line['quantity'],
                    'unit_price' => $line['unit_price'],
                    'subtotal' => $line['subtotal'],
                ]);

                $stockBefore = $line['inventory']->stock;
                $line['inventory']->decrement('stock', $line['quantity']);
                StoreInventoryMovement::create([
                    'store_id' => $store->id,
                    'store_inventory_id' => $line['inventory']->id,
                    'product_id' => $line['product']->id,
                    'user_id' => $store->owner_user_id,
                    'store_order_id' => $order->id,
                    'type' => 'order_reserved',
                    'quantity_change' => -$line['quantity'],
                    'stock_before' => $stockBefore,
                    'stock_after' => $stockBefore - $line['quantity'],
                ]);
            }

            UserActivityNotification::create([
                'user_id' => $store->owner_user_id,
                'type' => 'store_order_received',
                'title' => 'Nuevo pedido en tu tienda',
                'body' => "El pedido {$order->number} por ".number_format((float) $order->total, 0, ',', '.')." {$order->currency} está pendiente de verificación de pago.",
                'data' => ['store_order_id' => $order->id, 'store_id' => $store->id],
            ]);

            $comisionistaId = $order->commissioner_user_id;
            if ($comisionistaId !== null) {
                UserActivityNotification::create([
                    'user_id' => $comisionistaId,
                    'type' => 'store_order_received',
                    'title' => 'Nuevo pedido en tu tienda asignada',
                    'body' => "El pedido {$order->number} por ".number_format((float) $order->total, 0, ',', '.')." {$order->currency} requiere tu seguimiento.",
                    'data' => ['store_order_id' => $order->id, 'store_id' => $store->id],
                ]);
            }

            $comprador = Auth::guard('sanctum')->user();
            if ($comprador?->role === 'customer') {
                UserActivityNotification::create([
                    'user_id' => $comprador->id,
                    'type' => 'store_order_confirmed',
                    'title' => "Tu compra en {$store->name} fue registrada",
                    'body' => "Tu pedido {$order->number} por ".number_format((float) $order->total, 0, ',', '.')." {$order->currency} fue recibido. Puedes seguir la ruta de tu entrega desde tu cuenta.",
                    'data' => ['store_order_id' => $order->id, 'tracking_token' => $order->tracking_token],
                ]);
            }

            return $order->load('items');
        });

        $wompi = $request->boolean('pay_with_wompi')
            ? app(WompiCheckoutService::class)->parametros($order, 'B2C')
            : null;
        if ($wompi) {
            $order->forceFill(['wompi_reference' => $wompi['reference']])->save();
        }

        return response()->json([
            'message' => $wompi
                ? 'Pedido listo para pagar con Wompi. El despacho se activa al aprobarse el pago.'
                : ($paymentMethod
                    ? 'Pedido recibido. El pago queda pendiente hasta que el dueño de la tienda lo verifique.'
                    : 'Pedido registrado sin pago en este sitio. ORVEX preparará tu mercancía y te avisará cuando salga hacia tu bodega.'),
            'order' => self::payload($order),
            'payment_instructions' => $order->payment_instructions,
            ...($wompi ? ['wompi_checkout' => $wompi] : []),
        ], 201);
    }

    /** Pedidos B2C que el cliente ordinario hizo en tiendas B2B. */
    public function mineForCustomer(Request $request): JsonResponse
    {
        $pedidos = StoreOrder::query()
            ->where('user_id', $request->user()->id)
            ->with(['store:id,name,slug', 'items'])
            ->latest()
            ->limit(100)
            ->get()
            ->map(fn (StoreOrder $order): array => [
                ...self::payload($order),
                'store_name' => $order->store?->name,
            ]);

        return response()->json(['orders' => $pedidos]);
    }

    public function summary(Request $request): JsonResponse
    {
        $store = $this->ownedStore($request);

        $inventory = $store->inventory()->get();
        $orders = $store->customerOrders()->latest()->limit(10)->get();

        return response()->json([
            'store' => ['id' => $store->id, 'name' => $store->name, 'slug' => $store->slug],
            'metrics' => [
                'productos' => $inventory->count(),
                'stock_total' => (int) $inventory->sum('stock'),
                'stock_bajo' => $inventory->filter(fn ($item) => (int) $item->stock <= 5)->count(),
                'pedidos_pendientes' => (int) $store->customerOrders()->where('status', 'pending')->count(),
                'pedidos_confirmados' => (int) $store->customerOrders()->where('status', 'confirmed')->count(),
                'ventas_confirmadas' => (int) $store->customerOrders()->where('status', 'confirmed')->sum('total'),
            ],
            'pedidos_recientes' => $orders->map(fn ($order) => [
                'id' => $order->id,
                'number' => $order->number,
                'status' => $order->status,
                'customer_name' => $order->customer_name,
                'total' => $order->total,
                'created_at' => $order->created_at?->toISOString(),
            ]),
        ]);
    }

    public function mine(Request $request): JsonResponse
    {
        $store = $this->ownedStore($request);

        return response()->json([
            'store' => [
                'id' => $store->id,
                'name' => $store->name,
                'slug' => $store->slug,
            ],
            'inventory' => $this->inventoryPayload($store),
            'payment_methods' => $store->paymentMethods()
                ->orderBy('country')
                ->orderBy('id')
                ->get()
                ->map(fn (StorePaymentMethod $method): array => self::paymentPayload($method)),
            'orders' => StoreOrder::query()
                ->with('items')
                ->where('store_id', $store->id)
                ->latest()
                ->limit(100)
                ->get()
                ->map(fn (StoreOrder $order): array => self::payload($order)),
        ]);
    }

    public function inventory(Request $request): JsonResponse
    {
        $store = $this->ownedStore($request);

        return response()->json([
            'store' => [
                'id' => $store->id,
                'name' => $store->name,
                'slug' => $store->slug,
            ],
            'inventory' => $this->inventoryPayload($store),
        ]);
    }

    public function updateStatus(Request $request, StoreOrder $order): JsonResponse
    {
        $validated = $request->validate([
            'action' => ['required', Rule::in(['confirm', 'reject'])],
        ]);

        $store = $this->ownedStore($request);
        $updated = DB::transaction(function () use ($request, $order, $store, $validated): StoreOrder {
            $lockedOrder = StoreOrder::query()
                ->where('store_id', $store->id)
                ->whereKey($order->id)
                ->lockForUpdate()
                ->with('items')
                ->firstOrFail();

            if ($lockedOrder->status !== 'pending') {
                abort(409, 'Este pedido ya fue procesado.');
            }

            if ($validated['action'] === 'reject') {
                foreach ($lockedOrder->items->sortBy('product_id') as $item) {
                    $inventory = StoreInventory::query()
                        ->where('store_id', $store->id)
                        ->where('product_id', $item->product_id)
                        ->lockForUpdate()
                        ->firstOrFail();
                    $stockBefore = $inventory->stock;
                    if ($stockBefore > 4294967295 - $item->quantity) {
                        throw ValidationException::withMessages([
                            'stock' => ['No se puede liberar el pedido porque el inventario alcanzaría el límite técnico permitido.'],
                        ]);
                    }
                    $inventory->increment('stock', $item->quantity);
                    StoreInventoryMovement::create([
                        'store_id' => $store->id,
                        'store_inventory_id' => $inventory->id,
                        'product_id' => $item->product_id,
                        'user_id' => $request->user()->id,
                        'store_order_id' => $lockedOrder->id,
                        'type' => 'order_released',
                        'quantity_change' => $item->quantity,
                        'stock_before' => $stockBefore,
                        'stock_after' => $stockBefore + $item->quantity,
                    ]);
                }
            }

            $confirmed = $validated['action'] === 'confirm';
            $lockedOrder->update([
                'status' => $confirmed ? 'confirmed' : 'rejected',
                'payment_status' => $confirmed ? 'verified_manually' : 'not_received',
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
                'confirmed_at' => $confirmed ? now() : null,
            ]);

            // El pago verificado manualmente tambiǸn acredita la comisiǹn del comisionista
            // asignado a ESTA tienda (idempotente: si luego llega el webhook Wompi no duplica).
            if ($confirmed) {
                app(CommissionService::class)->acreditar($lockedOrder);
            }

            // Factura de la tienda B2B en el mismo Object Storage, solo al confirmar.
            if ($confirmed && ! $lockedOrder->invoice_path) {
                $emitido = now();
                $numeroFactura = 'ORV-FAC-'.$emitido->format('Ymd').'-S'.str_pad((string) $lockedOrder->id, 6, '0', STR_PAD_LEFT);
                $snapshot = [
                    'document_type' => 'Factura ORVEX · Tienda '.$store->name,
                    'receipt_number' => $numeroFactura,
                    'order_number' => $lockedOrder->number,
                    'issued_at' => $emitido->toISOString(),
                    'status' => 'confirmed',
                    'payment_status' => 'Verificado por la tienda',
                    'payment_method' => $lockedOrder->payment_method_label,
                    'seller' => ['name' => $store->name],
                    'buyer' => [
                        'name' => $lockedOrder->customer_name,
                        'email' => $lockedOrder->customer_email,
                        'country' => $lockedOrder->country,
                        'address' => $lockedOrder->shipping_address['line1'] ?? '',
                        'city' => $lockedOrder->destination_city,
                    ],
                    'currency' => $lockedOrder->currency,
                    'subtotal' => $lockedOrder->subtotal,
                    'discount_total' => 0,
                    'tax_total' => null,
                    'total' => $lockedOrder->total,
                    'items' => $lockedOrder->items->map(fn ($item): array => [
                        'name' => $item->product_name,
                        'reference' => $item->product_reference,
                        'quantity' => $item->quantity,
                        'unit_price' => $item->unit_price,
                        'subtotal' => $item->subtotal,
                    ])->all(),
                    'legal_notice' => 'Comprobante comercial no fiscal. No es factura electrónica DIAN.',
                ];
                GenerateInvoiceAndMail::dispatch(
                    0,
                    $numeroFactura,
                    $snapshot,
                    $lockedOrder->customer_email,
                    $lockedOrder->id
                );
            }

            return $lockedOrder->fresh('items');
        });

        return response()->json([
            'message' => $validated['action'] === 'confirm'
                ? 'Pedido confirmado. El dueño declara que verificó el pago por fuera de ORVEX.'
                : 'Pedido rechazado y unidades devueltas al inventario de la tienda.',
            'order' => self::payload($updated),
        ]);
    }

    public function updatePrices(Request $request, int $productId): JsonResponse
    {
        $validated = $request->validate([
            'retail_prices' => ['required', 'array:Colombia,Venezuela,Ecuador,Panamá'],
            'retail_prices.Colombia' => ['nullable', 'integer', 'min:1', 'max:9000000000000000'],
            'retail_prices.Venezuela' => ['nullable', 'integer', 'min:1', 'max:9000000000000000'],
            'retail_prices.Ecuador' => ['nullable', 'integer', 'min:1', 'max:9000000000000000'],
            'retail_prices.Panamá' => ['nullable', 'integer', 'min:1', 'max:9000000000000000'],
        ]);
        $prices = array_filter(
            $validated['retail_prices'],
            fn ($price): bool => $price !== null,
        );

        if ($prices === []) {
            throw ValidationException::withMessages([
                'retail_prices' => ['Configura al menos un precio de venta.'],
            ]);
        }

        $inventory = StoreInventory::query()
            ->where('store_id', $this->ownedStore($request)->id)
            ->where('product_id', $productId)
            ->firstOrFail();
        $inventory->update(['retail_prices' => $prices]);

        return response()->json([
            'message' => 'Precios de venta guardados.',
            'retail_prices' => $inventory->fresh()->retail_prices,
        ]);
    }

    public function updateCategory(Request $request, int $productId): JsonResponse
    {
        $validated = $request->validate([
            'store_category_id' => ['nullable', 'integer', 'exists:store_categories,id'],
        ]);
        $store = $this->ownedStore($request);

        $inventory = StoreInventory::query()
            ->where('store_id', $store->id)
            ->where('product_id', $productId)
            ->firstOrFail();

        if ($validated['store_category_id'] !== null) {
            $pertenece = StoreCategory::query()
                ->where('id', $validated['store_category_id'])
                ->where('store_id', $store->id)
                ->exists();
            abort_unless($pertenece, 403, 'La categoría no pertenece a tu tienda.');
        }

        $inventory->update(['store_category_id' => $validated['store_category_id']]);

        return response()->json([
            'message' => 'Categoría del producto actualizada.',
            'store_category_id' => $inventory->fresh()->store_category_id,
        ]);
    }

    public function paymentMethods(Request $request): JsonResponse
    {
        return response()->json([
            'payment_methods' => $this->ownedStore($request)->paymentMethods()
                ->orderBy('country')
                ->orderBy('id')
                ->get()
                ->map(fn (StorePaymentMethod $method): array => self::paymentPayload($method)),
        ]);
    }

    public function savePaymentMethods(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'payment_methods' => ['present', 'array', 'max:20'],
            'payment_methods.*.country' => ['required', 'string', Rule::in(self::COUNTRIES)],
            'payment_methods.*.method' => ['required', 'string', Rule::in(self::MANUAL_METHODS)],
            'payment_methods.*.label' => ['required', 'string', 'max:100'],
            'payment_methods.*.instructions' => ['required', 'string', 'max:2000'],
            'payment_methods.*.enabled' => ['required', 'boolean'],
        ]);

        return $this->replacePaymentMethods(
            $this->ownedStore($request)->id,
            $validated['payment_methods'],
        );
    }

    /** Métodos oficiales de ORVEX para el cliente ordinario (público, solo habilitados). */
    public function publicPaymentMethods(): JsonResponse
    {
        return response()->json([
            'payment_methods' => StorePaymentMethod::query()
                ->whereNull('store_id')
                ->where('enabled', true)
                ->orderBy('country')
                ->orderBy('id')
                ->get()
                ->map(fn (StorePaymentMethod $method): array => self::paymentPayload($method)),
        ]);
    }

    public function platformPaymentMethods(Request $request): JsonResponse
    {
        if ($request->isMethod('get')) {
            return response()->json([
                'payment_methods' => StorePaymentMethod::query()
                    ->whereNull('store_id')
                    ->orderBy('country')
                    ->orderBy('id')
                    ->get()
                    ->map(fn (StorePaymentMethod $method): array => self::paymentPayload($method)),
            ]);
        }

        $validated = $request->validate([
            'payment_methods' => ['present', 'array', 'max:20'],
            'payment_methods.*.country' => ['required', 'string', Rule::in(self::COUNTRIES)],
            'payment_methods.*.method' => ['required', 'string', Rule::in(self::MANUAL_METHODS)],
            'payment_methods.*.label' => ['required', 'string', 'max:100'],
            'payment_methods.*.instructions' => ['required', 'string', 'max:2000'],
            'payment_methods.*.enabled' => ['required', 'boolean'],
        ]);

        return $this->replacePaymentMethods(null, $validated['payment_methods']);
    }

    private function replacePaymentMethods(?int $storeId, array $methods): JsonResponse
    {
        DB::transaction(function () use ($storeId, $methods): void {
            $query = StorePaymentMethod::query();
            $storeId === null ? $query->whereNull('store_id') : $query->where('store_id', $storeId);
            $query->delete();

            foreach ($methods as $method) {
                StorePaymentMethod::create([
                    ...$method,
                    'store_id' => $storeId,
                ]);
            }
        });

        $query = StorePaymentMethod::query();
        $storeId === null ? $query->whereNull('store_id') : $query->where('store_id', $storeId);

        return response()->json([
            'message' => 'Métodos de pago manual actualizados. Las pasarelas electrónicas aún no están integradas.',
            'payment_methods' => $query->orderBy('country')->orderBy('id')->get()
                ->map(fn (StorePaymentMethod $method): array => self::paymentPayload($method)),
        ]);
    }

    private function ownedStore(Request $request): Store
    {
        $store = Store::query()
            ->where('owner_user_id', $request->user()->id)
            ->where('status', 'active')
            ->first();

        abort_unless($store, 404, 'La cuenta todavía no tiene una tienda activa.');

        return $store;
    }

    /** @return array<int, array<string, mixed>> */
    private function inventoryPayload(Store $store): array
    {
        return StoreInventory::query()
            ->with('product:id,name,reference')
            ->where('store_id', $store->id)
            ->whereHas('product', fn ($query) => $query->where('is_demo', false))
            ->orderBy('id')
            ->get()
            ->map(fn (StoreInventory $inventory): array => [
                'id' => $inventory->product_id,
                'product_id' => $inventory->product_id,
                'store_category_id' => $inventory->store_category_id,
                'name' => $inventory->product->name,
                'reference' => $inventory->product->reference,
                'stock' => $inventory->stock,
                'retail_prices' => $inventory->retail_prices ?? [],
            ])
            ->values()
            ->all();
    }

    private static function paymentPayload(StorePaymentMethod $method): array
    {
        return [
            'id' => $method->id,
            'country' => $method->country,
            'method' => $method->method,
            'label' => $method->label,
            'instructions' => $method->instructions,
            'enabled' => $method->enabled,
        ];
    }

    private static function payload(StoreOrder $order): array
    {
        return [
            'id' => $order->id,
            'number' => $order->number,
            'tracking_token' => $order->tracking_token,
            'tracking_number' => $order->tracking_number,
            'invoice_url' => $order->invoice_url,
            'status' => $order->status,
            'payment_status' => $order->payment_status,
            'country' => $order->country,
            'currency' => $order->currency,
            'channel' => $order->channel,
            'payment_method' => $order->payment_method_label,
            'payment_instructions' => $order->payment_instructions,
            'customer' => [
                'name' => $order->customer_name,
                'email' => $order->customer_email,
                'phone' => $order->customer_phone,
            ],
            'shipping_address' => $order->shipping_address,
            'destination_city' => $order->destination_city,
            'estimated_arrival' => $order->estimated_arrival?->toISOString(),
            'destination' => DeliveryEstimate::coordenadas($order->country, $order->destination_city),
            'origin' => DeliveryEstimate::coordenadas($order->country),
            'subtotal' => $order->subtotal,
            'total' => $order->total,
            'created_at' => $order->created_at,
            'items' => $order->items->map(fn ($item): array => [
                'product_id' => $item->product_id,
                'name' => $item->product_name,
                'reference' => $item->product_reference,
                'quantity' => $item->quantity,
                'unit_price' => $item->unit_price,
                'subtotal' => $item->subtotal,
            ])->all(),
        ];
    }
}
