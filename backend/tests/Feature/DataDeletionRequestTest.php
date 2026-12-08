<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DataDeletionRequestTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_data_deletion_request_is_persisted_with_a_reference(): void
    {
        $response = $this->postJson('/api/public/data-deletion-requests', [
            'full_name' => 'María Pérez',
            'email' => 'maria@example.com',
            'request_type' => 'eliminacion_total',
            'details' => 'Solicito eliminar mi cuenta.',
            'identity_confirmed' => true,
        ]);

        $response->assertCreated()
            ->assertJsonStructure(['radicado', 'message', 'created_at'])
            ->assertJsonPath('message', 'Tu solicitud fue radicada. ORVEX dará respuesta dentro de los términos legales aplicables.');
        $this->assertMatchesRegularExpression('/^DEL-\d{4}-\d{4}$/', (string) $response->json('radicado'));

        $this->assertDatabaseHas('data_deletion_requests', [
            'email' => 'maria@example.com',
            'request_type' => 'eliminacion_total',
            'status' => 'pendiente',
            'identity_confirmed' => true,
        ]);
    }

    public function test_data_deletion_request_requires_valid_email_and_identity_confirmation(): void
    {
        $this->postJson('/api/public/data-deletion-requests', [
            'full_name' => 'María Pérez',
            'email' => 'correo-invalido',
            'request_type' => 'eliminacion_total',
            'identity_confirmed' => false,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'identity_confirmed']);
    }
}
