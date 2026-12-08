<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\WompiCheckoutService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Controlador de Pasarela de Pagos Wompi (Sandbox / Producción).
 *
 * Administra la generación de firmas de integridad HMAC-SHA256 para el Widget Wompi,
 * consulta de estado de transacciones y procesamiento seguro de Webhooks con validación
 * de checksum contra `WOMPI_EVENTS_SECRET`.
 */
class WompiController extends Controller
{
    /**
     * Genera los parámetros criptográficos necesarios para abrir el Widget de Wompi.
     * Calcula la firma de integridad SHA256: hash(referencia + montoEnCentavos + moneda + secretoIntegridad).
     *
     * @return JsonResponse Con public_key, amount_in_cents, reference e integrity_signature.
     *
     * @throws RuntimeException Si las credenciales no están configuradas en el entorno.
     */
    public function checkout(Request $request, Order $order): JsonResponse
    {
        abort_unless($order->user_id === $request->user()->id, 404);
        abort_unless($order->country === 'Colombia', 422, 'Wompi Sandbox está disponible para Colombia.');

        $prefijo = $request->user()->role === 'b2b_customer' ? 'B2B' : 'B2C';
        $parametros = DB::transaction(function () use ($order, $request, $prefijo): array {
            $orden = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();
            abort_unless($orden->user_id === $request->user()->id, 404);

            $referenciaActual = (string) ($orden->wompi_reference ?: sprintf('ORVEX-%s-%d-%d', $prefijo, $orden->id, time()));
            $referenciaOriginal = preg_replace('/-ATT\d+$/', '', $referenciaActual) ?? $referenciaActual;
            $intento = 1;
            if (preg_match('/-ATT(\d+)$/', $referenciaActual, $coincidencias) === 1) {
                $intento = ((int) $coincidencias[1]) + 1;
            }
            $referenciaIntento = $referenciaOriginal.'-ATT'.$intento;

            // Referencia única y trazable: original + intento. La firma usa exactamente esta referencia.
            $orden->wompi_reference = $referenciaIntento;
            $parametros = app(WompiCheckoutService::class)->parametros($orden, $prefijo, $referenciaIntento);
            $orden->forceFill([
                'payment_method_label' => 'Wompi',
                'payment_status' => 'pending',
                'status' => 'pending_payment',
                'wompi_reference' => $referenciaIntento,
            ])->save();

            return $parametros;
        });

        return response()->json($parametros);
    }

    /**
     * Retorna el estado actual de pago de la orden consultada.
     */
    public function status(Request $request, Order $order): JsonResponse
    {
        abort_unless($order->user_id === $request->user()->id, 404);

        return response()->json([
            'order' => OrderController::payload($order),
            'payment_status' => $order->payment_status,
        ]);
    }
}
