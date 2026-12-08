<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\StoreOrder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Webhook oficial 99Envíos (Sección 13.3): firma v1= HMAC-SHA256 sobre el body crudo. */
class N99EnviosWebhookController extends Controller
{
    private const ESTADOS = [
        'label_created', 'guide_generated', 'picked_up', 'in_transit',
        'out_for_delivery', 'delivered', 'failed', 'returned',
    ];

    public function handle(Request $request): JsonResponse
    {
        $raw = $request->getContent();
        $ts = (string) $request->header('X-Webhook-Timestamp', '');
        $firma = (string) $request->header('X-Webhook-Signature', '');
        $secreto = (string) config('services.n99_envios.hmac_secret');

        if ($secreto === '' || $ts === '' || $firma === '') {
            return response()->json(['message' => 'Firma de webhook inválida.'], 401);
        }

        $esperada = 'v1='.hash_hmac('sha256', "99envios.webhook.v1.{$ts}.{$raw}", $secreto);
        if (! hash_equals($esperada, $firma)) {
            return response()->json(['message' => 'Firma de webhook inválida.'], 401);
        }
        // Ventana de 5 minutos para evitar replay.
        if (abs(time() - (int) $ts) > 300) {
            return response()->json(['message' => 'Webhook expirado.'], 401);
        }

        $datos = json_decode($raw, true);
        if (! is_array($datos)) {
            return response()->json(['message' => 'Cuerpo inválido.'], 422);
        }

        $tracking = (string) ($datos['tracking_number'] ?? $datos['guide_number'] ?? '');
        $estado = (string) ($datos['status'] ?? $datos['shipping_status'] ?? '');
        if ($tracking === '' || ! in_array($estado, self::ESTADOS, true)) {
            return response()->json(['message' => 'Evento de tracking no válido.'], 422);
        }

        $resultado = DB::transaction(function () use ($tracking, $estado): array {
            $orden = Order::query()->where('tracking_number', $tracking)->lockForUpdate()->first();
            $modelo = Order::class;
            if (! $orden) {
                $orden = StoreOrder::query()->where('tracking_number', $tracking)->lockForUpdate()->first();
                $modelo = StoreOrder::class;
            }
            if (! $orden) {
                return ['not_found' => true];
            }

            // Idempotente: el mismo estado ya aplicado no duplica cambios.
            if ($orden->shipping_provider_status === $estado) {
                return ['duplicate' => true, 'status' => $estado];
            }

            $cambios = ['shipping_provider_status' => $estado];
            if ($estado === 'in_transit' || $estado === 'out_for_delivery') {
                $cambios['shipping_status'] = 'en_transito';
            } elseif ($estado === 'delivered') {
                $cambios['shipping_status'] = 'entregado';
            } elseif ($estado === 'failed' || $estado === 'returned') {
                $cambios['shipping_status'] = 'en_bodega';
            }
            $orden->forceFill($cambios)->save();

            return ['duplicate' => false, 'status' => $estado, 'model' => $modelo];
        });

        if (($resultado['not_found'] ?? false) === true) {
            return response()->json(['message' => 'Guía no encontrada.'], 404);
        }

        return response()->json([
            'received' => true,
            'duplicate' => $resultado['duplicate'],
            'status' => $resultado['status'],
        ]);
    }
}
