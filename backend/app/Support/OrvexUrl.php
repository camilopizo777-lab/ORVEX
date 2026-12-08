<?php

namespace App\Support;

class OrvexUrl
{
    public static function base(): string
    {
        $base = rtrim((string) config('app.url'), '/');
        $host = parse_url($base, PHP_URL_HOST);

        return in_array($host, ['localhost', '127.0.0.1', '::1'], true)
            ? 'https://orvex.proyectoscampus.top'
            : $base;
    }
}
