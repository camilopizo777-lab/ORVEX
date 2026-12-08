<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\TotpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TwoFactorController extends Controller
{
    public function status(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'enabled' => (bool) $user->two_factor_confirmed_at,
            'pendiente' => (bool) $user->two_factor_secret && ! $user->two_factor_confirmed_at,
        ]);
    }

    public function setup(Request $request): JsonResponse
    {
        $user = $request->user();
        $secret = TotpService::generateSecret();
        $user->forceFill([
            'two_factor_secret' => encrypt($secret),
            'two_factor_confirmed_at' => null,
        ])->save();

        $url = TotpService::otpauthUrl($secret, $user->email);

        return response()->json([
            'secret' => $secret,
            'url' => $url,
            'qr' => 'data:image/svg+xml;base64,'.base64_encode(TotpService::qrCodeSvg($url)),
            'message' => 'Escanea el código con tu aplicación autenticadora y confirma con un código de 6 dígitos.',
        ]);
    }

    public function confirm(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'size:6'],
        ]);

        $user = $request->user();
        if (! $user->two_factor_secret) {
            return response()->json(['message' => 'No hay una configuración pendiente.'], 422);
        }

        $secret = decrypt($user->two_factor_secret);
        if (! TotpService::verify($secret, $validated['code'])) {
            return response()->json(['message' => 'El código no es válido o venció. Intenta con uno nuevo.'], 422);
        }

        $codes = TotpService::generateRecoveryCodes();
        $user->forceFill([
            'two_factor_confirmed_at' => now(),
            'two_factor_recovery_codes' => encrypt($codes),
        ])->save();

        return response()->json([
            'message' => 'Verificación en dos pasos activada correctamente.',
            'recovery_codes' => $codes,
        ]);
    }

    public function disable(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'password' => ['required', 'string'],
        ]);

        if (! password_verify($validated['password'], $request->user()->password)) {
            return response()->json(['message' => 'La contraseña no es correcta.'], 422);
        }

        $request->user()->forceFill([
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ])->save();

        return response()->json(['message' => 'Verificación en dos pasos desactivada.']);
    }

    public function verifyLogin(Request $request): JsonResponse
    {
        // El flujo de login con 2FA se resuelve en AuthController::login;
        // este endpoint queda disponible para futuras extensiones.
        return response()->json(['message' => 'Método no disponible.'], 404);
    }
}
