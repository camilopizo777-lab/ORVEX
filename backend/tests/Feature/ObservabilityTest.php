<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ObservabilityTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_endpoint_reports_system_status(): void
    {
        $response = $this->getJson('/api/health');

        $response->assertOk()
            ->assertJsonPath('estado', 'ok')
            ->assertJsonPath('checks.trabajos_pendientes', 0)
            ->assertJsonStructure(['checks' => [
                'base_de_datos', 'cache', 'almacenamiento',
                'trabajos_fallidos', 'trabajos_pendientes', 'errores_5xx_5min',
            ]]);
    }

    public function test_api_requests_are_logged_with_request_id(): void
    {
        $response = $this->getJson('/api/settings');

        $response->assertOk();
        $this->assertNotNull($response->headers->get('X-Request-Id'));
        $this->assertDatabaseHas('api_request_logs', [
            'request_id' => $response->headers->get('X-Request-Id'),
            'method' => 'GET',
            'route' => 'api/settings',
        ]);
    }

    public function test_backup_command_creates_an_archive(): void
    {
        $this->artisan('orvex:backup')->assertExitCode(0);

        $this->assertNotEmpty(glob(storage_path('app/backups/orvex-*.zip')));
    }
}
