<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DataDeletionRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DataDeletionRequestController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => ['required', 'string', 'min:2', 'max:180'],
            'email' => ['required', 'string', 'email:rfc', 'max:254'],
            'request_type' => ['required', 'in:eliminacion_total,revocatoria_autorizacion,supresion_marketing'],
            'details' => ['nullable', 'string', 'max:2000'],
            'identity_confirmed' => ['required', 'accepted'],
        ]);

        do {
            $reference = sprintf('DEL-%s-%04d', now()->format('Y'), random_int(0, 9999));
        } while (DataDeletionRequest::where('reference', $reference)->exists());

        $deletionRequest = DataDeletionRequest::create([
            ...$validated,
            'reference' => $reference,
            'status' => 'pendiente',
            'ip_address' => $request->ip(),
            'user_agent' => mb_substr((string) $request->userAgent(), 0, 1000),
        ]);

        return response()->json([
            'radicado' => $deletionRequest->reference,
            'message' => 'Tu solicitud fue radicada. ORVEX dará respuesta dentro de los términos legales aplicables.',
            'created_at' => $deletionRequest->created_at?->toISOString(),
        ], 201);
    }
}
