<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CommissionerStoreAssignment;
use App\Models\Product;
use App\Models\Store;
use App\Models\StoreComisionista;
use App\Services\StoreDiscoveryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

/** Descubrimiento público de tiendas aliadas y disponibilidad por producto. */
class PublicStoreController extends Controller
{
    public function __construct(private readonly StoreDiscoveryService $servicio) {}

    public function index(): JsonResponse
    {
        $tiendas = Cache::remember('public:stores:activas', 60, fn (): array => $this->servicio->tiendasActivas());

        return response()->json(['stores' => $tiendas]);
    }

    public function commissioner(Request $request): JsonResponse
    {
        $slug = $request->query('store_slug');
        if (is_string($slug) && $slug !== '') {
            $store = Store::query()
                ->where('slug', $slug)
                ->where('status', 'active')
                ->where('approval_status', 'approved')
                ->firstOrFail();
            $invite = StoreComisionista::query()
                ->with('user:id,name,email,role,ref_code')
                ->where('active_store_id', $store->id)
                ->where('status', 'active')
                ->first();
            $user = $invite?->user;
            if (! $user || $user->role !== 'commissioner'
                || $user->commissionerAssignment?->store_id !== $store->id) {
                $user = null;
            }

            return response()->json(['commissioner' => $user ? [
                'id' => $user->id,
                'name' => $user->name,
                'code' => $invite->referral_code,
                'ref_code' => $invite->referral_code,
                'commission_rate' => 5,
                'store_name' => $store->name,
            ] : null]);
        }

        $assignment = CommissionerStoreAssignment::query()
            ->with('commissioner:id,name,email,role,ref_code')
            ->whereNull('store_id')
            ->where('assignment_scope_key', 'orvex:principal')
            ->first();
        $user = $assignment?->commissioner;
        if (! $user || $user->role !== 'commissioner') {
            return response()->json(['commissioner' => null]);
        }

        return response()->json(['commissioner' => [
            'id' => $user->id,
            'name' => $user->name,
            'code' => $user->ref_code,
            'ref_code' => $user->ref_code,
            'commission_rate' => 5,
            'store_name' => 'ORVEX Oficial',
        ]]);
    }

    /** Datos mínimos de los asesores activos de ORVEX Principal para atribución pública. */
    public function commissioners(): JsonResponse
    {
        $commissioners = CommissionerStoreAssignment::query()
            ->with('commissioner:id,name,role,ref_code')
            ->whereNull('store_id')
            ->where('assignment_scope_key', 'orvex:principal')
            ->get()
            ->map(fn (CommissionerStoreAssignment $assignment): ?array => $assignment->commissioner?->role === 'commissioner'
                ? ['id' => $assignment->commissioner->id, 'name' => $assignment->commissioner->name, 'code' => $assignment->commissioner->ref_code, 'ref_code' => $assignment->commissioner->ref_code]
                : null)
            ->filter()->values();

        return response()->json(['commissioners' => $commissioners]);
    }

    public function productosTiendas(Request $request, Product $product): JsonResponse
    {
        $pais = $request->query('country');
        $pais = is_string($pais) && in_array($pais, ['Colombia', 'Venezuela', 'Ecuador', 'Panamá'], true) ? $pais : null;

        return response()->json([
            'product_id' => $product->id,
            'stores' => $this->servicio->tiendasConProducto($product->id, $pais),
        ]);
    }
}
