<?php

namespace App\Services;

use App\Models\CommissionerStoreAssignment;
use App\Models\Store;
use App\Models\StoreComisionista;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class StoreCommissionerService
{
    public function acceptForUser(StoreComisionista $invitation, User $user): StoreComisionista
    {
        if (mb_strtolower($invitation->email) !== mb_strtolower($user->email)) {
            throw ValidationException::withMessages([
                'email' => ['Esta invitación fue emitida para otro correo electrónico.'],
            ]);
        }
        if (! $user->email_verified_at) {
            throw ValidationException::withMessages([
                'email' => ['Verifica tu correo antes de aceptar la invitación.'],
            ]);
        }
        if (in_array($user->role, ['admin', 'b2b_customer'], true)) {
            throw ValidationException::withMessages([
                'email' => ['Este tipo de cuenta no puede convertirse en comisionista.'],
            ]);
        }
        return DB::transaction(function () use ($invitation, $user): StoreComisionista {
            $lockedInvite = StoreComisionista::query()->lockForUpdate()->findOrFail($invitation->id);
            if ($lockedInvite->status === 'revoked') {
                throw ValidationException::withMessages(['invite_token' => ['Esta invitación ya no está activa.']]);
            }
            if ($lockedInvite->status === 'active' && $lockedInvite->user_id === $user->id) {
                return $lockedInvite;
            }
            if ($lockedInvite->status !== 'pending') {
                throw ValidationException::withMessages(['invite_token' => ['Esta invitación ya fue aceptada.']]);
            }
            Store::query()->whereKey($lockedInvite->store_id)->lockForUpdate()->firstOrFail();
            $lockedUser = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            $assignment = $lockedUser->commissionerAssignment()->first();
            if ($lockedUser->role === 'commissioner'
                && $assignment
                && $assignment->assignment_scope_key !== 'store:'.$lockedInvite->store_id) {
                throw ValidationException::withMessages([
                    'email' => ['Este comisionista ya está asignado exclusivamente a otra tienda.'],
                ]);
            }
            if (StoreComisionista::query()
                ->where('user_id', $lockedUser->id)
                ->where('status', 'active')
                ->where('store_id', '!=', $lockedInvite->store_id)
                ->exists()) {
                throw ValidationException::withMessages([
                    'email' => ['Este comisionista ya está activo en otra tienda.'],
                ]);
            }
            if (StoreComisionista::query()
                ->where('store_id', $lockedInvite->store_id)
                ->where('status', 'active')
                ->where('id', '!=', $lockedInvite->id)
                ->exists()) {
                throw ValidationException::withMessages([
                    'invite_token' => ['Esta tienda ya tiene un comisionista activo. La invitación no puede aceptarse.'],
                ]);
            }

            $lockedUser->forceFill([
                'role' => 'commissioner',
                'approval_status' => 'approved',
                'two_factor_forced' => false,
                'is_demo' => false,
                'ref_code' => $lockedInvite->referral_code,
            ])->save();
            CommissionerStoreAssignment::query()->updateOrCreate(
                ['commissioner_user_id' => $lockedUser->id],
                ['store_id' => $lockedInvite->store_id],
            )->forceFill(['assignment_scope_key' => 'store:'.$lockedInvite->store_id])->save();
            $lockedInvite->forceFill([
                'user_id' => $lockedUser->id,
                'status' => 'active',
                'active_store_id' => $lockedInvite->store_id,
                'accepted_at' => now(),
            ])->save();

            return $lockedInvite->fresh(['store', 'user']);
        });
    }
}
