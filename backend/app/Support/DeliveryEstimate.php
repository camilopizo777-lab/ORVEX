<?php

namespace App\Support;

use Illuminate\Support\Carbon;

/**
 * Estimaciones de entrega y coordenadas de referencia.
 * No consulta servicios externos: trabaja con una tabla local de ciudades.
 */
final class DeliveryEstimate
{
    /** @var array<string, int> */
    private const DIAS_POR_PAIS = [
        'Colombia' => 4,
        'Venezuela' => 7,
        'Ecuador' => 6,
        'Panamá' => 6,
    ];

    /** @var array<string, int> */
    private const DIAS_POR_CIUDAD = [
        'bogotá' => 2,
        'bogota' => 2,
        'medellín' => 3,
        'medellin' => 3,
        'cali' => 3,
        'barranquilla' => 4,
        'cartagena' => 4,
        'bucaramanga' => 4,
        'ibagué' => 2,
        'ibague' => 2,
        'pereira' => 3,
        'villavicencio' => 3,
    ];

    /** @var array<string, array{lat: float, lng: float}> */
    private const COORDENADAS = [
        'bogotá' => ['lat' => 4.7110, 'lng' => -74.0721],
        'bogota' => ['lat' => 4.7110, 'lng' => -74.0721],
        'medellín' => ['lat' => 6.2442, 'lng' => -75.5812],
        'medellin' => ['lat' => 6.2442, 'lng' => -75.5812],
        'cali' => ['lat' => 3.4516, 'lng' => -76.5320],
        'barranquilla' => ['lat' => 10.9685, 'lng' => -74.7813],
        'cartagena' => ['lat' => 10.3910, 'lng' => -75.4794],
        'bucaramanga' => ['lat' => 7.1193, 'lng' => -73.1227],
        'ibagué' => ['lat' => 4.4445, 'lng' => -75.0665],
        'ibague' => ['lat' => 4.4445, 'lng' => -75.0665],
        'pereira' => ['lat' => 4.8138, 'lng' => -75.6961],
        'villavicencio' => ['lat' => 4.1420, 'lng' => -73.6266],
    ];

    /** @var array<string, array{lat: float, lng: float}> */
    private const COORDENADAS_PAIS = [
        'Colombia' => ['lat' => 4.5709, 'lng' => -74.2973],
        'Venezuela' => ['lat' => 6.4238, 'lng' => -66.5897],
        'Ecuador' => ['lat' => -1.8312, 'lng' => -78.1834],
        'Panamá' => ['lat' => 8.5379, 'lng' => -80.7821],
    ];

    public static function para(string $pais, ?string $ciudad = null): Carbon
    {
        $clave = self::normalizar($ciudad);
        $dias = ($clave && isset(self::DIAS_POR_CIUDAD[$clave]))
            ? self::DIAS_POR_CIUDAD[$clave]
            : (self::DIAS_POR_PAIS[$pais] ?? 7);

        return now()->addDays($dias)->setTime(17, 0);
    }

    /**
     * @return array{lat: float, lng: float, etiqueta: string}
     */
    public static function coordenadas(string $pais, ?string $ciudad = null): array
    {
        $clave = self::normalizar($ciudad);
        $punto = ($clave && isset(self::COORDENADAS[$clave]))
            ? self::COORDENADAS[$clave]
            : (self::COORDENADAS_PAIS[$pais] ?? self::COORDENADAS_PAIS['Colombia']);

        return [
            'lat' => $punto['lat'],
            'lng' => $punto['lng'],
            'etiqueta' => $ciudad ?: $pais,
        ];
    }

    private static function normalizar(?string $valor): ?string
    {
        if (! $valor) {
            return null;
        }
        $valor = mb_strtolower(trim($valor));

        return $valor === '' ? null : $valor;
    }
}
