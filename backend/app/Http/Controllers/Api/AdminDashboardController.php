<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Order;
use App\Models\Product;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use App\Models\ProductStockMovement;

/**
 * Controlador del Centro de Mando Administrativo.
 * 
 * Agrega y presenta los indicadores clave de desempeño (KPIs),
 * análisis de ventas por mercado internacional de los últimos 12 meses
 * y el estado consolidado del inventario central.
 */
class AdminDashboardController extends Controller
{
    private const PAISES_ORVEX = ['Colombia', 'Venezuela', 'Ecuador', 'Panamá'];

    public function activity(): JsonResponse
    {
        $logs = ActivityLog::query()
            ->with('user:id,name,email')
            ->latest()
            ->limit(100)
            ->get()
            ->map(fn (ActivityLog $log): array => [
                'id' => $log->id,
                'user' => $log->user ? ['name' => $log->user->name, 'email' => $log->user->email] : null,
                'action' => $log->action,
                'route' => $log->route,
                'ip' => $log->ip,
                'status' => $log->metadata['status'] ?? null,
                'created_at' => $log->created_at?->toISOString(),
            ]);

        return response()->json(['activity' => $logs]);
    }

    /**
     * Retorna el conjunto consolidado de métricas, pedidos pendientes e inventario.
     *
     * @return \Illuminate\Http\JsonResponse
     */
    public function show(): JsonResponse
    {
        $start = CarbonImmutable::now()->startOfMonth()->subMonths(11);
        $orders = Order::query()
            ->where('status', 'confirmed')
            ->where('confirmed_at', '>=', $start)
            ->whereIn('country', self::PAISES_ORVEX)
            ->with('items:id,order_id,quantity')
            ->get(['id', 'country', 'currency', 'total', 'confirmed_at']);

        $salesByMarket = [];
        foreach ($orders as $order) {
            $key = $order->country.'|'.$order->currency;
            $monthKey = $order->confirmed_at->format('Y-m');
            $salesByMarket[$key] ??= [
                'country' => $order->country,
                'currency' => $order->currency,
                'total_revenue' => 0,
                'total_orders' => 0,
                'total_units' => 0,
                'months' => [],
            ];
            $salesByMarket[$key]['total_revenue'] += $order->total;
            $salesByMarket[$key]['total_orders']++;
            $salesByMarket[$key]['total_units'] += $order->items->sum('quantity');
            $salesByMarket[$key]['months'][$monthKey] ??= [
                'revenue' => 0,
                'orders' => 0,
                'units' => 0,
            ];
            $salesByMarket[$key]['months'][$monthKey]['revenue'] += $order->total;
            $salesByMarket[$key]['months'][$monthKey]['orders']++;
            $salesByMarket[$key]['months'][$monthKey]['units'] += $order->items->sum('quantity');
        }

        $months = collect(range(0, 11))->map(function (int $offset): array {
            $month = CarbonImmutable::now()->startOfMonth()->subMonths(11 - $offset);

            return [
                'key' => $month->format('Y-m'),
                'label' => $month->locale('es')->translatedFormat('M y'),
            ];
        });

        $markets = collect($salesByMarket)->map(function (array $market) use ($months): array {
            $market['months'] = $months->map(fn (array $month): array => [
                ...$month,
                ...($market['months'][$month['key']] ?? ['revenue' => 0, 'orders' => 0, 'units' => 0]),
            ])->all();

            return $market;
        })->values();

        $inventory = Product::query()
            ->with('category:id,name')
            ->where('is_published', true)
            ->orderBy('name')
            ->get()
            ->map(fn (Product $product): array => [
                'id' => $product->id,
                'name' => $product->name,
                'reference' => $product->reference,
                'category' => $product->category->name,
                'stock' => $product->stock,
                'is_demo' => $product->is_demo,
                'base_price_cop' => $product->base_price_cop,
                'country_prices' => $product->country_prices ?? [],
            ]);

        return response()->json([
            'stats' => [
                'products' => $inventory->where('is_demo', false)->count(),
                'units_in_stock' => $inventory->where('is_demo', false)->sum('stock'),
                'low_stock' => $inventory->where('is_demo', false)->filter(fn (array $product): bool => $product['stock'] <= 5)->count(),
                'pending_orders' => Order::query()->where('status', 'pending')->whereIn('country', self::PAISES_ORVEX)->count(),
                'confirmed_orders' => Order::query()->where('status', 'confirmed')->whereIn('country', self::PAISES_ORVEX)->count(),
                // El KPI está expresado en COP: no sumar monedas de mercados distintos.
                'confirmed_revenue' => (float) Order::query()->where('status', 'confirmed')->whereIn('country', self::PAISES_ORVEX)->where('currency', 'COP')->sum('total'),
                'to_dispatch' => Order::query()->where('status', 'confirmed')->whereIn('country', self::PAISES_ORVEX)->whereNull('shipped_at')->count(),
            ],
            'monthly_sales' => $markets,
            'inventory' => $inventory->values(),
            'pending_orders' => Order::query()
                ->with(['customer:id,name,email', 'items'])
                ->where('status', 'pending')
                ->whereIn('country', self::PAISES_ORVEX)
                ->latest()
                ->limit(100)
                ->get()
                ->map(fn (Order $order): array => OrderController::payload($order)),
            'chart_months' => $months,
        ]);
    }

    /**
     * Reposici?n inteligente (consultiva): usa ai-service si est? disponible,
     * con fallback determin?stico en PHP para que el dashboard nunca falle.
     */
    public function stockRotation(): JsonResponse
    {
        $windowDays = 30;
        $since = CarbonImmutable::now()->subDays($windowDays);

        $products = Product::query()
            ->with('category:id,name')
            ->where('is_published', true)
            ->where('is_demo', false)
            ->get(['id', 'name', 'reference', 'stock', 'product_category_id']);

        $movementsByProduct = ProductStockMovement::query()
            ->selectRaw("product_id, SUM(CASE WHEN quantity_change < 0 THEN ABS(quantity_change) WHEN type = 'out' THEN quantity_change ELSE 0 END) as qty_sold")
            ->where('created_at', '>=', $since)
            ->groupBy('product_id')
            ->pluck('qty_sold', 'product_id');

        $movementPayload = [];
        $productByRef = [];
        foreach ($products as $product) {
            $sold = (int) ($movementsByProduct[$product->id] ?? 0);
            // Stock actual como base; ventas recientes representan demanda observada.
            $avgStock = max(0.0, (float) $product->stock);
            $movementPayload[] = [
                'reference' => (string) $product->reference,
                'date' => $since->toDateString(),
                'quantity_sold' => max(0, $sold),
                'average_stock' => $avgStock > 0 ? $avgStock : 1.0,
            ];
            $productByRef[(string) $product->reference] = $product;
        }

        $items = $this->stockRotationFallback($movementPayload);
        $source = 'fallback';

        $aiBase = rtrim((string) env('AI_SERVICE_URL', 'http://127.0.0.1:8001'), '/');
        try {
            $response = Http::timeout(3)->acceptJson()->post($aiBase.'/analytics/stock-rotation', $movementPayload);
            if ($response->ok()) {
                $json = $response->json();
                $aiItems = is_array($json['items'] ?? null) ? $json['items'] : null;
                if (is_array($aiItems)) {
                    $normalized = $this->normalizeAiRotationItems($aiItems, $movementPayload);
                    if ($normalized !== []) {
                        $items = $normalized;
                        $source = 'ai-service';
                    }
                }
            }
        } catch (\Throwable $e) {
            Log::info('ai_stock_rotation_fallback', ['reason' => 'ai_service_unavailable']);
        }

        // Enrich with product info and keep only actionable/risky items first.
        $enriched = [];
        foreach ($items as $item) {
            $ref = (string) ($item['reference'] ?? '');
            $product = $productByRef[$ref] ?? null;
            $days = (float) ($item['days_of_cover'] ?? 999);
            $risk = (string) ($item['risk_level'] ?? $this->riskLevel($days));
            $recommended = (int) ($item['recommended_restock_qty'] ?? 0);
            $enriched[] = [
                'product_id' => $product?->id,
                'name' => $product?->name ?? $ref,
                'reference' => $ref,
                'category' => $product?->category?->name,
                'stock' => (int) ($product?->stock ?? 0),
                'quantity_sold_30d' => (int) ($item['quantity_sold_30d'] ?? 0),
                'rotation' => round((float) ($item['rotation'] ?? 0), 2),
                'days_of_cover' => round($days, 2),
                'risk_level' => $risk,
                'recommended_restock_qty' => max(0, $recommended),
            ];
        }

        usort($enriched, function (array $a, array $b): int {
            $rank = ['critical' => 0, 'warning' => 1, 'healthy' => 2];
            $ra = $rank[$a['risk_level']] ?? 3;
            $rb = $rank[$b['risk_level']] ?? 3;
            return [$ra, $a['days_of_cover'], -$a['recommended_restock_qty']] <=> [$rb, $b['days_of_cover'], -$b['recommended_restock_qty']];
        });

        $critical = count(array_filter($enriched, fn (array $i): bool => $i['risk_level'] === 'critical'));
        $warning = count(array_filter($enriched, fn (array $i): bool => $i['risk_level'] === 'warning'));

        return response()->json([
            'source' => $source,
            'window_days' => $windowDays,
            'summary' => [
                'critical' => $critical,
                'warning' => $warning,
                'healthy' => max(0, count($enriched) - $critical - $warning),
            ],
            'items' => array_values($enriched),
        ]);
    }

    /**
     * @param array<int, array<string, mixed>> $movements
     * @return array<int, array<string, mixed>>
     */
    private function stockRotationFallback(array $movements): array
    {
        $items = [];
        foreach ($movements as $movement) {
            $sold = max(0, (int) ($movement['quantity_sold'] ?? 0));
            $avgStock = max(0.0001, (float) ($movement['average_stock'] ?? 1));
            $rotation = $sold / $avgStock;
            $daysOfCover = ($avgStock / max(1, $sold)) * 30;
            $dailyDemand = $sold / 30;
            $targetStock = $dailyDemand * 30;
            $recommended = (int) max(0, ceil($targetStock - $avgStock));
            $items[] = [
                'reference' => (string) ($movement['reference'] ?? ''),
                'quantity_sold_30d' => $sold,
                'rotation' => round($rotation, 2),
                'days_of_cover' => round($daysOfCover, 2),
                'risk_level' => $this->riskLevel($daysOfCover),
                'recommended_restock_qty' => $recommended,
            ];
        }
        return $items;
    }

    /**
     * @param array<int, mixed> $aiItems
     * @param array<int, array<string, mixed>> $movements
     * @return array<int, array<string, mixed>>
     */
    private function normalizeAiRotationItems(array $aiItems, array $movements): array
    {
        $soldByRef = [];
        foreach ($movements as $movement) {
            $soldByRef[(string) ($movement['reference'] ?? '')] = max(0, (int) ($movement['quantity_sold'] ?? 0));
        }
        $items = [];
        foreach ($aiItems as $item) {
            if (!is_array($item)) {
                continue;
            }
            $ref = (string) ($item['reference'] ?? '');
            if ($ref === '') {
                continue;
            }
            $days = (float) ($item['days_of_cover'] ?? 999);
            $items[] = [
                'reference' => $ref,
                'quantity_sold_30d' => $soldByRef[$ref] ?? 0,
                'rotation' => round((float) ($item['rotation'] ?? 0), 2),
                'days_of_cover' => round($days, 2),
                'risk_level' => is_string($item['risk_level'] ?? null) ? $item['risk_level'] : $this->riskLevel($days),
                'recommended_restock_qty' => max(0, (int) ($item['recommended_restock_qty'] ?? 0)),
            ];
        }
        return $items;
    }

    private function riskLevel(float $daysOfCover): string
    {
        if ($daysOfCover <= 7) {
            return 'critical';
        }
        if ($daysOfCover <= 21) {
            return 'warning';
        }
        return 'healthy';
    }
}
