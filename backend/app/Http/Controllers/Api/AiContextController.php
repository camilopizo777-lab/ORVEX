<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\QuoteRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;

/**
 * Contexto vivo y compacto para el Asesor Virtual (n8n + DeepSeek).
 *
 * La sesión es opcional: el guard sanctum reconoce la cookie web del SPA, pero
 * un visitante anónimo también obtiene una respuesta válida. Nunca se exponen
 * métricas globales ni datos de terceros a roles que no son administradores.
 */
class AiContextController extends Controller
{
    /** @var list<string> */
    private const PAISES = ['Colombia', 'Venezuela', 'Ecuador', 'Panamá'];

    public function show(): JsonResponse
    {
        // El guard sanctum reconoce tanto tokens Bearer como la cookie HttpOnly
        // del SPA stateful. No se usa el guard web como respaldo: en peticiones
        // con token explícito mezclar ambos guards puede devolver un usuario
        // distinto al autenticado (AI-QA-2.0, TC-E2E-05).
        $usuario = Auth::guard('sanctum')->user();

        $contexto = [
            'perfil' => $this->perfil($usuario),
            'catalogo_activo' => $this->catalogoActivo(),
        ];

        if ($usuario instanceof User) {
            if ($usuario->role === 'admin') {
                $contexto += [
                    'cotizaciones_pendientes' => $this->cotizacionesPendientes(),
                    'pedidos_b2b_revision' => $this->pedidosB2bRevision(),
                    'pedidos_b2c_hoy' => $this->pedidosB2cHoy(),
                    'inventario_bajo' => $this->inventarioBajo(),
                ];
            } elseif ($usuario->role === 'customer') {
                $contexto['mis_pedidos'] = $this->misPedidos($usuario);
            } elseif (in_array($usuario->role, ['b2b_customer', 'commissioner', 'supplier', 'vendedor'], true)) {
                $contexto += [
                    'mis_cotizaciones' => $this->misCotizaciones($usuario),
                    'mis_pedidos_b2b' => $this->misPedidosB2b($usuario),
                    'mi_cupo_disponible' => $usuario->availableCredit(),
                ];
            }
        }

        return response()->json([
            'live_context' => $contexto,
            'generado_en' => now()->toISOString(),
        ]);
    }

    /** @return array{perfil: string, autenticado: bool} */
    private function perfil(?User $usuario): array
    {
        if (! $usuario instanceof User) {
            return ['perfil' => 'visitante_publico', 'autenticado' => false];
        }

        $perfil = match ($usuario->role) {
            'admin' => 'admin',
            'customer' => 'b2c',
            default => 'b2b',
        };

        return ['perfil' => $perfil, 'autenticado' => true];
    }

    /** @return array{total: int, categorias: list<string>, paises_envio: list<string>} */
    private function catalogoActivo(): array
    {
        return [
            'total' => (int) Product::query()->where('is_published', true)->count(),
            'categorias' => ProductCategory::query()
                ->whereHas('products', fn ($q) => $q->where('is_published', true))
                ->orderBy('position')
                ->limit(20)
                ->pluck('name')
                ->all(),
            'paises_envio' => self::PAISES,
        ];
    }

    /**
     * @return array{total: int, recientes: list<array<string, mixed>>}
     */
    private function cotizacionesPendientes(): array
    {
        $consultas = QuoteRequest::query()
            ->where('status', '=', 'pending')
            ->with('customer:id,name,email')
            ->latest()
            ->limit(10);

        return [
            'total' => (int) QuoteRequest::query()->where('status', 'pending')->count(),
            'recientes' => $consultas->get()->map(fn (QuoteRequest $cotizacion): array => [
                'codigo' => $cotizacion->number,
                'cliente' => $cotizacion->customer?->name ?? 'N/D',
                'correo' => $cotizacion->customer?->email ?? 'N/D',
                'pais' => $cotizacion->country,
                'total' => $cotizacion->total,
                'fecha' => $cotizacion->created_at?->toDateString(),
            ])->all(),
        ];
    }

    /**
     * @return array{total: int, codigos: list<string>}
     */
    private function pedidosB2bRevision(): array
    {
        return [
            'total' => (int) Order::query()->where('revision_status', 'pendiente_revision')->count(),
            'codigos' => Order::query()
                ->where('revision_status', 'pendiente_revision')
                ->latest()
                ->limit(10)
                ->pluck('number')
                ->all(),
        ];
    }

    /**
     * @return array{total: int, monto_acumulado: int, moneda: string}
     */
    private function pedidosB2cHoy(): array
    {
        $pedidos = Order::query()
            ->whereDate('created_at', now()->toDateString())
            ->whereHas('customer', fn ($q) => $q->where('role', 'customer'));

        return [
            'total' => (int) (clone $pedidos)->count(),
            'monto_acumulado' => (int) (clone $pedidos)->sum('total'),
            'moneda' => 'COP',
        ];
    }

    /**
     * @return array{total: int, productos: list<array<string, mixed>>}
     */
    private function inventarioBajo(): array
    {
        $productos = Product::query()
            ->where('is_published', true)
            ->where('stock', '<=', 10)
            ->orderBy('stock')
            ->limit(10);

        return [
            'total' => (int) (clone $productos)->count(),
            'productos' => $productos->get(['name', 'reference', 'stock'])->map(fn (Product $producto): array => [
                'nombre' => $producto->name,
                'referencia' => $producto->reference,
                'stock' => (int) $producto->stock,
            ])->all(),
        ];
    }

    /**
     * @return array{total: int, estados: list<array<string, mixed>>}
     */
    private function misCotizaciones(User $usuario): array
    {
        $cotizaciones = QuoteRequest::query()->where('user_id', $usuario->id)->latest()->limit(10);

        return [
            'total' => (int) QuoteRequest::query()->where('user_id', $usuario->id)->count(),
            'estados' => $cotizaciones->get(['number', 'status', 'country', 'total', 'created_at'])
                ->map(fn (QuoteRequest $cotizacion): array => [
                    'codigo' => $cotizacion->number,
                    'estado' => $cotizacion->status,
                    'pais' => $cotizacion->country,
                    'total' => $cotizacion->total,
                    'fecha' => $cotizacion->created_at?->toDateString(),
                ])->all(),
        ];
    }

    /**
     * @return array{total: int, estados: list<array<string, mixed>>}
     */
    private function misPedidos(User $usuario): array
    {
        $pedidos = Order::query()->where('user_id', $usuario->id)->latest()->limit(10);

        return [
            'total' => (int) Order::query()->where('user_id', $usuario->id)->count(),
            'estados' => $pedidos->get(['number', 'status', 'revision_status', 'shipping_status', 'total', 'currency', 'created_at'])
                ->map(fn (Order $pedido): array => [
                    'codigo' => $pedido->number,
                    'estado' => $pedido->status,
                    'revision' => $pedido->revision_status,
                    'envio' => $pedido->shipping_status,
                    'total' => $pedido->total,
                    'moneda' => $pedido->currency,
                    'fecha' => $pedido->created_at?->toDateString(),
                ])->all(),
        ];
    }

    /**
     * @return array{total: int, estados: list<array<string, mixed>>}
     */
    private function misPedidosB2b(User $usuario): array
    {
        return $this->misPedidos($usuario);
    }
}
