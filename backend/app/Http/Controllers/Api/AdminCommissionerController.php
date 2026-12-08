<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CommissionerStoreAssignment;
use App\Models\User;
use App\Services\StoreCommissionerAssignmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminCommissionerController extends Controller
{
    public function __construct(private readonly StoreCommissionerAssignmentService $assignments) {}

    public function index(): JsonResponse
    {
        return response()->json([
            'commissioners' => User::query()
                ->where('role', 'commissioner')
                ->whereHas('commissionerAssignment', fn ($query) => $query
                    ->whereNull('store_id')
                    ->where('assignment_scope_key', 'orvex:principal'))
                ->with('commissionerAssignment.store:id,name,slug')
                ->orderBy('name')
                ->get(['id', 'name', 'email', 'must_change_password'])
                ->map(fn (User $user): array => self::payload($user)),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $existingUser = User::query()->where('email', mb_strtolower((string) $request->input('email')))->first();
        $validated = $request->validate([
            'full_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email:rfc', 'max:255'],
            'document_id' => ['required', 'string', 'max:80', Rule::unique('users', 'document_id')->ignore($existingUser?->id)],
        ]);
        $commissioner = $this->assignments->assign(
            $validated['full_name'],
            $validated['email'],
            $validated['document_id'],
            null,
        );

        return response()->json([
            'message' => 'Comisionista asignado. Enviamos sus credenciales temporales al correo indicado.',
            'commissioner' => self::payload($commissioner),
        ], 201);
    }

    public function revokePrincipal(User $user): JsonResponse
    {
        abort_unless($user->role === 'commissioner', 404);
        $assignment = $user->commissionerAssignment()
            ->whereNull('store_id')
            ->where('assignment_scope_key', 'orvex:principal')
            ->firstOrFail();
        $assignment->delete();
        $user->tokens()->delete();

        return response()->json(['message' => 'La asignación del comisionista de ORVEX Principal fue revocada.']);
    }

    private static function payload(User $user): array
    {
        $store = $user->commissionerAssignment?->store;

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'must_change_password' => $user->must_change_password,
            'ref_code' => $user->ref_code,
            'store' => $store ? [
                'id' => $store->id,
                'name' => $store->name,
                'slug' => $store->slug,
                'url' => '/'.$store->slug,
            ] : null,
        ];
    }
}
