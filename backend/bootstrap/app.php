<?php

use App\Http\Middleware\EnsureIdempotency;
use App\Http\Middleware\EnsureApprovedB2B;
use App\Http\Middleware\EnsureUserHasRole;
use App\Http\Middleware\HardenApiRequests;
use App\Http\Middleware\LogAdminActivity;
use App\Http\Middleware\RecordApiRequest;
use App\Http\Middleware\VerifyApiOrigin;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;
use Symfony\Component\HttpKernel\Exception\MethodNotAllowedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'idempotency' => EnsureIdempotency::class,
            'role' => EnsureUserHasRole::class,
            'approved.b2b' => EnsureApprovedB2B::class,
            'verify.api.origin' => VerifyApiOrigin::class,
            'log.admin.activity' => LogAdminActivity::class,
        ]);
        $middleware->api(prepend: [
            EnsureFrontendRequestsAreStateful::class,
            HardenApiRequests::class,
            RecordApiRequest::class,
            'throttle:api',
            'verify.api.origin',
        ]);
        $middleware->redirectGuestsTo(
            fn (Request $request) => $request->is('api/*') ? null : '/login',
        );
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        $exceptions->render(function (AuthenticationException $exception, Request $request) {
            if ($request->is('api/*')) {
                return response()->json([
                    'message' => 'Tu sesión ha expirado. Inicia sesión nuevamente.',
                ], 401);
            }

            return null;
        });

        $exceptions->render(function (ThrottleRequestsException $exception, Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'message' => 'Demasiados intentos. Espera un momento e inténtalo de nuevo.',
                ], 429, $exception->getHeaders());
            }

            return null;
        });

        // TC-API-*: cualquier 404/405 bajo /api debe ser JSON limpio, nunca HTML
        // ni un stacktrace (el auditor envía peticiones sin Accept: application/json).
        $exceptions->render(function (NotFoundHttpException|MethodNotAllowedHttpException $exception, Request $request) {
            if ($request->is('api/*')) {
                return response()->json([
                    'message' => $exception instanceof MethodNotAllowedHttpException
                        ? 'Método HTTP no permitido para este endpoint.'
                        : 'Recurso no encontrado.',
                ], $exception instanceof MethodNotAllowedHttpException ? 405 : 404);
            }

            return null;
        });

        $exceptions->render(function (ValidationException $exception, Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'message' => 'Revisa los datos ingresados.',
                    'errors' => $exception->errors(),
                ], 422);
            }

            return null;
        });

        $exceptions->render(function (\Throwable $exception, Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                if ($exception instanceof HttpExceptionInterface
                    || $exception instanceof HttpResponseException
                    || $exception instanceof AuthorizationException) {
                    return null;
                }

                return response()->json([
                    'message' => 'Ocurrió un error interno al procesar tu solicitud. Inténtalo nuevamente en unos segundos.',
                ], 500);
            }

            return null;
        });
    })->create();
