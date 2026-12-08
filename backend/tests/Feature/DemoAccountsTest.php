<?php

namespace Tests\Feature;

use App\Mail\VerificationCodeMail;
use App\Models\User;
use Database\Seeders\DemoAccountsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class DemoAccountsTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeder_only_updates_the_main_admin_security_flags(): void
    {
        $admin = User::factory()->create([
            'email' => 'adminorvex41@gmail.com',
            'role' => 'admin',
            'is_demo' => true,
            'two_factor_forced' => false,
        ]);

        $this->seed(DemoAccountsSeeder::class);

        $this->assertDatabaseCount('users', 1);
        $this->assertDatabaseHas('users', [
            'id' => $admin->id,
            'two_factor_forced' => true,
            'is_demo' => false,
        ]);
        $this->assertDatabaseCount('stores', 0);
    }

    public function test_non_admin_accounts_do_not_require_email_otp_during_login(): void
    {
        Mail::fake();
        config(['security.force_2fa' => true]);
        $unverified = User::factory()->create([
            'email' => 'visitor@example.com',
            'role' => 'customer',
            'is_demo' => true,
            'email_verified_at' => null,
        ]);

        $this->postJson('/api/auth/login', [
            'identifier' => $unverified->email,
            'password' => 'password',
        ])->assertOk()->assertJsonMissingPath('requires_2fa');

        $verified = User::factory()->create([
            'email' => 'wholesaler@example.com',
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
            'is_demo' => true,
            'email_verified_at' => now(),
        ]);
        $this->postJson('/api/auth/login', [
            'identifier' => $verified->email,
            'password' => 'password',
        ])->assertOk()->assertJsonMissingPath('requires_2fa');

        Mail::assertNothingSent();
    }
}
