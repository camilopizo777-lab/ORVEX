<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'wompi' => (function (): array {
        $publicKey = (string) env('WOMPI_PUBLIC_KEY', '');
        // Sandbox se deriva del prefijo de la llave, con override explícito.
        $sandbox = str_starts_with($publicKey, 'pub_test_')
            ? true
            : (str_starts_with($publicKey, 'pub_prod_') ? false : (bool) env('WOMPI_SANDBOX', true));

        return [
            'public_key' => $publicKey,
            'private_key' => env('WOMPI_PRIVATE_KEY'),
            'integrity_secret' => env('WOMPI_INTEGRITY_SECRET'),
            'events_secret' => env('WOMPI_EVENTS_SECRET'),
            'sandbox' => $sandbox,
            'base_url' => $sandbox ? 'https://sandbox.wompi.co/v1' : 'https://production.wompi.co/v1',
            'checkout_url' => $sandbox ? 'https://checkout.wompi.co/widget.js' : 'https://checkout.wompi.co/widget.js',
            'redirect_url' => env('WOMPI_REDIRECT_URL'),
        ];
    })(),

    'n99_envios' => [
        'base_url' => rtrim((string) env('N99_ENVIOS_BASE_URL', 'https://api.99envios.co'), '/'),
        'api_key' => env('N99_ENVIOS_API_KEY'),
        'hmac_secret' => env('N99_ENVIOS_HMAC_SECRET'),
        'environment' => env('N99_ENVIOS_ENVIRONMENT', 'production'),
        'branch_id' => env('N99_ENVIOS_BRANCH_ID'),
        'webhook_tenant_id' => env('N99_ENVIOS_TENANT_ID'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

];
