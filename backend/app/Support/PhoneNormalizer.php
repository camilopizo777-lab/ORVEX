<?php

namespace App\Support;

/** Normaliza teléfonos de los cuatro países soportados a E.164. */
final class PhoneNormalizer
{
    private const INDICATIVOS = [
        'CO' => '+57',
        'VE' => '+58',
        'EC' => '+593',
        'PA' => '+507',
    ];

    private const LONGITUDES = [
        '+57' => 13, // +57 + 10 dígitos
        '+58' => 13, // +58 + 10 dígitos
        '+593' => 13, // +593 + 9 dígitos
        '+507' => 12, // +507 + 8 dígitos
    ];

    private const NOMBRES = [
        'COLOMBIA' => 'CO', 'CO' => 'CO',
        'VENEZUELA' => 'VE', 'VE' => 'VE',
        'ECUADOR' => 'EC', 'EC' => 'EC',
        'PANAMÁ' => 'PA', 'PANAMA' => 'PA', 'PA' => 'PA',
    ];

    public static function indicativo(string $pais): ?string
    {
        $clave = self::NOMBRES[mb_strtoupper($pais, 'UTF-8')] ?? null;

        return $clave ? self::INDICATIVOS[$clave] : null;
    }

    /** Devuelve el teléfono en E.164 o null si no es válido para el país. */
    public static function normalizar(string $telefono, string $pais): ?string
    {
        $indicativo = self::indicativo($pais);
        if (! $indicativo) {
            return null;
        }

        $soloDigitos = preg_replace('/\D+/', '', $telefono) ?? '';
        $digitosIndicativo = ltrim($indicativo, '+');

        // Si ya trae el indicativo, quitarlo para evitar duplicarlo.
        if (str_starts_with($soloDigitos, $digitosIndicativo)) {
            $soloDigitos = substr($soloDigitos, strlen($digitosIndicativo));
        }

        // Prefijo nacional (0) común en CO/VE/EC.
        $soloDigitos = ltrim($soloDigitos, '0');
        if ($soloDigitos === '') {
            return null;
        }

        $normalizado = $indicativo.$soloDigitos;
        $longitud = self::LONGITUDES[$indicativo] ?? 0;

        return strlen($normalizado) === $longitud ? $normalizado : null;
    }

    /** Normaliza un identificador que puede ser teléfono o correo. */
    public static function desdeIdentificador(string $identificador): ?string
    {
        if (str_contains($identificador, '@')) {
            return null;
        }
        $digitos = preg_replace('/\D+/', '', $identificador) ?? '';
        if (strlen($digitos) < 8) {
            return null;
        }
        foreach (self::INDICATIVOS as $indicativo) {
            $sinIndicativo = ltrim($digitos, ltrim($indicativo, '+'));
            if (str_starts_with($digitos, ltrim($indicativo, '+')) || strlen($digitos) >= 10) {
                return self::normalizar($digitos, array_search($indicativo, self::INDICATIVOS, true) ?: 'CO');
            }
        }

        return self::normalizar($digitos, 'CO');
    }
}
