<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Política de verificación y segundo factor (AI-QA-2.0)
    |--------------------------------------------------------------------------
    | Valores auditables y versionados: nunca depender de defaults implícitos.
    */
    // En testing se auto-verifica para no exigir correo real (comportamiento histórico).
    'require_email_verification' => env('REQUIRE_EMAIL_VERIFICATION', env('APP_ENV') !== 'testing'),
    'force_2fa' => env('FORCE_2FA', env('APP_ENV') !== 'testing'),

];
