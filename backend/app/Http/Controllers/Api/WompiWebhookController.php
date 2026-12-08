<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\GenerateInvoiceAndMail;
use App\Models\Order;
use App\Models\StoreOrder;
use App\Services\AdminAlertService;
use App\Services\CommissionService;
use App\Services\CorporateEmailService;
use App\Services\SurtirInventarioB2B;
use App\Services\WompiCheckoutService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Webhook oficial Wompi + verificación activa (AI-WOMPI-2.0). */
class WompiWebhookController extends Controller
{
    public function webhook(Request $request): JsonResponse
    {
        $payload = $request->all();
        $data = $request->input('data.transaction', []);
        $reference = $data['reference'] ?? null;
        $transactionId = $data['id'] ?? null;
        $status = strtolower((string) ($data['status'] ?? ''));
        $eventsSecret = (string) config('services.wompi.events_secret');

        $checksum = (string) ($request->header('X-Event-Checksum') ?: data_get($payload, 'signature.checksum', ''));
        $cadena = '';
        foreach ((array) data_get($payload, 'signature.properties', []) as $property) {
            $cadena .= (string) data_get($payload, $property, '');
        }
        $cadena .= (string) data_get($payload, 'timestamp', '').$eventsSecret;

        if (! $reference || ! $transactionId || ! in_array($status, ['approved', 'declined', 'voided', 'error'], true)
            || $eventsSecret === '' || $checksum === '' || ! hash_equals(hash('sha256', $cadena), strtolower($checksum))) {
            return response()->json(['message' => 'Evento Wompi inválido.'], 401);
        }

        $orden = $this->ordenPorReferenciaWompi((string) $reference);
        $tipo = $orden instanceof Order ? 'orden' : 'store_order';
        if (! $orden) {
            return response()->json(['message' => 'Pedido no encontrado.'], 404);
        }

        $montoCentavos = (int) round(((float) $orden->total) * 100);
        if (! isset($data['amount_in_cents']) || (int) $data['amount_in_cents'] !== $montoCentavos) {
            return response()->json(['message' => 'El monto del evento no coincide con el pedido.'], 422);
        }
        if (! isset($data['currency']) || (string) $data['currency'] !== (string) $orden->currency) {
            return response()->json(['message' => 'La moneda del evento no coincide con el pedido.'], 422);
        }

        $repetido = $orden->wompi_transaction_id === $transactionId
            && in_array($orden->payment_status, ['approved', 'paid', 'declined', 'voided', 'error', 'failed'], true);
        // Un evento adverso nunca revierte un pago ya aprobado.
        if ($status !== 'approved' && in_array($orden->payment_status, ['approved', 'paid'], true)) {
            return response()->json(['received' => true, 'duplicate' => true]);
        }

        $aprobado = $status === 'approved';
        if ($aprobado) {
            $resultado = $this->aprobarPago(
                $orden,
                (string) $transactionId,
                strtoupper((string) ($data['payment_method_type'] ?? '')),
            );
            $orden = $resultado['order'];
        } else {
            $failed = $this->marcarPagoFallido(
                $orden,
                (string) $transactionId,
                strtoupper((string) ($data['payment_method_type'] ?? '')),
            );
            if (! $failed) {
                return response()->json(['received' => true, 'duplicate' => true]);
            }
            $resultado = ['newly_paid' => false, 'send_confirmation' => false];
        }

        if ($aprobado && $resultado['send_confirmation']) {
            try {
                app(CorporateEmailService::class)->pedidoPagado($orden);
            } catch (\Throwable $exception) {
                $orden->forceFill(['payment_confirmation_sent_at' => null])->save();
                throw $exception;
            }
        }
        if ($aprobado && $resultado['send_commissioner_notice']) {
            $this->enviarAvisoComisionista($orden);
        }

        if ($aprobado && $resultado['newly_paid']) {
            app(AdminAlertService::class)->enviar(
                'pago_wompi_aprobado',
                $orden->number,
                ['Tipo' => $tipo, 'Transacción' => $transactionId, 'Total' => $orden->total.' '.$orden->currency],
            );
            $this->emitirFacturaSiCorresponde($orden);
        }

        $respuesta = ['received' => true, 'status' => $orden->fresh()->payment_status];
        if ($repetido) {
            $respuesta['duplicate'] = true;
        }

        return response()->json($respuesta);
    }

    /**
     * Verificación financiera estricta: el frontend envía el ID real devuelto
     * por el widget; el backend lo valida contra la API de Wompi comprobando
     * status APPROVED, reference y monto/moneda de la orden antes de finalizar
     * el pago y sus comisiones de forma idempotente.
     */
    public function verifyTransaction(Request $request): JsonResponse
    {
        $validado = $request->validate([
            'transaction_id' => ['required', 'string', 'max:120'],
            'reference' => ['required', 'string', 'max:120'],
            'amount_in_cents' => ['required', 'integer', 'min:1'],
            'currency' => ['required', 'string', 'size:3'],
        ]);

        $transaccion = app(WompiCheckoutService::class)->verificarPorId($validado['transaction_id']);
        if (! $transaccion) {
            return response()->json([
                'message' => 'No fue posible verificar la transacción con Wompi.',
            ], 502);
        }

        $estado = strtolower((string) ($transaccion['status'] ?? ''));
        $idReal = (string) ($transaccion['id'] ?? '');
        $referenceReal = (string) ($transaccion['reference'] ?? '');
        $montoReal = (int) ($transaccion['amount_in_cents'] ?? -1);
        $monedaReal = strtoupper((string) ($transaccion['currency'] ?? ''));
        $orden = $this->ordenPorReferenciaWompi($referenceReal);
        $montoEsperado = $orden ? (int) round(((float) $orden->total) * 100) : -1;
        $monedaEsperada = $orden ? strtoupper((string) $orden->currency) : '';

        // Conciliar siempre contra la orden, no solo contra los valores enviados por el frontend.
        // La referencia puede ser la original o cualquier intento `-ATT{n}` reconocido en la orden.
        if ($estado !== 'approved'
            || $orden === null
            || $idReal !== $validado['transaction_id']
            || $referenceReal !== $validado['reference']
            || $montoReal !== (int) $validado['amount_in_cents']
            || $montoReal !== $montoEsperado
            || $monedaReal !== strtoupper($validado['currency'])
            || $monedaReal !== $monedaEsperada) {
            return response()->json([
                'message' => 'La transacción no coincide con el pedido o no fue aprobada por Wompi.',
                'status' => $estado,
            ], 422);
        }

        $resultado = $this->aprobarPago(
            $orden,
            $idReal,
            strtoupper((string) ($transaccion['payment_method_type'] ?? '')),
        );
        $orden = $resultado['order'];
        if ($resultado['send_confirmation']) {
            try {
                app(CorporateEmailService::class)->pedidoPagado($orden);
            } catch (\Throwable $exception) {
                $orden->forceFill(['payment_confirmation_sent_at' => null])->save();
                throw $exception;
            }
        }
        if ($resultado['send_commissioner_notice']) {
            $this->enviarAvisoComisionista($orden);
        }
        if ($resultado['newly_paid']) {
            app(AdminAlertService::class)->enviar(
                'pago_wompi_aprobado',
                $orden->number,
                ['Tipo' => $orden instanceof Order ? 'orden' : 'store_order', 'Transacción' => $idReal, 'Total' => $orden->total.' '.$orden->currency],
            );
            $this->emitirFacturaSiCorresponde($orden);
        }

        return response()->json([
            'status' => 'APPROVED',
            'transaction_id' => $idReal,
            'reference' => $referenceReal,
            'amount_in_cents' => $montoReal,
            'currency' => $monedaReal,
            'payment_method_type' => $transaccion['payment_method_type'] ?? null,
        ]);
    }

    /** Verificación activa tras redirect_url (respaldo si el webhook tarda). */
    public function verify(Request $request, string $reference): JsonResponse
    {
        $transaccion = app(WompiCheckoutService::class)->verificar($reference);
        if (! $transaccion) {
            return response()->json(['message' => 'No fue posible verificar la transacción.'], 502);
        }

        $estado = strtolower((string) ($transaccion['status'] ?? ''));
        $referenciaReal = (string) ($transaccion['reference'] ?? $reference);
        $orden = $this->ordenPorReferenciaWompi($referenciaReal);
        if (! $orden) {
            return response()->json(['message' => 'Pedido no encontrado.'], 404);
        }

        if ($estado === 'approved') {
            if ((string) ($transaccion['reference'] ?? '') !== $reference
                || (int) ($transaccion['amount_in_cents'] ?? -1) !== (int) round(((float) $orden->total) * 100)
                || strtoupper((string) ($transaccion['currency'] ?? '')) !== strtoupper((string) $orden->currency)) {
                return response()->json(['message' => 'La transacción no coincide con el pedido.'], 422);
            }
            $resultado = $this->aprobarPago(
                $orden,
                (string) ($transaccion['id'] ?? ''),
                strtoupper((string) ($transaccion['payment_method_type'] ?? '')),
            );
            $orden = $resultado['order'];
            if ($resultado['send_confirmation']) {
                try {
                    app(CorporateEmailService::class)->pedidoPagado($orden);
                } catch (\Throwable $exception) {
                    $orden->forceFill(['payment_confirmation_sent_at' => null])->save();
                    throw $exception;
                }
            }
            if ($resultado['send_commissioner_notice']) {
                $this->enviarAvisoComisionista($orden);
            }
            if ($resultado['newly_paid']) {
                app(AdminAlertService::class)->enviar(
                    'pago_wompi_aprobado',
                    $orden->number,
                    ['Tipo' => $orden instanceof Order ? 'orden' : 'store_order', 'Transacción' => $transaccion['id'] ?? '', 'Total' => $orden->total.' '.$orden->currency],
                );
                $this->emitirFacturaSiCorresponde($orden);
            }
        }

        return response()->json([
            'status' => $estado,
            'transaction_id' => $transaccion['id'] ?? null,
            'payment_method_type' => $transaccion['payment_method_type'] ?? null,
            'order' => ['number' => $orden->number, 'payment_status' => $orden->fresh()->payment_status],
        ]);
    }

    /**
     * La fila del pedido es el punto de serialización para webhook y verificación.
     * La comisión y la marca del correo quedan protegidas ante confirmaciones repetidas.
     *
     * @return array{order: Order|StoreOrder, newly_paid: bool, send_confirmation: bool, send_commissioner_notice: bool}
     */
    private function aprobarPago(Order|StoreOrder $order, string $transactionId, string $paymentMethodType): array
    {
        $model = $order instanceof Order ? Order::class : StoreOrder::class;

        return DB::transaction(function () use ($model, $order, $transactionId, $paymentMethodType): array {
            /** @var Order|StoreOrder $locked */
            $locked = $model::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();
            $newlyPaid = ! in_array($locked->payment_status, ['paid', 'approved'], true);
            if ($newlyPaid) {
                $locked->forceFill([
                    'wompi_transaction_id' => $transactionId,
                    'payment_status' => 'paid',
                    'payment_method_type' => $paymentMethodType,
                    'paid_at' => now(),
                    'status' => 'paid',
                ])->save();
                app(CommissionService::class)->acreditar($locked);
            }
            if ($locked instanceof Order && $locked->customer?->role === 'b2b_customer') {
                app(SurtirInventarioB2B::class)->ejecutar($locked);
            }

            $sendConfirmation = $locked->payment_confirmation_sent_at === null;
            if ($sendConfirmation) {
                $locked->forceFill(['payment_confirmation_sent_at' => now()])->save();
            }

            $sendCommissionerNotice = $locked->commissioner_user_id !== null
                && $locked->commissioner_sale_email_sent_at === null;
            if ($sendCommissionerNotice) {
                $locked->forceFill(['commissioner_sale_email_sent_at' => now()])->save();
            }

            if ($locked instanceof Order) {
                $locked->loadMissing(['customer', 'items', 'receipt']);
            } else {
                $locked->loadMissing(['store', 'items']);
            }

            return [
                'order' => $locked,
                'newly_paid' => $newlyPaid,
                'send_confirmation' => $sendConfirmation,
                'send_commissioner_notice' => $sendCommissionerNotice,
            ];
        });
    }

    private function enviarAvisoComisionista(Order|StoreOrder $order): void
    {
        $commissioner = $order->commissioner;
        $store = $order instanceof StoreOrder ? $order->store : null;
        if (! $commissioner) {
            $order->forceFill(['commissioner_sale_email_sent_at' => null])->save();

            return;
        }

        try {
            app(CorporateEmailService::class)->comisionistaVentaPagada($commissioner, $order, $store);
        } catch (\Throwable $exception) {
            $order->forceFill(['commissioner_sale_email_sent_at' => null])->save();
            throw $exception;
        }
    }

    private function marcarPagoFallido(Order|StoreOrder $order, string $transactionId, string $paymentMethodType): bool
    {
        $model = $order instanceof Order ? Order::class : StoreOrder::class;

        return DB::transaction(function () use ($model, $order, $transactionId, $paymentMethodType): bool {
            /** @var Order|StoreOrder $locked */
            $locked = $model::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();
            if (in_array($locked->payment_status, ['paid', 'approved'], true)
                || ($locked->wompi_transaction_id === $transactionId
                    && in_array($locked->payment_status, ['declined', 'voided', 'error', 'failed'], true))) {
                return false;
            }

            $locked->forceFill([
                'wompi_transaction_id' => $transactionId,
                'payment_status' => 'failed',
                'payment_method_type' => $paymentMethodType,
            ])->save();

            return true;
        });
    }

    /** Referencia original, intento exacto o último intento `-ATT{n}` persistido. */
    private function ordenPorReferenciaWompi(string $reference): Order|StoreOrder|null
    {
        if ($reference === '') {
            return null;
        }
        $base = preg_replace('/-ATT\d+$/', '', $reference) ?? $reference;

        return Order::query()->where('wompi_reference', $reference)->first()
            ?? Order::query()->where('wompi_reference', $base)->first()
            ?? Order::query()->where('wompi_reference', 'like', $base.'-ATT%')->first()
            ?? StoreOrder::query()->where('wompi_reference', $reference)->first()
            ?? StoreOrder::query()->where('wompi_reference', $base)->first()
            ?? StoreOrder::query()->where('wompi_reference', 'like', $base.'-ATT%')->first();
    }

    private function emitirFacturaSiCorresponde(Order|StoreOrder $orden): void
    {
        if (! $orden instanceof Order || $orden->customer?->role !== 'customer' || $orden->receipt) {
            return;
        }
        $emitido = now();
        $numero = 'ORV-FAC-'.$emitido->format('Ymd').'-'.str_pad((string) $orden->id, 6, '0', STR_PAD_LEFT);
        $shippingTotal = (int) ($orden->shipping_cost_cents ?? 0) > 0
            ? (int) round(((int) $orden->shipping_cost_cents) / 100)
            : (int) ($orden->shipping_total ?? 0);
        $subtotalItems = (int) $orden->items->sum('subtotal');
        $direccion = $orden->shipping_address['line1'] ?? $orden->shipping_address_text ?? $orden->customer->address;
        $ciudad = $orden->destination_city ?? $orden->customer->city;
        GenerateInvoiceAndMail::dispatch($orden->id, $numero, [
            'document_type' => 'Factura ORVEX',
            'receipt_number' => $numero,
            'order_number' => $orden->number,
            'issued_at' => $emitido->toISOString(),
            'status' => 'confirmed',
            'payment_status' => 'Aprobado por Wompi',
            'payment_verified' => true,
            'payment_method' => 'Wompi',
            'wompi_transaction_id' => $orden->wompi_transaction_id,
            'payment_reference' => $orden->wompi_reference,
            'seller' => ['name' => 'ORVEX Marketplace B2B', 'email' => config('mail.from.address')],
            'buyer' => [
                'name' => $orden->customer->name,
                'email' => $orden->customer->email,
                'country' => $orden->country,
                'phone' => $orden->customer->phone,
                'address' => $direccion,
                'city' => $ciudad,
            ],
            'delivery' => [
                'address' => $direccion,
                'city' => $ciudad,
                'country' => $orden->country,
                'notes' => $orden->shipping_address['notes'] ?? null,
            ],
            'shipping_total' => $shippingTotal,
            'subtotal' => $subtotalItems > 0 ? $subtotalItems : (int) $orden->total - $shippingTotal,
            'discount_total' => 0,
            'tax_total' => null,
            'total' => (int) $orden->total,
            'currency' => $orden->currency,
            'items' => $orden->items->map(fn ($i) => [
                'name' => $i->product_name,
                'reference' => $i->product_reference ?? '',
                'quantity' => $i->quantity,
                'unit_price' => $i->unit_price,
                'subtotal' => $i->subtotal,
            ])->all(),
            'legal_notice' => 'Comprobante comercial no fiscal. No es factura electrónica DIAN.',
            'email_sent_to' => $orden->customer->email,
        ], $orden->customer->email);
    }
}
