<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Blindaje adicional de la API: rechaza cabeceras/Payloads malformados antes
 * de llegar a los controladores. No sustituye a Sanctum CSRF ni al CSP.
 */
class HardenApiRequests
{
    private const ESCRITURA = ['POST', 'PUT', 'PATCH', 'DELETE'];

    public function handle(Request $request, Closure $next): Response
    {
        $ruta = $request->path();

        // Los webhooks llegan desde pasarelas externas: sólo validamos tamaño.
        $esWebhook = str_contains($ruta, 'webhook');
        $longitud = strlen($request->getContent());
        if ($longitud > 2 * 1024 * 1024) {
            return response()->json(['message' => 'Payload demasiado grande.'], Response::HTTP_REQUEST_ENTITY_TOO_LARGE);
        }

        if ($esWebhook) {
            return $next($request);
        }

        if (in_array($request->method(), self::ESCRITURA, true)) {
            $contentType = strtolower((string) $request->headers->get('Content-Type'));
            if ($longitud > 0 && ! str_contains($contentType, 'application/json')
                && ! str_contains($contentType, 'multipart/form-data')
                && ! str_contains($contentType, 'application/x-www-form-urlencoded')) {
                return response()->json(['message' => 'Content-Type no permitido.'], Response::HTTP_UNSUPPORTED_MEDIA_TYPE);
            }

            // Cabeceras de intención: si el cliente las declara, deben ser coherentes.
            $requestedWith = $request->headers->get('X-Requested-With');
            if ($requestedWith !== null && $requestedWith !== 'XMLHttpRequest') {
                return response()->json(['message' => 'Cabecera X-Requested-With no válida.'], Response::HTTP_BAD_REQUEST);
            }

            // Los clientes cookie-based siempre envían Origin/Referer del mismo host.
            $origin = $request->headers->get('Origin') ?: $request->headers->get('Referer');
            if ($origin && $request->cookies->has(config('session.cookie', 'laravel_session'))) {
                $hostOrigen = parse_url($origin, PHP_URL_HOST);
                $hostEsperado = $request->getHost();
                if ($hostOrigen && $hostOrigen !== $hostEsperado) {
                    return response()->json(['message' => 'Origen no permitido.'], Response::HTTP_FORBIDDEN);
                }
            }
        }

        $respuesta = $next($request);
        $respuesta->headers->set('X-Content-Type-Options', 'nosniff');
        $respuesta->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');

        return $respuesta;
    }
}
