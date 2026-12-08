<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Auth;

/**
 * Construye el payload de usuario compartido por login y verificación OTP/2FA.
 *
 * Centraliza también el inicio de sesión web (cookie HttpOnly de Sanctum) para
 * que todos los flujos de autenticación dejen una sesión válida.
 */
class UserDataService
{
    /**
     * Inicia la sesión web del usuario cuando la petición trae Origin/Referer,
     * igual que el login estándar, y devuelve el payload canónico del usuario.
     *
     * @return array<string, mixed>
     */
    public function autenticarYPayload(User $user): array
    {
        if (request()->headers->has('Origin') || request()->headers->has('Referer')) {
            Auth::guard('web')->login($user);
        }

        return $this->payload($user->load(['store', 'referredStore', 'commissionerAssignment.store']));
    }

    /**
     * @return array<string, mixed>
     */
    public function payload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'ref_code' => $user->ref_code,
            'approval_status' => $user->approval_status,
            'credit_limit' => $user->credit_limit,
            'current_debt' => $user->current_debt,
            'available_credit' => $user->availableCredit(),
            'country' => $user->country,
            'phone' => $user->phone,
            'referred_store_slug' => $user->referredStore?->slug,
            'must_change_password' => $user->must_change_password,
            'store' => $user->store ? [
                'id' => $user->store->id,
                'name' => $user->store->name,
                'slug' => $user->store->slug,
                'url' => '/'.$user->store->slug,
            ] : null,
            'commissioner_store' => $user->commissionerAssignment?->store ? [
                'id' => $user->commissionerAssignment->store->id,
                'name' => $user->commissionerAssignment->store->name,
                'slug' => $user->commissionerAssignment->store->slug,
                'url' => '/'.$user->commissionerAssignment->store->slug,
            ] : null,
            // ── Campos canónicos de sesión ───────────────────────────────────────
            // Permiten que /me y verify-otp devuelvan el mismo workspace y redirect_to
            // que el login inicial, evitando race conditions al recargar la página (F5).
            'workspace' => match ($user->role) {
                'admin' => 'admin',
                'b2b_customer' => 'b2b',
                'commissioner' => 'commissioner',
                default => 'b2c',
            },
            'redirect_to' => match ($user->role) {
                'admin' => '/admin',
                'b2b_customer' => $user->store ? '/'.$user->store->slug : '/',
                'commissioner' => '/'.($user->commissionerAssignment?->store?->slug ?? ''),
                default => $user->referredStore ? '/'.$user->referredStore->slug : '/',
            },
        ];
    }
}
