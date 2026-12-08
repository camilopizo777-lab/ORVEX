<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CreditMovement;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Cartera B2B: cupos, deuda y abonos. Admin gestiona; el cliente solo consulta. */
class CreditController extends Controller
{
    /** Vista del administrador: todos los B2B con su cupo y movimientos recientes. */
    public function adminIndex(): JsonResponse
    {
        return response()->json([
            'customers' => User::query()
                ->where('role', 'b2b_customer')
                ->with(['store:id,name,slug', 'creditMovements' => fn ($q) => $q->latest()->limit(10)])
                ->orderBy('name')
                ->get()
                ->map(fn (User $user): array => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'store' => $user->store ? ['name' => $user->store->name, 'slug' => $user->store->slug] : null,
                    'credit_limit' => $user->credit_limit,
                    'current_debt' => $user->current_debt,
                    'available_credit' => $user->availableCredit(),
                    'movements' => $user->creditMovements->map(fn (CreditMovement $m): array => $m->payload())->all(),
                ]),
        ]);
    }

    /** Asigna o ajusta el cupo máximo de un B2B. */
    public function updateLimit(Request $request, User $user): JsonResponse
    {
        abort_unless($user->role === 'b2b_customer', 404);
        $validated = $request->validate([
            'credit_limit' => ['required', 'integer', 'min:0', 'max:1000000000000000'],
        ]);

        $bloqueado = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
        $bloqueado->update(['credit_limit' => $validated['credit_limit']]);

        return response()->json([
            'message' => 'Cupo actualizado.',
            'credit_limit' => $bloqueado->credit_limit,
            'available_credit' => $bloqueado->availableCredit(),
        ]);
    }

    /** Registra un abono: reduce la deuda con bloqueo pesimista. */
    public function registerPayment(Request $request, User $user): JsonResponse
    {
        abort_unless($user->role === 'b2b_customer', 404);
        $validated = $request->validate([
            'amount' => ['required', 'integer', 'min:1', 'max:1000000000000000'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $movimiento = DB::transaction(function () use ($request, $user, $validated): CreditMovement {
            $bloqueado = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            $abono = min($validated['amount'], (int) $bloqueado->current_debt);
            $bloqueado->update([
                'current_debt' => max(0, (int) $bloqueado->current_debt - $abono),
            ]);

            return CreditMovement::create([
                'user_id' => $bloqueado->id,
                'type' => CreditMovement::TIPO_PAYMENT,
                'amount' => $abono,
                'created_by' => $request->user()->id,
                'note' => $validated['note'] ?? 'Abono registrado por ORVEX',
            ]);
        });

        return response()->json([
            'message' => 'Abono registrado.',
            'movement' => $movimiento->payload(),
            'current_debt' => $user->fresh()->current_debt,
            'available_credit' => $user->fresh()->availableCredit(),
        ], 201);
    }

    /** Vista del cliente B2B: su cupo, deuda y movimientos. */
    public function mine(Request $request): JsonResponse
    {
        $user = $request->user()->fresh();

        return response()->json([
            'credit_limit' => $user->credit_limit,
            'current_debt' => $user->current_debt,
            'available_credit' => $user->availableCredit(),
            'movements' => $user->creditMovements()->latest()->limit(50)->get()
                ->map(fn (CreditMovement $m): array => $m->payload())->all(),
        ]);
    }
}
