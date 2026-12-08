<?php

namespace Tests\Feature;

use App\Mail\CorporateNotificationMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class PasswordRecoveryFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_solicitud_valida_envia_correo_corporativo_con_url_segura(): void
    {
        Mail::fake();
        $user = User::factory()->create(['email' => 'cliente@orvex.test']);

        $this->postJson('/api/auth/forgot-password', ['email' => $user->email])
            ->assertOk()
            ->assertJsonPath('message', 'Si el correo está registrado en ORVEX, enviamos un enlace seguro para restablecer tu contraseña. Revisa tu bandeja de entrada o Spam (válido por 60 minutos).');

        Mail::assertSent(CorporateNotificationMail::class, function (CorporateNotificationMail $mail) use ($user): bool {
            return $mail->hasTo($user->email)
                && $mail->buttonLabel === 'Restablecer mi Contraseña'
                && str_contains($mail->buttonUrl, '/?reset_token=')
                && str_contains($mail->buttonUrl, 'email='.rawurlencode($user->email));
        });
    }

    public function test_solicitud_invalida_responde_validacion_en_espanol(): void
    {
        $this->postJson('/api/auth/forgot-password', ['email' => 'no-es-correo'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'Ingresa un correo electrónico válido.');

        $this->postJson('/api/auth/forgot-password', [])
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'El correo electrónico es obligatorio.');
    }

    public function test_restablecimiento_exitoso_permite_iniciar_sesion(): void
    {
        $user = User::factory()->create([
            'email' => 'reset@orvex.test',
            'password' => Hash::make('Anterior123!'),
        ]);
        $token = Password::broker()->createToken($user);

        $this->postJson('/api/auth/reset-password', [
            'token' => $token,
            'email' => $user->email,
            'password' => 'NuevaClave123!',
            'password_confirmation' => 'NuevaClave123!',
        ])->assertOk()
            ->assertJsonPath('message', 'Tu contraseña ha sido actualizada correctamente. Ya puedes iniciar sesión.');

        $this->postJson('/api/auth/login', [
            'identifier' => $user->email,
            'password' => 'NuevaClave123!',
        ])->assertOk();
    }

    public function test_token_expirado_o_alterado_es_rechazado_en_espanol(): void
    {
        $user = User::factory()->create(['email' => 'expirado@orvex.test']);
        $token = Password::broker()->createToken($user);
        $this->assertDatabaseHas('password_reset_tokens', ['email' => $user->email]);
        DB::table('password_reset_tokens')->where('email', $user->email)->update(['created_at' => Carbon::now()->subMinutes(61)]);

        $this->postJson('/api/auth/reset-password', [
            'token' => $token,
            'email' => $user->email,
            'password' => 'NuevaClave123!',
            'password_confirmation' => 'NuevaClave123!',
        ])->assertUnprocessable()
            ->assertJsonPath('message', 'El enlace de recuperación es inválido o ya expiró. Solicita uno nuevo.');

        $tokenNuevo = Password::broker()->createToken($user);
        $this->postJson('/api/auth/reset-password', [
            'token' => $tokenNuevo.'alterado',
            'email' => $user->email,
            'password' => 'NuevaClave123!',
            'password_confirmation' => 'NuevaClave123!',
        ])->assertUnprocessable()
            ->assertJsonPath('message', 'El enlace de recuperación es inválido o ya expiró. Solicita uno nuevo.');
    }
}
