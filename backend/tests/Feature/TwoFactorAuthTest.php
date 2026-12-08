<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\TotpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TwoFactorAuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_enable_two_factor_and_login_requires_the_code(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'approval_status' => 'approved',
            'password' => bcrypt('ClaveAdmin2026!'),
        ]);
        $token = $admin->createToken('test')->plainTextToken;

        $setup = $this->withToken($token)->postJson('/api/auth/2fa/setup');
        $setup->assertOk()->assertJsonStructure(['secret', 'qr', 'url']);
        $secret = $setup->json('secret');

        $this->assertTrue(TotpService::verify($secret, $this->currentCode($secret)));

        $mal = $this->withToken($token)->postJson('/api/auth/2fa/confirm', ['code' => '000000']);
        $mal->assertStatus(422);

        $confirm = $this->withToken($token)->postJson('/api/auth/2fa/confirm', [
            'code' => $this->currentCode($secret),
        ]);
        $confirm->assertOk()->assertJsonPath('message', 'Verificación en dos pasos activada correctamente.');
        $this->assertCount(8, $confirm->json('recovery_codes'));

        $this->app['auth']->forgetGuards();
        $sinCodigo = $this->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'ClaveAdmin2026!',
        ]);
        $sinCodigo->assertStatus(422)->assertJsonPath('two_factor_required', true);

        $this->app['auth']->forgetGuards();
        $conCodigo = $this->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'ClaveAdmin2026!',
            'code' => $this->currentCode($secret),
        ]);
        $conCodigo->assertOk()->assertJsonStructure(['token', 'user']);
    }

    private function currentCode(string $secret): string
    {
        $method = new \ReflectionMethod(TotpService::class, 'codeFor');
        $method->setAccessible(true);

        return $method->invoke(null, $secret, (int) floor(time() / 30));
    }
}
