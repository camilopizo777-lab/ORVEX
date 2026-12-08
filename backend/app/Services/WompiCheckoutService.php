<?php

namespace App\Services;

use App\Models\Order;
use App\Models\StoreOrder;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/** Paramétrica canónica y verificación activa de transacciones Wompi. */
class WompiCheckoutService
{
    /** @return array<string, mixed> */
    public function parametros(Order|StoreOrder $orden, string $prefijo = 'B2B', ?string $referencia = null): array
    {
        $publicKey = (string) config('services.wompi.public_key');
        $integrity = (string) config('services.wompi.integrity_secret');
        if ($publicKey === '' || $integrity === '' || str_contains($publicKey, 'REEMPLAZAR')) {
            throw new RuntimeException('Wompi no está configurado. Revisa WOMPI_PUBLIC_KEY y WOMPI_INTEGRITY_SECRET.');
        }

        $id = (int) $orden->id;
        $referencia = $referencia ?: ($orden->wompi_reference ?: sprintf('ORVEX-%s-%d-%d', $prefijo, $id, time()));
        $amountInCents = (int) round(((float) $orden->total) * 100);
        $moneda = (string) ($orden->currency ?: 'COP');
        $firma = hash('sha256', $referencia.$amountInCents.$moneda.$integrity);

        return [
            'public_key' => $publicKey,
            'currency' => $moneda,
            'amount_in_cents' => $amountInCents,
            'reference' => $referencia,
            'signature_integrity' => $firma,
            'redirect_url' => config('services.wompi.redirect_url') ?: url('/wompi/resultado'),
            'sandbox' => (bool) config('services.wompi.sandbox'),
            'customer_email' => $orden->customer_email ?? $orden->customer?->email ?? '',
            'customer_name' => $orden->customer_name ?? $orden->customer?->name ?? '',
            'customer_phone' => $orden->shipping_phone ?? $orden->customer_phone ?? $orden->customer?->phone ?? '',
        ];
    }

    /**
     * Consulta activa a Wompi como respaldo inmediato cuando el usuario vuelve
     * por redirect_url y el webhook aún no ha llegado.
     *
     * @return array<string, mixed>|null
     */
    public function verificar(string $reference): ?array
    {
        $token = (string) config('services.wompi.private_key');
        $base = rtrim((string) config('services.wompi.base_url'), '/');
        if ($token === '' || str_contains($token, 'REEMPLAZAR')) {
            return null;
        }

        $respuesta = Http::withToken($token)
            ->acceptJson()
            ->timeout(10)
            ->get($base.'/transactions', ['reference' => $reference]);

        if (! $respuesta->successful()) {
            return null;
        }

        $datos = $respuesta->json();
        $transaccion = is_array($datos['data'] ?? null) ? $datos['data'][0] ?? null : null;
        if (! is_array($transaccion)) {
            $transaccion = is_array($datos['transaction'] ?? null) ? $datos['transaction'] : null;
        }

        return $transaccion;
    }

    /** Consulta real por ID de transacción (fuente de verdad bancaria). */
    public function verificarPorId(string $transactionId): ?array
    {
        $token = (string) config('services.wompi.private_key');
        $base = rtrim((string) config('services.wompi.base_url'), '/');
        if ($token === '' || $transactionId === '' || str_contains($token, 'REEMPLAZAR')) {
            return null;
        }

        $respuesta = Http::withToken($token)
            ->acceptJson()
            ->timeout(10)
            ->get($base.'/transactions/'.rawurlencode($transactionId));

        if (! $respuesta->successful()) {
            return null;
        }

        $datos = $respuesta->json();
        $transaccion = $datos['data'] ?? $datos['transaction'] ?? null;

        return is_array($transaccion) ? $transaccion : null;
    }
}
