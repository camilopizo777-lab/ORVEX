<?php

/*
|--------------------------------------------------------------------------
| CORS
|--------------------------------------------------------------------------
|
| El frontend se sirve desde el mismo origen que la API (nginx hace proxy de
| /api), por lo que no se necesita un comodín. Restringimos los orígenes a los
| dominios declarados explícitamente para reducir la superficie de ataque.
|
| Define CORS_ALLOWED_ORIGINS como lista separada por comas, por ejemplo:
| CORS_ALLOWED_ORIGINS="https://orvex.proyectoscampus.top,https://www.orvex.proyectoscampus.top"
|
*/

$allowedOrigins = array_values(array_filter(array_map(
    'trim',
    explode(',', (string) env('CORS_ALLOWED_ORIGINS', (string) env('APP_URL', ''))),
)));

return [

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],

    'allowed_origins' => $allowedOrigins,

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['Accept', 'Authorization', 'Content-Type', 'Origin', 'X-Requested-With'],

    'exposed_headers' => [],

    'max_age' => 86400,

    'supports_credentials' => true,

];
