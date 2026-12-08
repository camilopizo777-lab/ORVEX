<?php

namespace App\Http\Middleware;

use App\Models\ActivityLog;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class LogAdminActivity
{
    private const SENSITIVE = ['password', 'password_confirmation', 'current_password', 'token', 'secret', 'api_key', 'logo'];

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
            $payload = $this->sanitize($request->except(self::SENSITIVE));
            unset($payload['_method']);

            ActivityLog::create([
                'user_id' => $request->user()?->id,
                'action' => $request->method(),
                'route' => $request->path(),
                'ip' => $request->ip(),
                'user_agent' => substr((string) $request->userAgent(), 0, 500),
                'metadata' => ['payload' => $payload, 'status' => $response->getStatusCode()],
            ]);
        }

        return $response;
    }

    private function sanitize(mixed $value): mixed
    {
        if (is_array($value)) {
            $clean = [];
            foreach ($value as $key => $item) {
                $clean[$key] = $this->sanitize($item);
            }
            return $clean;
        }

        if (is_object($value)) {
            return method_exists($value, 'getClientOriginalName')
                ? '[archivo: '.$value->getClientOriginalName().']'
                : '[objeto]';
        }

        if (is_bool($value) || is_int($value) || is_float($value) || is_string($value) || $value === null) {
            return $value;
        }

        return null;
    }
}
