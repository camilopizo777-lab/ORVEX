<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Blindaje: cabeceras, payloads y orígenes malformados se rechazan antes del controlador. */
class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_text_plain_write_payload_is_rejected(): void
    {
        $respuesta = $this->call('POST', '/api/auth/login', [], [], [], [
            'CONTENT_TYPE' => 'text/plain',
            'HTTP_ACCEPT' => 'application/json',
        ], '{"email":"a@b.com","password":"x"}');

        $respuesta->assertStatus(415)->assertJsonPath('message', 'Content-Type no permitido.');
    }

    public function test_invalid_requested_with_header_is_rejected(): void
    {
        $respuesta = $this->postJson('/api/auth/login', [
            'email' => 'a@b.com', 'password' => 'x',
        ], ['X-Requested-With' => 'Hack']);

        $respuesta->assertBadRequest()->assertJsonPath('message', 'Cabecera X-Requested-With no válida.');
    }

    public function test_oversized_payload_is_rejected(): void
    {
        $respuesta = $this->call('POST', '/api/auth/login', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT' => 'application/json',
        ], str_repeat('a', 2 * 1024 * 1024 + 1));

        $respuesta->assertStatus(413)->assertJsonPath('message', 'Payload demasiado grande.');
    }

    public function test_security_headers_are_added_to_json_responses(): void
    {
        $respuesta = $this->getJson('/api/health');

        $respuesta->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    }

    public function test_webhooks_are_not_blocked_by_content_type_check(): void
    {
        $respuesta = $this->call('POST', '/api/webhooks/wompi', [], [], [], [
            'CONTENT_TYPE' => 'text/plain',
            'HTTP_ACCEPT' => 'application/json',
        ], 'cuerpo-firmado');

        $this->assertNotSame(415, $respuesta->status());
    }
}
