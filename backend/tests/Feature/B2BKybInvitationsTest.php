<?php

namespace Tests\Feature;

use App\Mail\CorporateNotificationMail;
use App\Models\Store;
use App\Models\StoreComisionista;
use App\Models\StoreOrder;
use App\Models\User;
use App\Services\CommissionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class B2BKybInvitationsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
    }

    public function test_b2b_registration_goes_directly_to_kyb_review_without_email_otp(): void
    {
        $registration = $this->postJson('/api/auth/register', [
            'name' => 'Comercial Andina',
            'email' => 'owner@example.com',
            'password' => 'StrongPassword2026!',
            'password_confirmation' => 'StrongPassword2026!',
            'country' => 'Colombia',
            'phone' => '+573001112233',
            'account_type' => 'b2b',
            'store_name' => 'Gorras Andina',
            'business_stage' => 'active_store',
            'tax_id' => '900123456',
            'city' => 'Bogotá',
            'sales_channels' => ['Tienda física', 'Instagram / TikTok'],
            'monthly_volume' => '50-200',
        ])->assertCreated()
            ->assertJsonPath('requires_review', true)
            ->assertJsonPath('account_type', 'b2b');

        $user = User::query()->where('email', 'owner@example.com')->firstOrFail();
        $store = $user->store;
        $this->assertSame('pending', $user->approval_status);
        $this->assertSame('pending', $store->approval_status);
        $this->assertSame('pending', $store->status);
        $this->assertNull($user->email_verified_at);
        Mail::assertSent(CorporateNotificationMail::class, fn (CorporateNotificationMail $mail): bool => $mail->subjectLine === 'ORVEX · Solicitud B2B en revisión');

        $login = $this->postJson('/api/auth/login', [
            'identifier' => $user->email,
            'password' => 'StrongPassword2026!',
        ])->assertOk()->assertJsonPath('user.approval_status', 'pending');
        $this->withToken($login->json('token'))
            ->getJson('/api/stores/mine/orders')
            ->assertForbidden()
            ->assertJsonPath('kyb_pending', true);
        $this->postJson('/api/orders', [
            'country' => 'Colombia',
            'items' => [],
        ])->assertForbidden()->assertJsonPath('kyb_pending', true);
        $admin = User::factory()->create(['role' => 'admin', 'email_verified_at' => now()]);
        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($admin->createToken('test')->plainTextToken)
            ->getJson('/api/admin/requests')
            ->assertOk()
            ->assertJsonPath('requests.0.store.tax_id', '900123456');
        $this->assertNull($user->fresh()->email_verified_at);
        $this->patchJson("/api/admin/requests/{$user->id}/approve")
            ->assertOk()
            ->assertJsonPath('store.status', 'active');
        $this->assertNotNull($user->fresh()->email_verified_at);
        $this->assertDatabaseHas('stores', ['id' => $store->id, 'approval_status' => 'approved']);
        Mail::assertSent(CorporateNotificationMail::class, fn (CorporateNotificationMail $mail): bool => $mail->subjectLine === '¡Tu Tienda B2B en ORVEX ha sido Aprobada!');
    }

    public function test_store_owner_invitation_activates_commissioner_directly_from_email_link(): void
    {
        $owner = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
            'email_verified_at' => now(),
        ]);
        $store = Store::query()->create([
            'owner_user_id' => $owner->id,
            'name' => 'Gorras Centro',
            'slug' => 'gorras-centro',
            'status' => 'active',
            'approval_status' => 'approved',
        ]);
        $owner->forceFill(['store_id' => $store->id])->save();
        $ownerToken = $owner->createToken('test')->plainTextToken;

        $response = $this->withToken($ownerToken)->postJson('/api/stores/mine/commissioners/invitations', [
            'email' => 'agent@example.com',
            'commission_rate' => 5,
        ])->assertCreated();
        $inviteToken = $response->json('invitation.invite_token');

        $this->getJson("/api/invitations/{$inviteToken}")
            ->assertOk()
            ->assertJsonPath('invitation.store.name', 'Gorras Centro')
            ->assertJsonPath('invitation.commission_rate', 5);

        Mail::assertSent(CorporateNotificationMail::class, fn (CorporateNotificationMail $mail): bool => str_contains($mail->subjectLine, 'Invitación'));
        $accepted = $this->postJson("/api/invitations/{$inviteToken}/accept", [
            'name' => 'Agente Comercial',
            'password' => 'StrongPassword2026!',
        ])->assertOk()
            ->assertJsonPath('user.role', 'commissioner')
            ->assertJsonPath('commissioner.status', 'active');

        $commissioner = User::query()->where('email', 'agent@example.com')->firstOrFail();
        $this->assertNotNull($commissioner->email_verified_at);
        $this->assertNotEmpty($accepted->json('token'));

        $this->assertDatabaseHas('store_comisionistas', [
            'store_id' => $store->id,
            'user_id' => $commissioner->id,
            'email' => 'agent@example.com',
            'commission_rate' => '5.00',
            'status' => 'active',
        ]);
        $this->assertDatabaseHas('commissioner_store_assignments', [
            'commissioner_user_id' => $commissioner->id,
            'store_id' => $store->id,
        ]);
        $this->assertSame(
            $commissioner->id,
            app(CommissionService::class)->resolver($response->json('invitation.referral_code'), $store->id)?->id,
        );
        $order = StoreOrder::query()->create([
            'store_id' => $store->id,
            'commissioner_user_id' => $commissioner->id,
            'number' => 'ST-INVITE-RATE-001',
            'status' => 'confirmed',
            'payment_status' => 'paid',
            'country' => 'Colombia',
            'currency' => 'COP',
            'payment_method' => 'bank_transfer',
            'payment_method_label' => 'Transferencia',
            'payment_instructions' => 'Cuenta de pruebas',
            'customer_name' => 'Cliente de prueba',
            'customer_email' => 'buyer@example.com',
            'customer_phone' => '+573001112233',
            'shipping_address' => ['city' => 'Bogotá'],
            'subtotal' => 10000,
            'total' => 10000,
        ]);
        $commission = app(CommissionService::class)->acreditar($order);
        $this->assertSame(5.0, (float) $commission?->rate_percent);
        $this->assertSame(50000, $commission?->commission_cents);
    }

    public function test_admin_rejection_persists_reason_and_sends_a_corporate_email(): void
    {
        $owner = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'pending',
            'email_verified_at' => null,
        ]);
        $store = Store::query()->create([
            'owner_user_id' => $owner->id,
            'name' => 'Vitrina Nueva',
            'slug' => 'vitrina-nueva',
            'status' => 'pending',
            'approval_status' => 'pending',
        ]);
        $owner->forceFill(['store_id' => $store->id])->save();
        $admin = User::factory()->create(['role' => 'admin']);
        $this->withToken($admin->createToken('test')->plainTextToken)
            ->patchJson("/api/admin/requests/{$owner->id}/reject", ['reason' => 'Falta validar el documento.'])
            ->assertOk();

        $this->assertDatabaseHas('stores', [
            'id' => $store->id,
            'status' => 'rejected',
            'approval_status' => 'rejected',
            'rejection_reason' => 'Falta validar el documento.',
        ]);
        Mail::assertSent(CorporateNotificationMail::class, fn (CorporateNotificationMail $mail): bool => $mail->subjectLine === 'ORVEX · Actualización de tu solicitud B2B');
    }
}
