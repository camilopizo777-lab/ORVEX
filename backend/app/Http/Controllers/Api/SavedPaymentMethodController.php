<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SavedPaymentMethod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Tarjetas guardadas del cliente ordinario (solo últimos 4 dígitos, nunca datos reales). */
class SavedPaymentMethodController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json([
            'payment_methods' => $request->user()->savedPaymentMethods()
                ->orderByDesc('is_default')
                ->orderBy('id')
                ->get()
                ->map(fn (SavedPaymentMethod $method): array => $method->payload()),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'label' => ['required', 'string', 'max:80'],
            'brand' => ['required', 'string', 'max:30', Rule::in(['visa', 'mastercard', 'amex', 'other'])],
            'last_four' => ['required', 'string', 'size:4', 'regex:/^\d{4}$/'],
            'expiry_month' => ['required', 'integer', 'min:1', 'max:12'],
            'expiry_year' => ['required', 'integer', 'min:2026', 'max:2100'],
            'is_default' => ['nullable', 'boolean'],
        ]);

        $user = $request->user();
        if (! empty($validated['is_default'])) {
            $user->savedPaymentMethods()->update(['is_default' => false]);
        }

        $method = $user->savedPaymentMethods()->create($validated);

        return response()->json([
            'message' => 'Tarjeta guardada.',
            'payment_method' => $method->payload(),
        ], 201);
    }

    public function destroy(Request $request, SavedPaymentMethod $savedPaymentMethod): JsonResponse
    {
        abort_unless($savedPaymentMethod->user_id === $request->user()->id, 404);

        $savedPaymentMethod->delete();

        return response()->json(['message' => 'Tarjeta eliminada.']);
    }
}
