<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Checkouts sandbox 100% locales (sin dominios externos ni cambios de CSP).
 * EC/PA: checkout internacional USD (Stripe/PayPal demo).
 * VE: pago en VES / USD por Zelle o Pago Móvil verificado con referencia.
 */
class LocalPaymentController extends Controller
{
    private const METODOS = [
        'Ecuador' => ['USD', 'PayPal Sandbox (demo)'],
        'Panamá' => ['USD', 'Stripe Sandbox (demo)'],
        'Venezuela' => ['VES', 'Zelle / Pago Móvil (verificación manual)'],
    ];

    public function checkout(Request $request, Order $order): JsonResponse
    {
        abort_unless($order->user_id === $request->user()->id, 404);
        $metodo = self::METODOS[$order->country] ?? null;
        if (! $metodo) {
            throw ValidationException::withMessages([
                'country' => ['Este país usa Wompi Sandbox; usa el checkout de Wompi.'],
            ]);
        }

        $validado = $request->validate([
            'provider' => ['required', 'string', Rule::in(['paypal', 'stripe', 'zelle', 'pago_movil'])],
            'reference' => ['nullable', 'string', 'max:80'],
        ]);

        $referencia = $validado['reference'] ?? 'ORVEX-'.Str::upper(Str::random(10));
        $orden = DB::transaction(fn () => tap(Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail(), function (Order $o) use ($validado, $metodo, $referencia): void {
            $o->forceFill([
                'payment_method_label' => $validado['provider'].' · '.$metodo[1],
                'payment_status' => 'pendiente_verificacion',
                'wompi_reference' => $referencia,
            ])->save();
        }));

        return response()->json([
            'order' => OrderController::payload($orden),
            'provider' => $validado['provider'],
            'currency' => $metodo[0],
            'amount' => $orden->total,
            'reference' => $referencia,
            'instructions' => $metodo[1],
            'sandbox' => true,
        ]);
    }

    public function confirmar(Request $request, Order $order): JsonResponse
    {
        abort_unless($order->user_id === $request->user()->id, 404);
        $validado = $request->validate([
            'reference' => ['required', 'string', 'max:80'],
            'approved' => ['required', 'boolean'],
        ]);

        $orden = DB::transaction(function () use ($order, $validado): Order {
            $bloqueada = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();
            $bloqueada->update([
                'payment_status' => $validado['approved'] ? 'aprobado' : 'rechazado',
                'status' => $validado['approved'] ? 'confirmed' : 'pending',
            ]);

            return $bloqueada;
        });

        // La factura ORVEX la genera el flujo de confirmación/entrega existente.

        return response()->json([
            'message' => $validado['approved'] ? 'Pago verificado. Tu factura está en camino.' : 'Pago no verificado.',
            'order' => OrderController::payload($orden),
        ]);
    }
}
