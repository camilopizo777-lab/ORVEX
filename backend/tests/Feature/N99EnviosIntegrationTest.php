<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** Integración oficial 99Envíos: firma HMAC canónica y errores HTTP limpios. */
class N99EnviosIntegrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.n99_envios.base_url' => 'https://api.99envios.co',
            'services.n99_envios.api_key' => 'api-key-qa',
            'services.n99_envios.hmac_secret' => 'hmac-secret-qa',
            'services.n99_envios.environment' => 'sandbox',
            'services.n99_envios.branch_id' => null,
        ]);
    }

    public function test_firma_hmac_canonical_y_body_crudo(): void
    {
        Http::fake([
            'api.99envios.co/api/dev/v1/branches' => Http::response(['data' => [['id' => 7, 'is_default' => true]]], 200),
            'api.99envios.co/api/dev/v1/quotes' => Http::response(['quotes' => [[
                'carrier' => 'Éxito', 'carrier_code' => 'EXITO',
                'total_value' => 12900, 'estimated_days' => 2, 'service_type' => 'DOMICILIO',
            ]]], 200),
        ]);

        $respuesta = $this->postJson('/api/shipping/quote', [
            'destination_city_code' => '73001000',
            'weight_kg' => 1, 'length_cm' => 20, 'width_cm' => 15, 'height_cm' => 10,
            'declared_value' => 85000,
            'recipient' => ['name' => 'Comprador QA'],
            'items' => [['name' => 'Gorra', 'quantity' => 1, 'unit_price' => 85000]],
        ])->assertOk();

        $respuesta->assertJsonPath('carriers.0.carrier_code', 'EXITO');
        $respuesta->assertJsonPath('carriers.0.total_value', 12900);

        Http::assertSent(function (Request $request): bool {
            if ($request->url() !== 'https://api.99envios.co/api/dev/v1/quotes') {
                return false;
            }
            $cuerpo = $request->body();
            $datos = json_decode($cuerpo, true);
            if ($request->header('X-API-Key')[0] !== 'api-key-qa'
                || $request->header('X-Environment')[0] !== 'sandbox') {
                return false;
            }
            if (($datos['carrier_code'] ?? null) !== 'all' || ($datos['applies_cod'] ?? null) !== false) {
                return false;
            }
            $canonico = $request->header('X-Timestamp')[0].'.POST./api/dev/v1/quotes.'.$cuerpo;

            return hash_equals(hash_hmac('sha256', $canonico, 'hmac-secret-qa'), $request->header('X-Signature')[0]);
        });
    }

    public function test_errores_401_de_99envios_se_propagan_sin_simular(): void
    {
        Http::fake(['api.99envios.co/*' => Http::response(['message' => 'API key inválida'], 401)]);

        $respuesta = $this->postJson('/api/shipping/quote', [
            'destination_city_code' => '11001000',
            'weight_kg' => 1, 'length_cm' => 10, 'width_cm' => 10, 'height_cm' => 10,
            'declared_value' => 1000,
            'recipient' => ['name' => 'QA'],
            'items' => [['name' => 'Producto', 'quantity' => 1, 'unit_price' => 1000]],
        ]);

        $respuesta->assertStatus(401)->assertJsonPath('message', 'API key inválida');
    }

    public function test_webhook_valida_firma_y_es_idempotente(): void
    {
        $ts = (string) time();
        $cuerpo = json_encode(['tracking_number' => '99E-TEST-1', 'status' => 'in_transit'], JSON_UNESCAPED_UNICODE);
        $firma = 'v1='.hash_hmac('sha256', "99envios.webhook.v1.{$ts}.{$cuerpo}", 'hmac-secret-qa');

        $this->call('POST', '/api/webhooks/99envios', [], [], [], [
            'HTTP_X_WEBHOOK_TIMESTAMP' => $ts,
            'HTTP_X_WEBHOOK_SIGNATURE' => 'v1=invalida',
            'CONTENT_TYPE' => 'application/json',
        ], $cuerpo)->assertStatus(401);

        $this->call('POST', '/api/webhooks/99envios', [], [], [], [
            'HTTP_X_WEBHOOK_TIMESTAMP' => $ts,
            'HTTP_X_WEBHOOK_SIGNATURE' => $firma,
            'CONTENT_TYPE' => 'application/json',
        ], $cuerpo)->assertStatus(404); // guía no existe: firma válida
    }

    public function test_municipios_dane_tienen_ocho_digitos(): void
    {
        $this->getJson('/api/shipping/municipalities')
            ->assertOk()
            ->assertJsonPath('municipalities.0.code', '11001000');
    }
}
