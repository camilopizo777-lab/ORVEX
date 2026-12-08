<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Commission;
use App\Models\Order;
use App\Models\StoreComisionista;
use App\Models\StoreOrder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Panel ejecutivo del comisionista: métricas y ventas atribuidas sin datos personales. */
class CommissionerDashboardController extends Controller
{
    public function show(Request $request, string $slug = 'principal'): JsonResponse
    {
        $user = $request->user();
        if ($user->must_change_password) {
            throw ValidationException::withMessages([
                'password' => ['Debes cambiar tu contraseña temporal antes de consultar el panel.'],
            ]);
        }

        $assignment = $user->commissionerAssignment()->with('store')->first();
        abort_unless($assignment, 403, 'Tu cuenta no tiene una asignación de comisionista.');

        $store = $assignment->store;
        $esGlobal = $assignment->store_id === null;
        if ($esGlobal) {
            abort_unless($slug === 'principal' && $assignment->assignment_scope_key === 'orvex:principal', 403, 'Esta cuenta no tiene acceso a la tienda solicitada.');
        } else {
            abort_unless(
                $store?->status === 'active' && $store->approval_status === 'approved'
                    && $assignment->assignment_scope_key === 'store:'.$store->id,
                403,
                'No tienes una tienda activa asignada.',
            );
            abort_unless($store->slug === $slug, 403, 'Esta cuenta no tiene acceso a la tienda solicitada.');
        }
        $store = $esGlobal ? null : $store;

        $pais = $store?->country ?? $user->country ?? 'Colombia';
        $moneda = match ($pais) {
            'Venezuela' => 'VES', 'Ecuador', 'Panamá' => 'USD', default => 'COP',
        };
        $commissionRate = $store
            ? (float) (StoreComisionista::query()
                ->where('store_id', $store->id)
                ->where('user_id', $user->id)
                ->where('active_store_id', $store->id)
                ->where('status', 'active')
                ->value('commission_rate') ?? 5)
            : 5.0;

        // Solo las comisiones ya acreditadas por ventas pagadas forman saldo disponible.
        $comisionesQuery = Commission::query()
            ->where('commissioner_user_id', $user->id)
            ->where('status', 'earned')
            ->where('order_type', $esGlobal ? 'order' : 'store_order');
        if (! $esGlobal) {
            $comisionesQuery->whereIn('order_id', StoreOrder::query()
                ->select('id')
                ->where('store_id', $store->id)
                ->where('commissioner_user_id', $user->id));
        }
        $comisiones = (clone $comisionesQuery)->latest()->limit(50)->get();

        $totalesPorMoneda = [];
        $saleType = $esGlobal ? ['order', 'orders'] : ['store_order', 'store_orders'];
        foreach ([$saleType] as [$tipoOrden, $tablaOrdenes]) {
            $totales = DB::table('commissions')
                ->join($tablaOrdenes, "{$tablaOrdenes}.id", '=', 'commissions.order_id')
                ->where('commissions.commissioner_user_id', $user->id)
                ->where('commissions.status', 'earned')
                ->where('commissions.order_type', $tipoOrden)
                ->when(! $esGlobal, fn ($query) => $query->where("{$tablaOrdenes}.store_id", $store->id))
                ->groupBy("{$tablaOrdenes}.currency")
                ->select("{$tablaOrdenes}.currency as currency")
                ->selectRaw('SUM(commissions.sale_cents) as sales_cents')
                ->selectRaw('SUM(commissions.commission_cents) as commission_cents')
                ->selectRaw('AVG(commissions.rate_percent) as rate_percent')
                ->selectRaw('COUNT(*) as confirmed_orders')
                ->get();

            foreach ($totales as $total) {
                $codigoMoneda = (string) $total->currency;
                $totalesPorMoneda[$codigoMoneda] ??= [
                    'sales_cents' => 0,
                    'commission_cents' => 0,
                    'confirmed_orders' => 0,
                    'rate_weighted_sum' => 0.0,
                ];
                $totalesPorMoneda[$codigoMoneda]['sales_cents'] += (int) $total->sales_cents;
                $totalesPorMoneda[$codigoMoneda]['commission_cents'] += (int) $total->commission_cents;
                $totalesPorMoneda[$codigoMoneda]['confirmed_orders'] += (int) $total->confirmed_orders;
                $totalesPorMoneda[$codigoMoneda]['rate_weighted_sum'] +=
                    (float) $total->rate_percent * (int) $total->confirmed_orders;
            }
        }

        $ventasPorTipo = $esGlobal ? 'orders' : 'store_orders';
        $unidadesPorTipo = $esGlobal ? 'order_items' : 'store_order_items';
        $itemForeignKey = $esGlobal ? 'order_id' : 'store_order_id';
        $unidades = (int) DB::table('commissions')
            ->join($ventasPorTipo, "{$ventasPorTipo}.id", '=', 'commissions.order_id')
            ->join($unidadesPorTipo, "{$unidadesPorTipo}.{$itemForeignKey}", '=', "{$ventasPorTipo}.id")
            ->where('commissions.commissioner_user_id', $user->id)
            ->where('commissions.status', 'earned')
            ->where('commissions.order_type', $esGlobal ? 'order' : 'store_order')
            ->when(! $esGlobal, fn ($query) => $query->where("{$ventasPorTipo}.store_id", $store->id))
            ->sum("{$unidadesPorTipo}.quantity");
        $pedidos = (int) ($totalesPorMoneda[$moneda]['confirmed_orders'] ?? 0);
        $saleCents = (int) ($totalesPorMoneda[$moneda]['sales_cents'] ?? 0);

        $ordenes = Order::query()
            ->whereIn('id', $comisiones->where('order_type', 'order')->pluck('order_id'))
            ->get()
            ->keyBy('id');
        $ordenesTienda = StoreOrder::query()
            ->whereIn('id', $comisiones->where('order_type', 'store_order')->pluck('order_id'))
            ->get()
            ->keyBy('id');
        $ventas = $comisiones->map(function (Commission $comision) use ($ordenes, $ordenesTienda): array {
            $orden = match ($comision->order_type) {
                'order' => $ordenes->get($comision->order_id),
                'store_order' => $ordenesTienda->get($comision->order_id),
                default => null,
            };

            return [
                'reference' => $orden?->number ?? '#'.$comision->order_id,
                'fecha' => $comision->created_at?->toISOString(),
                'estado_pago' => $orden?->payment_status === 'paid' ? 'Pagado' : 'Pendiente',
                'monto_centavos' => (int) $comision->sale_cents,
                'comision_centavos' => (int) $comision->commission_cents,
                'moneda' => $orden?->currency ?? 'COP',
            ];
        })->values();

        $totalesMonetarios = collect($totalesPorMoneda);
        $comisionCents = (int) ($totalesPorMoneda[$moneda]['commission_cents'] ?? 0);
        $ventasCents = $saleCents;

        return response()->json([
            'store' => $store ? [
                'name' => $store->name, 'slug' => $store->slug, 'url' => '/'.$store->slug,
            ] : null,
            'is_global' => $esGlobal,
            'country' => $pais,
            'currency' => $moneda,
            'ref_code' => $user->ref_code,
            'referral_url' => $esGlobal
                ? url('/?ref='.$user->ref_code)
                : url('/'.$store->slug.'?ref='.$user->ref_code),
            'commission_rate_percent' => $commissionRate,
            'metrics' => [
                'confirmed_orders' => $pedidos,
                'units_sold' => $unidades,
                'sales_cents' => $ventasCents,
                'commission_cents' => $comisionCents,
            ],
            'sales' => $ventas,
            'sales_by_currency' => $totalesMonetarios->map(fn (array $totales, string $codigoMoneda): array => [
                'currency' => $codigoMoneda,
                'confirmed_orders' => $totales['confirmed_orders'],
                'units_sold' => $codigoMoneda === $moneda ? $unidades : 0,
                'sales_total' => $totales['sales_cents'] / 100,
                'commission_rate_percent' => $totales['confirmed_orders'] > 0
                    ? $totales['rate_weighted_sum'] / $totales['confirmed_orders']
                    : $commissionRate,
                'commission_total' => $totales['commission_cents'] / 100,
            ])->values()->all() ?: [[
                'currency' => $moneda,
                'confirmed_orders' => $pedidos,
                'units_sold' => $unidades,
                'sales_total' => $saleCents / 100,
                'commission_rate_percent' => $commissionRate,
                'commission_total' => $comisionCents / 100,
            ]],
            'notice' => 'Las comisiones se calculan al 5% sobre ventas pagadas atribuidas a tu única tienda. No se muestran datos personales de compradores.',
        ]);
    }
}
