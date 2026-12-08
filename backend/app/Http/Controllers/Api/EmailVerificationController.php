<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\EmailOtpService;
use App\Services\UserDataService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/** Segundo factor por OTP de correo para la cuenta administradora principal. */
class EmailVerificationController extends Controller
{
    public function __construct(
        private readonly EmailOtpService $otp,
        private readonly UserDataService $userData,
    ) {}

    /**
     * Devuelve la misma estructura que un login exitoso y deja una sesión web válida.
     *
     * @return array<string, mixed>
     */
    private function respuestaAutenticada(User $usuario, string $mensaje): array
    {
        $token = $usuario->createToken('orvex-web', ['*'], now()->addDay());

        return [
            'message' => $mensaje,
            'token' => $token->plainTextToken,
            'session' => 'cookie',
            'user' => $this->userData->autenticarYPayload($usuario),
        ];
    }

    /** Segundo factor: valida la contraseña y emite un challenge token de 5 min. */
    public function challenge2fa(Request $request): JsonResponse
    {
        $validado = $request->validate([
            'identifier' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $usuario = User::where('email', mb_strtolower($validado['identifier']))->first();

        if (! $usuario
            || $usuario->email !== 'adminorvex41@gmail.com'
            || $usuario->role !== 'admin'
            || ! \Illuminate\Support\Facades\Hash::check($validado['password'], $usuario->password)) {
            return response()->json(['message' => 'Correo o contraseña incorrectos.'], 422);
        }

        try {
            $this->otp->enviar($usuario);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 429);
        }

        $challenge = Str::random(48);
        Cache::put('2fa:'.$challenge, $usuario->id, now()->addMinutes(5));

        return response()->json([
            'requires_2fa' => true,
            'message' => 'Hemos enviado un código de verificación de 6 dígitos a tu correo registrado.',
            'challenge_token' => $challenge,
            'email' => $usuario->email,
        ]);
    }

    public function resend2fa(Request $request): JsonResponse
    {
        $validado = $request->validate(['challenge_token' => ['required', 'string']]);
        $key = '2fa:'.$validado['challenge_token'];
        $userId = Cache::get($key);
        $usuario = $userId ? User::find($userId) : null;
        if (! $usuario || $usuario->email !== 'adminorvex41@gmail.com' || $usuario->role !== 'admin') {
            return response()->json(['message' => 'El acceso de verificación venció. Inicia sesión de nuevo.'], 422);
        }

        try {
            $this->otp->enviar($usuario);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 429);
        }

        return response()->json(['message' => 'Enviamos un nuevo código de acceso a tu correo.']);
    }

    public function verify2fa(Request $request): JsonResponse
    {
        $validado = $request->validate([
            'challenge_token' => ['required', 'string'],
            'code' => ['required', 'string', 'size:6'],
        ]);

        $clave = '2fa:'.$validado['challenge_token'];
        $userId = Cache::get($clave);
        if (! $userId) {
            return response()->json(['message' => 'El código de acceso venció. Inicia sesión de nuevo.'], 422);
        }

        $usuario = User::findOrFail($userId);
        if ($usuario->email !== 'adminorvex41@gmail.com' || $usuario->role !== 'admin') {
            Cache::forget($clave);
            return response()->json(['message' => 'El acceso de verificación no es válido.'], 403);
        }
        if (! $this->otp->verificar($usuario, $validado['code'])) {
            return response()->json(['message' => 'Código incorrecto, vencido o sin intentos disponibles.'], 422);
        }

        Cache::forget($clave);

        return response()->json($this->respuestaAutenticada($usuario, 'Acceso verificado.'));
    }
}
