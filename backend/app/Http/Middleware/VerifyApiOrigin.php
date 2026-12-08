<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Defensa adicional contra CSRF: rechaza peticiones de escritura que declaran
 * un Origin distinto al origen permitido. Las peticiones sin Origin (webhooks,
 * clientes móvil, curl) no se bloquean: no pueden adjuntar cookies de sesión.
 */
class VerifyApiOrigin
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
            return $next($request);
        }

        $origin = $request->headers->get('Origin');
        if (! $origin) {
            return $next($request);
        }

        // En desarrollo, permitir peticiones desde localhost sin depender de CORS env.
        if (app()->environment(['local', 'testing'])
            && in_array(parse_url($origin, PHP_URL_HOST), ['localhost', '127.0.0.1'], true)) {
            return $next($request);
        }

        $allowed = collect(config('cors.allowed_origins', []))
            ->filter()
            ->map(fn ($item) => rtrim((string) $item, '/'));

        if (! $allowed->contains(rtrim((string) $origin, '/'))) {
            return response()->json(['message' => 'Origen no permitido.'], Response::HTTP_FORBIDDEN);
        }

        return $next($request);
    }
}
