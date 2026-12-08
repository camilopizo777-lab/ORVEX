<?php

namespace App\Services\Shipping;

use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Cliente oficial de 99Envíos v2 Developer API.
 *
 * Firma HMAC-SHA256 (Sección 4): canonical = "{ts}.{method}.{path}.{body}",
 * donde body es el JSON crudo enviado (idéntico byte a byte al firmado).
 * Nunca simula respuestas: propaga el error HTTP del proveedor.
 */
class N99EnviosClient
{
    private const PATH_QUOTES = '/api/dev/v1/quotes';

    private const PATH_SHIPMENTS = '/api/dev/v1/shipments';

    private const PATH_BRANCHES = '/api/dev/v1/branches';

    /** @return array<string, mixed> */
    public function getBranches(): array
    {
        return Cache::remember('n99envios:branches', now()->addMinutes(10), function (): array {
            $respuesta = $this->peticion('GET', self::PATH_BRANCHES);
            $this->asegurarExito($respuesta);

            $datos = $respuesta->json();

            return is_array($datos) ? $datos : [];
        });
    }

    /** @param array<string, mixed> $params @return list<array<string, mixed>> */
    public function quoteAll(array $params): array
    {
        $cuerpo = $this->cuerpoCotizacion('all', $params);
        $respuesta = $this->peticion('POST', self::PATH_QUOTES, $cuerpo);
        $this->asegurarExito($respuesta);

        return $this->extraerLista($respuesta->json(), ['quotes', 'options', 'rates', 'carriers', 'data']);
    }

    /** @param array<string, mixed> $params @return array<string, mixed> */
    public function quoteCarrier(string $carrierCode, array $params): array
    {
        $cuerpo = $this->cuerpoCotizacion($carrierCode, $params);
        $respuesta = $this->peticion('POST', self::PATH_QUOTES, $cuerpo);
        $this->asegurarExito($respuesta);

        $datos = $respuesta->json();
        if (! is_array($datos)) {
            throw new RuntimeException('99Envíos devolvió una respuesta inválida al cotizar la transportadora.');
        }
        foreach (['quote', 'data', 'quote_id'] as $clave) {
            if (array_key_exists($clave, $datos)) {
                $valor = $datos[$clave];

                return is_array($valor) ? $valor : ['quote_id' => $valor] + $datos;
            }
        }

        return $datos;
    }

    /** @return array<string, mixed> */
    public function createShipment(string $quoteId): array
    {
        $respuesta = $this->peticion('POST', self::PATH_SHIPMENTS, ['quote_id' => $quoteId]);
        $this->asegurarExito($respuesta);

        $datos = $respuesta->json();
        if (! is_array($datos)) {
            throw new RuntimeException('99Envíos devolvió una respuesta inválida al emitir la guía.');
        }
        foreach (['shipment', 'data'] as $clave) {
            if (isset($datos[$clave]) && is_array($datos[$clave])) {
                return $datos[$clave] + $datos;
            }
        }

        return $datos;
    }

    /** @return array<string, mixed> */
    public function trackShipment(string $trackingNumber): array
    {
        $path = self::PATH_SHIPMENTS.'/'.rawurlencode($trackingNumber).'/track';
        $respuesta = $this->peticion('GET', $path);
        $this->asegurarExito($respuesta);

        $datos = $respuesta->json();

        return is_array($datos) ? $datos : [];
    }

    /**
     * @param  array<string, mixed>|null  $payload
     * @return array<string, mixed>
     */
    private function cuerpoCotizacion(string $carrierCode, array $params): array
    {
        $cuerpo = $params;
        $cuerpo['carrier_code'] = $carrierCode;
        $cuerpo['applies_cod'] = false;
        $cuerpo['delivery_type'] = 'DOMICILIO';

        if (empty($cuerpo['branch_id'])) {
            $branchId = config('services.n99_envios.branch_id');
            if (! $branchId) {
                $branchId = $this->branchPredeterminada();
            }
            if ($branchId) {
                $cuerpo['branch_id'] = $branchId;
            }
        }

        return $cuerpo;
    }

    private function branchPredeterminada(): ?string
    {
        try {
            $branches = $this->getBranches();
        } catch (RuntimeException) {
            return null; // La API devolverá 422 si exige sucursal; no inventamos un ID.
        }
        foreach (['data', 'branches'] as $clave) {
            if (isset($branches[$clave]) && is_array($branches[$clave])) {
                $branches = $branches[$clave];
                break;
            }
        }
        foreach ($branches as $branch) {
            if (! is_array($branch)) {
                continue;
            }
            if (! empty($branch['is_default']) || ! empty($branch['default']) || ! empty($branch['principal'])) {
                return (string) ($branch['id'] ?? $branch['branch_id'] ?? '');
            }
        }
        $primero = reset($branches);

        return is_array($primero) ? (string) ($primero['id'] ?? $primero['branch_id'] ?? '') : null;
    }

    /**
     * @param  array<string, mixed>|null  $payload
     */
    private function peticion(string $method, string $path, ?array $payload = null): Response
    {
        $apiKey = (string) config('services.n99_envios.api_key');
        $secreto = (string) config('services.n99_envios.hmac_secret');
        $base = (string) config('services.n99_envios.base_url');

        $ts = (string) time();
        $body = $payload !== null && $payload !== []
            ? (string) json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
            : '';
        $canonical = "{$ts}.{$method}.{$path}.{$body}";
        $firma = hash_hmac('sha256', $canonical, $secreto);

        return Http::withHeaders([
            'X-API-Key' => $apiKey,
            'X-Timestamp' => $ts,
            'X-Signature' => $firma,
            'X-Environment' => (string) config('services.n99_envios.environment', 'production'),
            'Content-Type' => 'application/json',
            'Accept' => 'application/json',
        ])->withBody($body, 'application/json')
            ->timeout(15)
            ->{$method === 'GET' ? 'get' : 'post'}($base.$path);
    }

    private function asegurarExito(Response $respuesta): void
    {
        if ($respuesta->successful()) {
            return;
        }

        $datos = $respuesta->json();
        $mensaje = is_array($datos)
            ? (string) ($datos['message'] ?? $datos['error'] ?? $datos['detail'] ?? 'Error de 99Envíos.')
            : 'Error de 99Envíos.';

        // Propagamos el estado HTTP real sin simular ninguna respuesta.
        throw new RuntimeException(
            json_encode([
                'error' => '99envios_http_error',
                'status' => $respuesta->status(),
                'message' => $mensaje,
            ], JSON_UNESCAPED_UNICODE) ?: '{}'
        );
    }

    /** @return list<array<string, mixed>> */
    private function extraerLista(mixed $datos, array $claves): array
    {
        if (! is_array($datos)) {
            return [];
        }
        foreach ($claves as $clave) {
            if (isset($datos[$clave]) && is_array($datos[$clave])) {
                $lista = $datos[$clave];
                break;
            }
        }
        $lista ??= $datos;
        if (array_is_list($lista)) {
            return array_values(array_filter($lista, 'is_array'));
        }

        return array_values(array_filter([$lista], 'is_array'));
    }
}
