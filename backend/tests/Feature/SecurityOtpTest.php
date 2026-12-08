<?php

namespace Tests\Feature;

use App\Mail\CorporateNotificationMail;
use App\Mail\VerificationCodeMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** Hardening: OTP de correo, honeypot, password fuerte y 2FA por challenge. */
class SecurityOtpTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        config([
            'security.require_email_verification' => true,
            'security.force_2fa' => true,
        ]);
    }

    public function test_b2c_registration_is_immediately_active_without_email_otp(): void
    {
        $respuesta = $this->postJson('/api/auth/register', [
            'name' => 'Nuevo Cliente',
            'email' => 'nuevo@example.com',
            'password' => 'ClaveFuerte123!',
            'password_confirmation' => 'ClaveFuerte123!',
            'country' => 'Colombia',
            'phone' => '+573001112233',
            'account_type' => 'customer',
        ])->assertCreated();

        $respuesta->assertJsonPath('user.role', 'customer')
            ->assertJsonStructure(['token', 'user' => ['id', 'email', 'role']]);

        Mail::assertSent(CorporateNotificationMail::class);
        $this->assertNotNull(User::where('email', 'nuevo@example.com')->first()->email_verified_at);
    }

    public function test_weak_password_and_honeypot_are_rejected(): void
    {
        $base = [
            'name' => 'Bot', 'email' => 'bot@example.com',
            'password' => 'debil123', 'password_confirmation' => 'debil123',
            'country' => 'Colombia', 'phone' => '+573004445556',
        ];

        $this->postJson('/api/auth/register', $base)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['password']);

        $this->postJson('/api/auth/register', $base + ['website_url' => 'spam'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['website_url']);
    }

    public function test_email_registration_otp_endpoint_is_removed(): void
    {
        $usuario = User::factory()->create([
            'email' => 'otp@example.com',
            'email_verified_at' => null,
            'email_otp_hash' => Hash::make('123456'),
            'email_otp_expires_at' => now()->addMinutes(10),
        ]);

        $respuesta = $this->postJson('/api/auth/verify-email-otp', [
            'email' => 'otp@example.com', 'code' => '123456',
        ])->assertMethodNotAllowed();
        $this->assertNull($usuario->fresh()->email_verified_at);
    }

    public function test_login_without_verified_email_is_not_gated_by_registration_otp(): void
    {
        User::factory()->create([
            'email' => 'sinverificar@example.com',
            'password' => Hash::make('ClaveFuerte123!'),
            'email_verified_at' => null,
        ]);

        $this->postJson('/api/auth/login', [
            'identifier' => 'sinverificar@example.com', 'password' => 'ClaveFuerte123!',
        ])->assertOk()->assertJsonMissingPath('requires_2fa');
    }

    public function test_2fa_challenge_and_verification_issues_token(): void
    {
        $usuario = User::factory()->create([
            'email' => 'adminorvex41@gmail.com',
            'password' => Hash::make('ClaveFuerte123!'),
            'email_verified_at' => now(),
            'role' => 'admin',
            'two_factor_forced' => true,
        ]);

        $challenge = $this->postJson('/api/auth/login', [
            'identifier' => 'adminorvex41@gmail.com', 'password' => 'ClaveFuerte123!',
        ])->assertOk()->assertJsonPath('requires_2fa', true)->json('challenge_token');

        Mail::assertSent(VerificationCodeMail::class);

        // Extraemos el OTP del Mailable enviado (Mail::fake guarda el objeto).
        $mail = Mail::sent(VerificationCodeMail::class)->first();
        $this->postJson('/api/auth/verify-2fa', [
            'challenge_token' => $challenge,
            'code' => $mail->codigo,
        ])->assertOk()->assertJsonStructure(['token']);
    }

    public function test_main_admin_email_otp_cannot_be_bypassed_by_demo_or_global_settings(): void
    {
        config([
            'security.force_2fa' => false,
        ]);
        $admin = User::factory()->create([
            'email' => 'adminorvex41@gmail.com',
            'password' => Hash::make('ClaveFuerte123!'),
            'role' => 'admin',
            'is_demo' => true,
            'email_verified_at' => now(),
            'two_factor_forced' => false,
            'two_factor_confirmed_at' => null,
        ]);

        $respuesta = $this->postJson('/api/auth/login', [
            'identifier' => $admin->email,
            'password' => 'ClaveFuerte123!',
        ])->assertOk()
            ->assertJsonPath('requires_2fa', true)
            ->assertJsonPath('message', 'Hemos enviado un código de verificación de 6 dígitos a tu correo registrado.');

        $challenge = $respuesta->json('challenge_token');
        $mail = Mail::sent(VerificationCodeMail::class)->first();
        $this->assertNotNull($mail);
        $this->assertTrue($mail->hasTo($admin->email));
        $this->assertMatchesRegularExpression('/^[1-9]\d{5}$/', $mail->codigo);
        $otpGuardado = $admin->fresh();
        $this->assertSame(
            600,
            $otpGuardado->email_otp_expires_at->timestamp - $otpGuardado->email_otp_sent_at->timestamp,
        );

        $this->postJson('/api/auth/verify-2fa', [
            'challenge_token' => $challenge,
            'code' => $mail->codigo,
        ])->assertOk()->assertJsonStructure(['token']);

        $this->assertNull($admin->fresh()->email_otp_hash);
        $this->assertNull(Cache::get('2fa:'.$challenge));
    }

    public function test_wrong_main_admin_otp_is_rejected(): void
    {
        User::factory()->create([
            'email' => 'adminorvex41@gmail.com',
            'role' => 'admin',
            'password' => Hash::make('ClaveFuerte123!'),
            'email_verified_at' => now(),
        ]);

        $challenge = $this->postJson('/api/auth/login', [
            'identifier' => 'adminorvex41@gmail.com',
            'password' => 'ClaveFuerte123!',
        ])->assertOk()->json('challenge_token');
        $this->postJson('/api/auth/verify-2fa', [
            'challenge_token' => $challenge,
            'code' => '999999',
        ])->assertUnprocessable();
    }
}
