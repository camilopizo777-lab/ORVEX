<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** Registro con teléfono único E.164 y login dual por correo o teléfono. */
class PhoneAuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_register_normalizes_phone_to_e164_and_requires_it(): void
    {
        Mail::fake();
        $respuesta = $this->postJson('/api/auth/register', [
            'name' => 'Comprador Real',
            'email' => 'real@example.com',
            'password' => 'ClaveReal2026!',
            'password_confirmation' => 'ClaveReal2026!',
            'country' => 'Colombia',
            'phone' => '300 987 6543',
            'account_type' => 'customer',
        ])->assertCreated()
            ->assertJsonPath('user.role', 'customer')
            ->assertJsonStructure(['token', 'user']);

        $this->assertDatabaseHas('users', [
            'email' => 'real@example.com',
            'phone' => '+573009876543',
        ]);
        $this->assertNotNull(User::query()->where('email', 'real@example.com')->value('email_verified_at'));
    }

    public function test_duplicate_phone_is_rejected(): void
    {
        User::factory()->create([
            'email' => 'primero@example.com',
            'phone' => '+573001112233',
        ]);

        $this->postJson('/api/auth/register', [
            'name' => 'Segundo',
            'email' => 'segundo@example.com',
            'password' => 'ClaveSegura2026!',
            'password_confirmation' => 'ClaveSegura2026!',
            'country' => 'Colombia',
            'phone' => '3001112233',
            'account_type' => 'customer',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['phone']);
    }

    public function test_login_with_phone_and_password(): void
    {
        $usuario = User::factory()->create([
            'email' => 'dual@example.com',
            'password' => Hash::make('ClaveDual2026!'),
            'phone' => '+573005554444',
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
        ]);

        $this->postJson('/api/auth/login', [
            'identifier' => '+57 300 555 4444',
            'password' => 'ClaveDual2026!',
        ])
            ->assertOk()
            ->assertJsonPath('user.email', $usuario->email);
    }

    public function test_login_with_email_and_password_still_works(): void
    {
        $usuario = User::factory()->create([
            'email' => 'correo@example.com',
            'password' => Hash::make('ClaveCorreo2026!'),
            'phone' => '+573006663333',
        ]);

        $this->postJson('/api/auth/login', [
            'email' => 'correo@example.com',
            'password' => 'ClaveCorreo2026!',
        ])
            ->assertOk()
            ->assertJsonPath('user.email', $usuario->email);
    }

    public function test_login_with_unknown_phone_is_clean_401(): void
    {
        $this->postJson('/api/auth/login', [
            'identifier' => '+579991112222',
            'password' => 'ClaveCualquiera1',
        ])
            ->assertUnauthorized()
            ->assertJsonPath('message', 'Correo o contraseña incorrectos.');
    }
}
