<?php

use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Laravel\Sanctum\Http\Middleware\AuthenticateSession;
use Laravel\Sanctum\Sanctum;

return [

    /*
    |--------------------------------------------------------------------------
    | Stateful Domains
    |--------------------------------------------------------------------------
    |
    | Dominios que reciben autenticación stateful (cookies HttpOnly de Sanctum).
    | Se incluye explícitamente el dominio de producción para que el frontend
    | SPA pueda.validar la sesión aunque APP_URL apunte a localhost en el
    | contenedor. SANCTUM_STATEFUL_DOMAINS permite ampliar la lista por entorno.
    |
    */

    'stateful' => array_values(array_unique(array_filter(explode(',',
        env(
            'SANCTUM_STATEFUL_DOMAINS',
            implode(',', [
                'localhost',
                'localhost:3000',
                '127.0.0.1',
                '127.0.0.1:8000',
                '127.0.0.1:4186',
                '::1',
                'orvex.proyectoscampus.top',
                Sanctum::currentApplicationUrlWithPort(),
            ]),
        )
    )))),

    'guard' => ['web'],

    'expiration' => null,

    'token_prefix' => 'ORVEX_',

    'middleware' => [
        'authenticate_session' => AuthenticateSession::class,
        'encrypt_cookies' => EncryptCookies::class,
        'validate_csrf_token' => ValidateCsrfToken::class,
    ],

];
