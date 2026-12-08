<?php

namespace App\Services;

use App\Models\Commission;
use App\Models\Order;
use App\Models\StoreComisionista;
use App\Models\StoreOrder;
use App\Models\User;

/** Atribución de ventas por código de referido y cálculo de comisión (5%). */
class CommissionService
{
    public const RATE_PERCENT = 5;

    /** Resuelve un ?ref= a un comisionista, opcionalmente limitado a una tienda. */
    public function resolver(?string $refCode, ?int $storeId = null): ?User
    {
        if ($refCode === null || trim($refCode) === '') {
            return null;
        }

        if ($storeId !== null) {
            $storeInvite = StoreComisionista::query()
                ->with('user')
                ->where('store_id', $storeId)
                ->where('active_store_id', $storeId)
                ->where('referral_code', strtoupper(trim($refCode)))
                ->where('status', 'active')
                ->first();
            if ($storeInvite?->user?->role === 'commissioner'
                && $storeInvite->user->commissionerAssignment?->store_id === $storeId) {
                return $storeInvite->user;
            }

            return null;
        }

        $comisionista = User::query()
            ->where('role', 'commissioner')
            ->where('ref_code', strtoupper(trim($refCode)))
            ->first();

        if (! $comisionista) {
            return null;
        }
        $assignment = $comisionista->commissionerAssignment;
        if ($assignment?->store_id !== null || $assignment?->assignment_scope_key !== 'orvex:principal') {
            return null;
        }

        return $comisionista;
    }

    /** Registra la comisión cuando el pago es aprobado (idempotente). */
    public function acreditar(Order|StoreOrder $orden): ?Commission
    {
        $comisionistaId = $orden->commissioner_user_id;
        if (! $comisionistaId || (float) $orden->total <= 0) {
            return null;
        }

        $tipo = $orden instanceof Order ? 'order' : 'store_order';
        $commissioner = User::query()->whereKey($comisionistaId)->where('role', 'commissioner')->first();
        if (! $commissioner) {
            return null;
        }
        $assignment = $commissioner->commissionerAssignment;
        if ($orden instanceof StoreOrder) {
            $assigned = $assignment?->store_id === $orden->store_id
                && StoreComisionista::query()
                    ->where('store_id', $orden->store_id)
                    ->where('active_store_id', $orden->store_id)
                    ->where('user_id', $commissioner->id)
                    ->where('status', 'active')
                    ->exists();
        } else {
            $assigned = $assignment?->store_id === null
                && $assignment?->assignment_scope_key === 'orvex:principal';
        }
        if (! $assigned) {
            return null;
        }

        $saleCents = (int) round(((float) $orden->total) * 100);
        $ratePercent = self::RATE_PERCENT;
        $commissionCents = (int) round($saleCents * ($ratePercent / 100));

        $comision = Commission::firstOrCreate(
            [
                'commissioner_user_id' => $comisionistaId,
                'order_type' => $tipo,
                'order_id' => $orden->id,
            ],
            [
                'sale_cents' => $saleCents,
                'commission_cents' => $commissionCents,
                'rate_percent' => $ratePercent,
                'status' => 'earned',
            ],
        );

        if ((int) $orden->commission_cents !== $commissionCents) {
            $orden->forceFill(['commission_cents' => $commissionCents])->save();
        }

        return $comision;
    }
}
