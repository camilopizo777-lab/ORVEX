<?php

namespace Tests\Feature;

use App\Mail\VerificationCodeMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * La verificación OTP / 2FA debe dejar una sesión idéntica a la del login:
 * token, usuario completo y cookie válida para consultar /api/auth/me.
 */
class AuthSessionAfterOtpTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
    }

    public function test_b2c_registration_returns_full_user_and_valid_session_without_otp(): void
    {
        Mail::fake();
        $respuesta = $this->withHeader('Origin', 'http://localhost')
            ->postJson('/api/auth/register', [
                'name' => 'Cliente de sesión',
                'email' => 'otp-sesion@example.com',
                'password' => 'ClaveFuerte123!',
                'password_confirmation' => 'ClaveFuerte123!',
                'country' => 'Colombia',
                'account_type' => 'customer',
            ])->assertCreated();
        $usuario = User::query()->where('email', 'otp-sesion@example.com')->firstOrFail();

        $respuesta->assertJsonPath('session', 'cookie');
        $respuesta->assertJsonStructure([
            'token',
            'user' => [
                'id', 'name', 'email', 'role', 'approval_status',
                'credit_limit', 'current_debt', 'available_credit',
                'country', 'phone', 'must_change_password', 'store', 'commissioner_store',
            ],
        ]);
        $respuesta->assertJsonPath('user.id', $usuario->id);
        $respuesta->assertJsonPath('user.role', 'customer');

        // La cookie creada por la verificación debe autenticar la siguiente petición.
        $this->withHeader('Origin', 'http://localhost')
            ->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('user.id', $usuario->id);
    }

    public function test_verify_2fa_returns_full_user_and_valid_session(): void
    {
        Mail::fake();
        // En producción la 2FA es obligatoria; en testing se desactiva por defecto.
        config(['security.force_2fa' => true]);

        $usuario = User::factory()->create([
            'email' => 'adminorvex41@gmail.com',
            'password' => Hash::make('ClaveFuerte123!'),
            'email_verified_at' => now(),
            'role' => 'admin',
            'two_factor_forced' => true,
        ]);

        $challenge = $this->withHeader('Origin', 'http://localhost')
            ->postJson('/api/auth/login', [
                'identifier' => 'adminorvex41@gmail.com', 'password' => 'ClaveFuerte123!',
            ])->assertOk()->assertJsonPath('requires_2fa', true)->json('challenge_token');

        $mail = Mail::sent(VerificationCodeMail::class)->first();

        $respuesta = $this->withHeader('Origin', 'http://localhost')
            ->postJson('/api/auth/verify-2fa', [
                'challenge_token' => $challenge,
                'code' => $mail->codigo,
            ])->assertOk();

        $respuesta->assertJsonPath('session', 'cookie');
        $respuesta->assertJsonPath('user.id', $usuario->id);
        $respuesta->assertJsonPath('user.role', 'admin');
        $respuesta->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'role', 'store', 'commissioner_store']]);

        $this->withHeader('Origin', 'http://localhost')
            ->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('user.id', $usuario->id);
    }
}
