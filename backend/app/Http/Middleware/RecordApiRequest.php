<?php

namespace App\Http\Middleware;

use App\Models\ApiRequestLog;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Illuminate\Support\Str;

/**
 * Asigna un identificador de correlación a cada petición API y registra
 * método, ruta, estado, duración, IP y usuario para observabilidad.
 */
class RecordApiRequest
{
    public function handle(Request $request, Closure $next): Response
    {
        $requestId = (string) Str::uuid();
        $started = microtime(true);

        $request->headers->set('X-Request-Id', $requestId);

        $response = $next($request);
        $response->headers->set('X-Request-Id', $requestId);

        $path = $request->path();
        $excluidas = ['api/health', 'api/media/'];

        if (! str_starts_with($path, 'api/') || str_starts_with($path, $excluidas[0]) || str_starts_with($path, $excluidas[1])) {
            return $response;
        }

        try {
            ApiRequestLog::create([
                'request_id' => $requestId,
                'user_id' => $request->user()?->id,
                'method' => $request->method(),
                'route' => substr($path, 0, 255),
                'status' => $response->getStatusCode(),
                'duration_ms' => (int) round((microtime(true) - $started) * 1000),
                'ip' => $request->ip(),
            ]);
        } catch (\Throwable) {
            // La observabilidad nunca debe romper la respuesta real.
        }

        return $response;
    }
}
