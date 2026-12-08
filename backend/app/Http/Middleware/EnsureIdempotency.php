<?php

namespace App\Http\Middleware;

use App\Models\IdempotencyKey;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

/**
 * Idempotencia atómica (AI-QA-2.0): la clave se reserva ANTES de ejecutar la
 * acción, con UNIQUE(key, endpoint, scope). Elimina la race condition en la
 * creación de órdenes bajo 20-30 usuarios concurrentes.
 */
class EnsureIdempotency
{
    /** @param Closure(Request): Response $next */
    public function handle(Request $request, Closure $next, string $endpoint): Response
    {
        $clave = $request->header('Idempotency-Key');
        if (! is_string($clave) || $clave === '') {
            return $next($request);
        }
        if (! preg_match('/^[A-Za-z0-9_-]{8,120}$/', $clave)) {
            return response()->json(['message' => 'Idempotency-Key no válida.'], 422);
        }

        $scope = $this->scope($request);

        // Reserva atómica con INSERT OR IGNORE: una sola sentencia (sin
        // transacción DEFERRED) evita "database is locked" bajo 25 escrituras.
        $ahora = now();
        DB::table('idempotency_keys')->insertOrIgnore([
            'key' => $clave,
            'endpoint' => $endpoint,
            'scope' => $scope,
            'user_id' => $request->user()?->id,
            'response_body' => '{}',
            'response_status' => 0,
            'expires_at' => $ahora->copy()->addDay(),
            'created_at' => $ahora,
            'updated_at' => $ahora,
        ]);
        $registro = IdempotencyKey::query()
            ->where('key', $clave)->where('endpoint', $endpoint)->where('scope', $scope)
            ->firstOrFail();

        if ($registro->response_status > 0) {
            return response()->json($registro->response_body, $registro->response_status)
                ->header('X-Idempotent-Replay', 'true');
        }

        // Lock distribuido: un solo hilo ejecuta la operación; los demás
        // esperan hasta 10 s y replayean la respuesta cacheada (AI-QA-2.0).
        $nombreLock = 'idem:'.hash('sha256', $clave.'|'.$endpoint.'|'.$scope);
        $respuesta = Cache::lock($nombreLock, 15)->block(10, function () use ($next, $request, $clave, $endpoint, $scope): Response {
            $registro = IdempotencyKey::query()
                ->where('key', $clave)->where('endpoint', $endpoint)->where('scope', $scope)
                ->firstOrFail();
            if ($registro->response_status > 0) {
                return response()->json($registro->response_body, $registro->response_status)
                    ->header('X-Idempotent-Replay', 'true');
            }

            $respuesta = $next($request);
            if ($respuesta instanceof JsonResponse && $respuesta->getStatusCode() < 500) {
                $registro->update([
                    'response_body' => $respuesta->getData(true),
                    'response_status' => $respuesta->getStatusCode(),
                ]);
            } else {
                $registro->delete();
            }

            return $respuesta;
        });

        if ($respuesta === null) {
            // Timeout del lock: degradación elegante, never 500.
            return response()->json(['message' => 'Operación en curso, reintenta.'], 409);
        }

        return $respuesta;
    }

    /** Usuario autenticado o hash estable de IP+UA para visitantes anónimos. */
    private function scope(Request $request): string
    {
        $usuario = $request->user();
        if ($usuario !== null) {
            return 'u'.$usuario->id;
        }

        return 'g'.substr(hash('sha256', ($request->ip() ?? 'anon').'|'.($request->userAgent() ?? '')), 0, 24);
    }
}
