<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\UserActivityNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Centro de notificaciones unificado: marcar leída nunca elimina; purga es explícita. */
class NotificationController extends Controller
{
    /** Mapa tipo => [categoría, ícono, módulo destino]. */
    private const TIPOS = [
        'b2b_order_pending_dispatch' => ['order', 'orders', 'dispatch'],
        'b2b_order_pending' => ['order', 'orders', 'orders'],
        'b2b_order_confirmed' => ['order', 'orders', 'orders'],
        'store_order_received' => ['order', 'orders', 'store-owner'],
        'store_order_confirmed' => ['payment', 'credit-card', 'store-owner'],
        'store_order_paid' => ['payment', 'credit-card', 'store-owner'],
        'payment_approved' => ['payment', 'credit-card', 'orders'],
        'wompi_payment_approved' => ['payment', 'credit-card', 'orders'],
        'shipping_guide_created' => ['shipping', 'truck', 'dispatch'],
        'shipping_dispatched' => ['shipping', 'truck', 'orders'],
        'shipping_delivered' => ['shipping', 'truck', 'orders'],
        'quote_requested' => ['quote', 'file-text', 'quotes'],
        'quote_ready' => ['quote', 'file-text', 'quotes'],
        'credit_approved' => ['credit', 'landmark', 'cartera'],
        'credit_used' => ['credit', 'landmark', 'cartera'],
        'commission_earned' => ['commission', 'wallet', 'comisionista'],
        'commission_paid' => ['commission', 'wallet', 'comisionista'],
        'low_stock' => ['system', 'alert-triangle', 'inventory'],
    ];

    public function index(Request $request): JsonResponse
    {
        $notificaciones = UserActivityNotification::query()
            ->where('user_id', $request->user()->id)
            ->latest()
            ->limit(100)
            ->get()
            ->map(fn (UserActivityNotification $n): array => $this->formatear($n))
            ->values();

        $todas = UserActivityNotification::query()->where('user_id', $request->user()->id);
        $noLeidas = (clone $todas)->whereNull('read_at')->count();
        $leidas = (clone $todas)->whereNotNull('read_at')->count();

        return response()->json([
            'unread_count' => $noLeidas,
            'read_count' => $leidas,
            'notifications' => $notificaciones,
        ]);
    }

    /** Marca una como leída SIN eliminarla. */
    public function read(Request $request, UserActivityNotification $notification): JsonResponse
    {
        abort_unless($notification->user_id === $request->user()->id, 404);
        if (! $notification->read_at) {
            $notification->forceFill(['read_at' => now()])->save();
        }

        return response()->json([
            'notification' => $this->formatear($notification->fresh()),
            'unread_count' => $this->contarNoLeidas($request),
        ]);
    }

    /** Marca todas como leídas SIN eliminarlas. */
    public function readAll(Request $request): JsonResponse
    {
        $actualizadas = UserActivityNotification::query()
            ->where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json([
            'message' => 'Notificaciones marcadas como leídas.',
            'updated' => $actualizadas,
            'unread_count' => 0,
            'read_count' => $this->contarLeidas($request),
        ]);
    }

    /** Purga manual: elimina SOLO leídas del usuario autenticado. */
    public function purgeRead(Request $request): JsonResponse
    {
        $eliminadas = UserActivityNotification::query()
            ->where('user_id', $request->user()->id)
            ->whereNotNull('read_at')
            ->delete();

        return response()->json([
            'message' => "Se vaciaron {$eliminadas} notificaciones leídas.",
            'deleted' => $eliminadas,
            'unread_count' => $this->contarNoLeidas($request),
            'read_count' => 0,
        ]);
    }

    /** @return array<string, mixed> */
    private function formatear(UserActivityNotification $notificacion): array
    {
        $tipo = (string) $notificacion->type;
        [$categoria, $icono, $modulo] = self::TIPOS[$tipo] ?? ['system', 'bell', 'dashboard'];
        $datos = is_array($notificacion->data) ? $notificacion->data : [];
        $referencia = (string) ($datos['reference'] ?? $datos['order_number'] ?? $datos['quote_number'] ?? $datos['tracking_number'] ?? '');
        if ($referencia === '' && preg_match('/\b(ORV|ST|COT|99E)-[A-Z0-9-]+\b/', (string) $notificacion->body, $coincidencia)) {
            $referencia = $coincidencia[0];
        }

        $cuerpo = trim((string) $notificacion->body);
        $lineas = preg_split('/\R+/u', $cuerpo) ?: [];
        $resumen = trim($lineas[0] ?? $cuerpo);
        if (mb_strlen($resumen) > 120) {
            $resumen = mb_substr($resumen, 0, 117).'…';
        }

        return [
            'id' => $notificacion->id,
            'category' => $categoria,
            'icon' => $icono,
            'type' => $tipo,
            'title' => (string) $notificacion->title,
            'body' => $cuerpo,
            'summary' => $resumen,
            'reference_code' => $referencia !== '' ? $referencia : null,
            'data' => $datos,
            'action_url' => $datos['action_url'] ?? null,
            'target_module' => $datos['target_module'] ?? $modulo,
            'is_read' => $notificacion->read_at !== null,
            'read_at' => $notificacion->read_at?->toISOString(),
            'created_at' => $notificacion->created_at?->toISOString(),
            'time_ago' => $notificacion->created_at?->diffForHumans() ?? '',
        ];
    }

    private function contarNoLeidas(Request $request): int
    {
        return (int) UserActivityNotification::query()
            ->where('user_id', $request->user()->id)->whereNull('read_at')->count();
    }

    private function contarLeidas(Request $request): int
    {
        return (int) UserActivityNotification::query()
            ->where('user_id', $request->user()->id)->whereNotNull('read_at')->count();
    }
}
