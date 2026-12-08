<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Store;
use App\Models\StoreComisionista;
use App\Models\User;
use App\Services\CorporateEmailService;
use App\Services\StoreCommissionerAssignmentService;
use App\Services\StoreCommissionerService;
use App\Services\UserDataService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class StoreCommissionerController extends Controller
{
    public function __construct(
        private readonly CorporateEmailService $emails,
        private readonly StoreCommissionerService $commissioners,
        private readonly StoreCommissionerAssignmentService $assignments,
        private readonly UserDataService $userData,
    ) {}

    public function mine(Request $request): JsonResponse
    {
        $store = $this->approvedOwnerStore($request->user());

        return response()->json(['commissioners' => $this->listing($store)]);
    }

    public function inviteMine(Request $request): JsonResponse
    {
        $store = $this->approvedOwnerStore($request->user());

        return $this->createInvitation($request, $store);
    }

    public function assignMine(Request $request): JsonResponse
    {
        $store = $this->approvedOwnerStore($request->user());
        $validated = $request->validate([
            'email' => ['required', 'email:rfc', 'max:255'],
            'document_id' => ['required', 'string', 'max:80'],
        ]);
        $user = $this->assignments->assignByEmailAndDocument(
            $validated['email'],
            $validated['document_id'],
            $store,
        );

        return response()->json([
            'message' => 'Comisionista asignado. Enviamos la verificación a su correo con el acceso a tu tienda.',
            'commissioner' => $this->payload(
                StoreComisionista::query()->where('store_id', $store->id)->where('user_id', $user->id)->firstOrFail()->load(['store', 'user']),
            ),
        ], 201);
    }

    public function revokeMine(Request $request, StoreComisionista $invitation): JsonResponse
    {
        $store = $this->approvedOwnerStore($request->user());
        abort_unless($invitation->store_id === $store->id, 404);
        DB::transaction(function () use ($invitation): void {
            $locked = StoreComisionista::query()->lockForUpdate()->findOrFail($invitation->id);
            $locked->forceFill(['status' => 'revoked', 'active_store_id' => null])->save();
            if ($locked->user_id) {
                $locked->user?->tokens()->delete();
                $locked->user?->commissionerAssignment()->delete();
            }
        });

        return response()->json(['message' => 'Acceso del comisionista revocado.']);
    }

    public function show(string $token): JsonResponse
    {
        $invitation = StoreComisionista::query()
            ->with('store:id,name,slug')
            ->where('invite_token', $token)
            ->whereIn('status', ['pending', 'active'])
            ->firstOrFail();

        return response()->json([
            'invitation' => [
                'token' => $invitation->invite_token,
                'email' => $invitation->email,
                'commission_rate' => (float) $invitation->commission_rate,
                'status' => $invitation->status,
                'store' => [
                    'name' => $invitation->store->name,
                    'slug' => $invitation->store->slug,
                ],
            ],
        ]);
    }

    public function accept(Request $request, string $token): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'password' => [
                'required', 'string', 'min:8',
                'regex:/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/',
            ],
        ]);
        $invitation = StoreComisionista::query()
            ->where('invite_token', $token)
            ->where('status', 'pending')
            ->firstOrFail();
        $user = DB::transaction(function () use ($invitation, $validated): User {
            $user = User::query()->where('email', $invitation->email)->first();
            if ($user) {
                if (! Hash::check($validated['password'], $user->password)) {
                    throw ValidationException::withMessages([
                        'password' => ['Ya existe una cuenta con este correo. Ingresa la contraseña actual de esa cuenta para aceptar la invitación.'],
                    ]);
                }
                if (in_array($user->role, ['admin', 'b2b_customer'], true)) {
                    throw ValidationException::withMessages([
                        'email' => ['Este tipo de cuenta no puede convertirse en comisionista.'],
                    ]);
                }
                if (! $user->email_verified_at) {
                    $user->forceFill(['email_verified_at' => now()])->save();
                }
            } else {
                $user = User::query()->create([
                    'name' => $validated['name'],
                    'email' => $invitation->email,
                    'password' => $validated['password'],
                    'role' => 'commissioner',
                    'approval_status' => 'approved',
                    'email_verified_at' => now(),
                    'two_factor_forced' => false,
                    'is_demo' => false,
                ]);
                $user->forceFill(['email_verified_at' => now()])->save();
            }

            $this->commissioners->acceptForUser($invitation, $user);

            return $user->fresh()->load(['store', 'commissionerAssignment.store']);
        });
        $tokenValue = $user->createToken('orvex-web', ['*'], now()->addDay())->plainTextToken;
        $payload = $this->userData->autenticarYPayload($user);

        return response()->json([
            'message' => 'Invitación aceptada. Tu cuenta está activa y ya puedes gestionar tus comisiones.',
            'token' => $tokenValue,
            'session' => 'cookie',
            'user' => $payload,
            'redirect_to' => '/commissioner/dashboard',
            'commissioner' => [
                'id' => $user->id,
                'store_id' => $invitation->store_id,
                'referral_code' => $invitation->referral_code,
                'commission_rate' => (float) $invitation->commission_rate,
                'status' => 'active',
            ],
        ]);
    }

    public function adminIndex(): JsonResponse
    {
        return response()->json(['commissioners' => StoreComisionista::query()
            ->with(['store:id,name,slug', 'user:id,name,email'])
            ->latest()
            ->get()
            ->map(fn (StoreComisionista $item): array => $this->payload($item))]);
    }

    public function adminInvite(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'store_id' => ['required', 'integer', Rule::exists('stores', 'id')->where('approval_status', 'approved')],
        ]);
        $store = Store::query()->findOrFail($validated['store_id']);

        return $this->createInvitation($request, $store, true);
    }

    public function adminRevoke(StoreComisionista $invitation): JsonResponse
    {
        DB::transaction(function () use ($invitation): void {
            $locked = StoreComisionista::query()->lockForUpdate()->findOrFail($invitation->id);
            $locked->forceFill(['status' => 'revoked', 'active_store_id' => null])->save();
            if ($locked->user_id) {
                $locked->user?->tokens()->delete();
                $locked->user?->commissionerAssignment()->delete();
            }
        });

        return response()->json(['message' => 'Acceso del comisionista revocado.']);
    }

    private function approvedOwnerStore(User $owner): Store
    {
        $store = Store::query()->where('owner_user_id', $owner->id)->first();
        abort_unless(
            $store && $store->approval_status === 'approved' && $store->status === 'active',
            403,
            'La tienda debe estar aprobada y activa para gestionar comisionistas.',
        );

        return $store;
    }

    private function createInvitation(Request $request, Store $store, bool $admin = false): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email:rfc', 'max:255'],
            'commission_rate' => ['sometimes', 'numeric', 'in:5'],
            'user_id' => ['nullable', 'integer', Rule::exists('users', 'id')],
        ]);
        $email = mb_strtolower($validated['email']);
        $existing = StoreComisionista::query()
            ->where('store_id', $store->id)
            ->where('email', $email)
            ->whereIn('status', ['pending', 'active'])
            ->first();
        if ($existing) {
            throw ValidationException::withMessages([
                'email' => ['Ya existe una invitación pendiente o activa para este correo en la tienda.'],
            ]);
        }

        $existingUser = isset($validated['user_id'])
            ? User::query()->findOrFail($validated['user_id'])
            : User::query()->where('email', $email)->first();
        if ($existingUser && mb_strtolower($existingUser->email) !== $email) {
            throw ValidationException::withMessages(['email' => ['El usuario seleccionado no coincide con el correo indicado.']]);
        }
        if ($existingUser && in_array($existingUser->role, ['admin', 'b2b_customer'], true)) {
            throw ValidationException::withMessages(['email' => ['No se puede invitar una cuenta de administrador o mayorista.']]);
        }
        $existingAssignment = $existingUser?->commissionerAssignment;
        if ($existingUser?->role === 'commissioner'
            && $existingAssignment
            && $existingAssignment->assignment_scope_key !== 'store:'.$store->id) {
            throw ValidationException::withMessages(['email' => ['Este comisionista ya está asignado exclusivamente a otra tienda.']]);
        }

        $invitationData = [
            'store_id' => $store->id,
            'user_id' => $existingUser?->id,
            'email' => $email,
            'commission_rate' => 5,
            'referral_code' => 'ST-'.strtoupper(Str::random(8)),
            'invite_token' => Str::random(64),
            'status' => 'pending',
            'invited_at' => now(),
            'accepted_at' => null,
        ];
        $invitation = StoreComisionista::query()
            ->where('store_id', $store->id)
            ->where('email', $email)
            ->where('status', 'revoked')
            ->first();
        if ($invitation) {
            $invitation->forceFill($invitationData)->save();
        } else {
            $invitation = StoreComisionista::query()->create($invitationData);
        }

        $this->emails->comisionistaInvitado($invitation->load('store'));

        return response()->json([
            'message' => 'Invitación comercial enviada al correo indicado.',
            'invitation' => $this->payload($invitation->fresh(['store', 'user'])),
        ], 201);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function listing(Store $store): array
    {
        return StoreComisionista::query()
            ->with('user:id,name,email')
            ->where('store_id', $store->id)
            ->latest()
            ->get()
            ->map(fn (StoreComisionista $item): array => $this->payload($item->setRelation('store', $store)))
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(StoreComisionista $item): array
    {
        return [
            'id' => $item->id,
            'store_id' => $item->store_id,
            'store_name' => $item->store?->name,
            'user_id' => $item->user_id,
            'name' => $item->user?->name,
            'email' => $item->email,
            'commission_rate' => (float) $item->commission_rate,
            'referral_code' => $item->referral_code,
            'invite_token' => $item->invite_token,
            'invite_url' => \App\Support\OrvexUrl::base().'/?invite='.rawurlencode($item->invite_token),
            'referral_url' => \App\Support\OrvexUrl::base().'/tienda/'.rawurlencode((string) $item->store?->slug).'?ref='.rawurlencode($item->referral_code),
            'status' => $item->status,
            'invited_at' => $item->invited_at?->toISOString(),
            'accepted_at' => $item->accepted_at?->toISOString(),
        ];
    }
}
