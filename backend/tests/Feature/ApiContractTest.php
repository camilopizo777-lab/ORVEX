<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** TC-API-*, TC-GB-01/02, TC-AUTHN-01: contrato HTTP limpio (sin HTML ni stacktraces). */
class ApiContractTest extends TestCase
{
    use RefreshDatabase;

    public function test_unknown_api_route_returns_json_404_without_html(): void
    {
        // Sin Accept: application/json (el escáner estático lo omite).
        $response = $this->call('GET', '/api/ruta-inexistente');

        $response->assertNotFound()
            ->assertHeader('content-type', 'application/json')
            ->assertJsonPath('message', 'Recurso no encontrado.');
        $this->assertStringNotContainsString('<html', strtolower($response->getContent()));
    }

    public function test_wrong_method_on_existing_api_route_returns_json_405(): void
    {
        // GET /api/products existe; DELETE debe dar 405, no 404 HTML.
        $response = $this->call('DELETE', '/api/products');

        $response->assertStatus(405)
            ->assertHeader('content-type', 'application/json')
            ->assertJsonPath('message', 'Método HTTP no permitido para este endpoint.');
        $this->assertStringNotContainsString('stack trace', strtolower($response->getContent()));
    }

    public function test_login_with_empty_credentials_returns_json_422(): void
    {
        $this->postJson('/api/auth/login', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['password']);
    }

    public function test_login_with_wrong_credentials_returns_clean_422(): void
    {
        User::factory()->create([
            'email' => 'admin@orvex.com',
            'password' => bcrypt('ClaveCorrecta123'),
        ]);

        $response = $this->postJson('/api/auth/login', [
            'email' => 'admin@orvex.com',
            'password' => 'incorrecta',
        ]);

        $response->assertUnauthorized()
            ->assertJsonPath('message', 'Correo o contraseña incorrectos.');
        $this->assertStringNotContainsString('SQL', $response->getContent());
    }

    public function test_tampered_bearer_token_returns_401_json(): void
    {
        $this->withToken('token-manipulado-123')
            ->getJson('/api/user')
            ->assertUnauthorized()
            ->assertHeader('content-type', 'application/json');
    }
}
