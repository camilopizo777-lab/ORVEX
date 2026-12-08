<?php

namespace App\Services;

use App\Models\CommissionerStoreAssignment;
use App\Models\Store;
use App\Models\StoreComisionista;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class StoreCommissionerAssignmentService
{
    public function __construct(private readonly CorporateEmailService $emails) {}

    public function assign(string $name, string $email, string $documentId, ?Store $store): User
    {
        $scope = $store ? 'store:'.$store->id : 'orvex:principal';
        $temporaryPassword = Str::password(32, true, true, true);

        $assigned = DB::transaction(function () use ($name, $email, $documentId, $store, $scope, $temporaryPassword): User {
            if ($store) {
                Store::query()->whereKey($store->id)->lockForUpdate()->firstOrFail();
            }

            $existingScope = CommissionerStoreAssignment::query()
                ->where('assignment_scope_key', $scope)
                ->first();
            $user = User::query()->where('email', mb_strtolower($email))->lockForUpdate()->first();

            if ($existingScope && (! $user || $existingScope->commissioner_user_id !== $user->id)) {
                throw ValidationException::withMessages([
                    'store_id' => ['Esta tienda ya tiene un comisionista asignado. Revoca la asignación actual antes de reemplazarla.'],
                ]);
            }
            if ($user && in_array($user->role, ['admin', 'b2b_customer'], true)) {
                throw ValidationException::withMessages([
                    'email' => ['No se puede asignar una cuenta de administrador o mayorista como comisionista.'],
                ]);
            }
            if ($user && $user->commissionerAssignment
                && $user->commissionerAssignment->assignment_scope_key !== $scope) {
                throw ValidationException::withMessages([
                    'email' => ['Este usuario ya está asignado exclusivamente a otra tienda.'],
                ]);
            }

            if ($user) {
                $user->forceFill([
                    'name' => $name,
                    'password' => $temporaryPassword,
                    'document_id' => $documentId,
                    'role' => 'commissioner',
                    'approval_status' => 'approved',
                    'email_verified_at' => now(),
                    'must_change_password' => true,
                    'two_factor_forced' => false,
                    'is_demo' => false,
                    'ref_code' => $user->ref_code ?: 'ORV-'.strtoupper(Str::random(8)),
                ])->save();
                $user->tokens()->delete();
            } else {
                $user = User::query()->create([
                    'name' => $name,
                    'email' => mb_strtolower($email),
                    'password' => $temporaryPassword,
                    'document_id' => $documentId,
                    'role' => 'commissioner',
                    'approval_status' => 'approved',
                    'email_verified_at' => now(),
                    'must_change_password' => true,
                    'two_factor_forced' => false,
                    'is_demo' => false,
                    'ref_code' => 'ORV-'.strtoupper(Str::random(8)),
                ]);
                $user->forceFill(['email_verified_at' => now()])->save();
            }

            $assignment = $user->commissionerAssignment()->updateOrCreate(
                ['commissioner_user_id' => $user->id],
                ['store_id' => $store?->id],
            );
            $assignment->forceFill(['assignment_scope_key' => $scope])->save();

            if ($store) {
                $active = StoreComisionista::query()
                    ->where('store_id', $store->id)
                    ->where('status', 'active')
                    ->first();
                if ($active && $active->user_id !== $user->id) {
                    throw ValidationException::withMessages([
                        'store_id' => ['Esta tienda ya tiene un comisionista activo. Revoca la asignación actual antes de reemplazarla.'],
                    ]);
                }

                StoreComisionista::query()->updateOrCreate(
                    ['store_id' => $store->id, 'user_id' => $user->id],
                    [
                        'email' => $user->email,
                        'commission_rate' => 5,
                        'referral_code' => $user->ref_code,
                        'invite_token' => Str::random(64),
                        'status' => 'active',
                        'active_store_id' => $store->id,
                        'invited_at' => now(),
                        'accepted_at' => now(),
                    ],
                );
            }

            return $user->fresh()->load('commissionerAssignment.store');
        });

        $this->emails->comisionistaAsignado($assigned, $store, $temporaryPassword);

        return $assigned;
    }

    /**
     * Asigna una cuenta EXISTENTE (verificada por credenciales) como comisionista exclusivo de una tienda.
     * No crea usuario nuevo ni resetea contraseña.
     */
    public function assignExistingByCredentials(string $email, string $password, Store $store): User
    {
        $scope = 'store:'.$store->id;

        return DB::transaction(function () use ($email, $password, $store, $scope): User {
            Store::query()->whereKey($store->id)->lockForUpdate()->firstOrFail();

            $user = User::query()->where('email', mb_strtolower($email))->lockForUpdate()->first();
            if (! $user || ! Hash::check($password, $user->password)) {
                throw ValidationException::withMessages([
                    'email' => ['Correo o contraseña incorrectos para la cuenta a asignar.'],
                ]);
            }

            if ($user->role === 'admin') {
                throw ValidationException::withMessages([
                    'email' => ['No se puede asignar una cuenta de administrador como comisionista.'],
                ]);
            }
            if ($user->role === 'b2b_customer') {
                $ownsActiveStore = Store::query()
                    ->where('owner_user_id', $user->id)
                    ->whereIn('status', ['active', 'pending', 'approved'])
                    ->exists();
                if ($ownsActiveStore) {
                    throw ValidationException::withMessages([
                        'email' => ['No se puede asignar una cuenta de mayorista/dueño de tienda como comisionista.'],
                    ]);
                }
            }

            $existingScope = CommissionerStoreAssignment::query()
                ->where('assignment_scope_key', $scope)
                ->lockForUpdate()
                ->first();
            if ($existingScope && $existingScope->commissioner_user_id !== $user->id) {
                throw ValidationException::withMessages([
                    'store_id' => ['Esta tienda ya tiene un comisionista asignado. Revoca la asignación actual antes de reemplazarla.'],
                ]);
            }

            $currentAssignment = CommissionerStoreAssignment::query()
                ->where('commissioner_user_id', $user->id)
                ->lockForUpdate()
                ->first();
            if ($currentAssignment && $currentAssignment->assignment_scope_key !== $scope) {
                throw ValidationException::withMessages([
                    'email' => ['Esta cuenta ya está asignada como comisionista exclusivo de otra tienda y no puede vincularse a múltiples tiendas.'],
                ]);
            }

            $otherActive = StoreComisionista::query()
                ->where('user_id', $user->id)
                ->where('status', 'active')
                ->where('store_id', '!=', $store->id)
                ->exists();
            if ($otherActive) {
                throw ValidationException::withMessages([
                    'email' => ['Esta cuenta ya está asignada como comisionista exclusivo de otra tienda y no puede vincularse a múltiples tiendas.'],
                ]);
            }

            $user->forceFill([
                'role' => 'commissioner',
                'approval_status' => 'approved',
                'is_demo' => false,
                'ref_code' => $user->ref_code ?: 'ORV-'.strtoupper(Str::random(8)),
            ])->save();

            $assignment = $user->commissionerAssignment()->updateOrCreate(
                ['commissioner_user_id' => $user->id],
                ['store_id' => $store->id],
            );
            $assignment->forceFill(['assignment_scope_key' => $scope])->save();

            $active = StoreComisionista::query()
                ->where('store_id', $store->id)
                ->where('status', 'active')
                ->first();
            if ($active && $active->user_id !== $user->id) {
                throw ValidationException::withMessages([
                    'store_id' => ['Esta tienda ya tiene un comisionista activo. Revoca la asignación actual antes de reemplazarla.'],
                ]);
            }

            StoreComisionista::query()->updateOrCreate(
                ['store_id' => $store->id, 'user_id' => $user->id],
                [
                    'email' => $user->email,
                    'commission_rate' => 5,
                    'referral_code' => $user->ref_code,
                    'invite_token' => Str::random(64),
                    'status' => 'active',
                    'active_store_id' => $store->id,
                    'invited_at' => now(),
                    'accepted_at' => now(),
                ],
            );

            return $user->fresh()->load('commissionerAssignment.store');
        });
    }

    /**
     * Asigna por correo + cǸdula. Si la cuenta no existe la crea con contraseǭa temporal;
     * en cualquier caso envǭa la notificaciǹn de "cuenta verificada" con botǹn a su ǧnica tienda.
     */
    public function assignByEmailAndDocument(string $email, string $documentId, Store $store): User
    {
        $scope = 'store:'.$store->id;
        $temporaryPassword = Str::password(20, true, true, true);

        $assigned = DB::transaction(function () use ($email, $documentId, $store, $scope, $temporaryPassword): User {
            Store::query()->whereKey($store->id)->lockForUpdate()->firstOrFail();
            $email = mb_strtolower($email);

            $existingScope = CommissionerStoreAssignment::query()
                ->where('assignment_scope_key', $scope)
                ->lockForUpdate()
                ->first();
            if ($existingScope) {
                throw ValidationException::withMessages([
                    'store_id' => ['Esta tienda ya tiene un comisionista asignado. Revoca la asignación actual antes de reemplazarla.'],
                ]);
            }

            $user = User::query()->where('email', $email)->lockForUpdate()->first();
            if ($user && in_array($user->role, ['admin', 'b2b_customer'], true)) {
                throw ValidationException::withMessages([
                    'email' => ['No se puede asignar una cuenta de administrador o mayorista como comisionista.'],
                ]);
            }

            $otherActive = StoreComisionista::query()
                ->where('email', $email)
                ->where('status', 'active')
                ->where('store_id', '!=', $store->id)
                ->exists();
            $current = $user ? User::query()->whereKey($user->id)->lockForUpdate()->first() : null;
            if ($current?->commissionerAssignment && $current->commissionerAssignment->assignment_scope_key !== $scope) {
                throw ValidationException::withMessages([
                    'email' => ['Esta cuenta ya está asignada como comisionista exclusivo de otra tienda.'],
                ]);
            }
            if ($otherActive) {
                throw ValidationException::withMessages([
                    'email' => ['Esta cuenta ya está asignada como comisionista exclusivo de otra tienda.'],
                ]);
            }

            if (! $user) {
                $user = User::query()->create([
                    'name' => 'Comisionista '.($store->name),
                    'email' => $email,
                    'password' => $temporaryPassword,
                    'document_id' => $documentId,
                    'role' => 'commissioner',
                    'approval_status' => 'approved',
                    'email_verified_at' => now(),
                    'must_change_password' => false,
                    'two_factor_forced' => false,
                    'is_demo' => false,
                    'ref_code' => 'ST-'.strtoupper(Str::random(8)),
                ]);
            } else {
                $user->forceFill([
                    'password' => $temporaryPassword,
                    'document_id' => $documentId,
                    'role' => 'commissioner',
                    'approval_status' => 'approved',
                    'email_verified_at' => $user->email_verified_at ?? now(),
                    'must_change_password' => false,
                    'two_factor_forced' => false,
                    'is_demo' => false,
                    'ref_code' => $user->ref_code ?: 'ST-'.strtoupper(Str::random(8)),
                ])->save();
                $user->tokens()->delete();
            }

            $assignment = $user->commissionerAssignment()->updateOrCreate(
                ['commissioner_user_id' => $user->id],
                ['store_id' => $store->id],
            );
            $assignment->forceFill(['assignment_scope_key' => $scope])->save();

            StoreComisionista::query()->updateOrCreate(
                ['store_id' => $store->id, 'user_id' => $user->id],
                [
                    'email' => $email,
                    'commission_rate' => 5,
                    'referral_code' => $user->ref_code,
                    'invite_token' => Str::random(64),
                    'status' => 'active',
                    'active_store_id' => $store->id,
                    'invited_at' => now(),
                    'accepted_at' => now(),
                ],
            );

            return $user->fresh()->load('commissionerAssignment.store');
        });

        $this->emails->comisionistaVerificado($assigned, $store, $temporaryPassword);

        return $assigned;
    }
}
