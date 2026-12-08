<?php

namespace Tests\Feature;

use App\Models\Commission;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StoreInventory;
use App\Models\StoreComisionista;
use App\Models\StoreOrder;
use App\Models\StorePaymentMethod;
use App\Models\User;
use App\Services\CommissionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use App\Mail\CorporateNotificationMail;
use Tests\TestCase;

class CommissionerAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
    }

    public function test_admin_assigns_commissioner_with_document_and_sends_credentials_by_email(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $token = $admin->createToken('admin')->plainTextToken;

        $response = $this->withToken($token)->postJson('/api/admin/commissioners', [
            'full_name' => 'Ana Comisionista',
            'email' => 'ana@example.com',
            'document_id' => '1234567890',
        ])->assertCreated()
            ->assertJsonPath('commissioner.name', 'Ana Comisionista')
            ->assertJsonPath('commissioner.store', null)
            ->assertJsonPath('commissioner.must_change_password', true)
            ->assertJsonMissingPath('temporary_password');

        $commissioner = User::query()->where('email', 'ana@example.com')->firstOrFail();
        $this->assertSame('1234567890', $commissioner->document_id);
        $this->assertNotNull($commissioner->email_verified_at);
        $this->assertDatabaseHas('commissioner_store_assignments', [
            'commissioner_user_id' => $commissioner->id,
            'store_id' => null,
            'assignment_scope_key' => 'orvex:principal',
        ]);
        Mail::assertSent(CorporateNotificationMail::class, fn (CorporateNotificationMail $mail): bool =>
            $mail->to[0]['address'] === $commissioner->email
            && $mail->summary['Contraseña temporal'] !== ''
            && str_contains($mail->buttonUrl, '/?auth=login'));

        $this->withToken($token)
            ->getJson('/api/admin/commissioners')
            ->assertOk()
            ->assertJsonPath('commissioners.0.id', $commissioner->id)
            ->assertJsonMissingPath('commissioners.0.password');

        $store = $this->createStore('tienda-comisionista-no-matriz');
        $storeToken = $store->owner->createToken('owner')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $storeCommissionerAccount = User::factory()->create([
            'name' => 'Comisionista Tienda',
            'email' => 'solo.tienda@example.com',
            'password' => 'StoreCommissionerPass123!',
            'role' => 'customer',
            'approval_status' => 'approved',
        ]);
        $this->withToken($storeToken)->postJson('/api/stores/mine/commissioner', [
            'email' => $storeCommissionerAccount->email,
            'document_id' => '4234567890',
        ])->assertCreated();
        $storeCommissioner = $storeCommissionerAccount->fresh();
        $this->getJson('/api/public/products')
            ->assertOk()
            ->assertJsonPath('commissioner.id', $commissioner->id)
            ->assertDontSee($storeCommissioner->ref_code);

        $this->app['auth']->forgetGuards();
        $this->withToken($token)->postJson('/api/admin/commissioners', [
            'full_name' => 'Otra Persona',
            'email' => 'otra.principal@example.com',
            'document_id' => '2234567890',
        ])->assertUnprocessable()->assertJsonValidationErrors('store_id');

        $this->withToken($token)->deleteJson('/api/admin/commissioners/'.$commissioner->id)->assertOk();
        $this->withToken($token)->postJson('/api/admin/commissioners', [
            'full_name' => 'Reemplazo ORVEX',
            'email' => 'reemplazo@example.com',
            'document_id' => '3234567890',
        ])->assertCreated()->assertJsonPath('commissioner.store', null);
    }

    public function test_store_owner_cannot_assign_a_second_active_commissioner(): void
    {
        $store = $this->createStore('tienda-un-comisionista');
        $owner = $store->owner;
        $token = $owner->createToken('owner')->plainTextToken;
        $first = User::factory()->create(['email' => 'ana.uno@example.com', 'password' => 'AnaUnoPass123!', 'role' => 'customer', 'approval_status' => 'approved']);
        $second = User::factory()->create(['email' => 'ana.dos@example.com', 'password' => 'AnaDosPass123!', 'role' => 'customer', 'approval_status' => 'approved']);

        $this->withToken($token)->postJson('/api/stores/mine/commissioner', [
            'email' => $first->email,
            'document_id' => '11111111',
        ])->assertCreated();
        $this->withToken($token)->postJson('/api/stores/mine/commissioner', [
            'email' => $second->email,
            'document_id' => '22222222',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('store_id');

        $this->assertDatabaseCount('commissioner_store_assignments', 1);
        $this->assertDatabaseCount('store_comisionistas', 1);
    }

    public function test_public_store_payload_exposes_only_its_own_active_commissioner(): void
    {
        [$commissioner, $store] = $this->createCommissioner();
        [$otherCommissioner, $otherStore] = $this->createCommissioner('otra-tienda-comisionista-scope');

        $this->getJson('/api/public/stores/'.$store->slug)
            ->assertOk()
            ->assertJsonPath('commissioner.id', $commissioner->id)
            ->assertJsonPath('commissioner.name', $commissioner->name)
            ->assertJsonPath('commissioner.code', $commissioner->ref_code)
            ->assertDontSee($otherCommissioner->ref_code);

        $this->getJson('/api/public/stores/'.$otherStore->slug)
            ->assertOk()
            ->assertJsonPath('commissioner.id', $otherCommissioner->id)
            ->assertDontSee($commissioner->ref_code);
    }

    public function test_commissioner_can_only_log_in_from_the_assigned_store_and_must_change_password(): void
    {
        [$commissioner, $store, $temporaryPassword] = $this->createCommissioner();
        $otherStore = $this->createStore('otra-tienda');

        $this->postJson('/api/auth/login', [
            'email' => $commissioner->email,
            'password' => $temporaryPassword,
        ])->assertForbidden()
            ->assertJsonPath('store_url', '/'.$store->slug);

        $this->postJson('/api/auth/login', [
            'email' => $commissioner->email,
            'password' => $temporaryPassword,
            'store_slug' => $otherStore->slug,
        ])->assertForbidden();

        $login = $this->postJson('/api/auth/login', [
            'email' => $commissioner->email,
            'password' => $temporaryPassword,
            'store_slug' => $store->slug,
        ])->assertOk()
            ->assertJsonPath('user.role', 'commissioner')
            ->assertJsonPath('user.must_change_password', true)
            ->assertJsonPath('user.commissioner_store.slug', $store->slug);
        $token = $login->json('token');

        $this->withToken($token)
            ->getJson('/api/commissioner/stores/'.$store->slug.'/dashboard')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['password']);

        $this->withToken($token)
            ->postJson('/api/auth/change-password', [
                'current_password' => $temporaryPassword,
                'password' => 'CommissionerSecurePassword2026!',
                'password_confirmation' => 'CommissionerSecurePassword2026!',
            ])
            ->assertOk()
            ->assertJsonPath('user.must_change_password', false);

        $this->assertFalse($commissioner->fresh()->must_change_password);
        $this->assertTrue(Hash::check('CommissionerSecurePassword2026!', $commissioner->fresh()->password));
        $this->withToken($token)
            ->getJson('/api/commissioner/stores/'.$store->slug.'/dashboard')
            ->assertOk()
            ->assertJsonPath('store.slug', $store->slug)
            ->assertJsonPath('metrics.confirmed_orders', 0);

        $this->withToken($token)
            ->getJson('/api/commissioner/stores/'.$otherStore->slug.'/dashboard')
            ->assertForbidden();

        $this->withToken($token)
            ->getJson('/api/admin/commissioners')
            ->assertForbidden();
    }

    public function test_commissioner_metrics_include_only_confirmed_sales_for_the_assigned_store_without_buyer_data(): void
    {
        [$commissioner, $store] = $this->createCommissioner();
        $commissioner->forceFill(['ref_code' => 'ORV-STORE'])->save();
        $otherStore = $this->createStore('tienda-privada');
        $category = ProductCategory::create([
            'name' => 'Herramientas',
            'slug' => 'herramientas-comisionista',
            'icon' => 'H',
            'position' => 1,
        ]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Taladro',
            'reference' => 'DRILL-COMMISSIONER-001',
            'description' => 'Producto de prueba.',
            'stock' => 10,
            'is_demo' => false,
            'is_published' => true,
        ]);
        $attributed = $this->createConfirmedOrder($store, $product, 'COM-STORE-001', 250000, 2);
        $attributed->forceFill(['commissioner_user_id' => $commissioner->id])->save();
        app(CommissionService::class)->acreditar($attributed->fresh());
        $this->createConfirmedOrder($otherStore, $product, 'COM-OTHER-001', 999999, 9);
        $pending = $this->createConfirmedOrder($store, $product, 'COM-PENDING-001', 800000, 4);
        $pending->update(['status' => 'pending', 'payment_status' => 'pending']);

        $token = $commissioner->createToken('commissioner')->plainTextToken;
        $this->withToken($token)
            ->postJson('/api/auth/change-password', [
                'current_password' => 'temporary-password',
                'password' => 'CommissionerSecurePassword2026!',
                'password_confirmation' => 'CommissionerSecurePassword2026!',
            ])
            ->assertOk();

        $response = $this->withToken($token)
            ->getJson('/api/commissioner/stores/'.$store->slug.'/dashboard')
            ->assertOk()
            ->assertJsonPath('store.slug', $store->slug)
            ->assertJsonPath('commission_rate_percent', 5)
            ->assertJsonPath('metrics.confirmed_orders', 1)
            ->assertJsonPath('metrics.units_sold', 2)
            ->assertJsonPath('referral_url', url('/'.$store->slug.'?ref=ORV-STORE'))
            ->assertJsonPath('sales_by_currency.0.currency', 'COP')
            ->assertJsonPath('sales_by_currency.0.sales_total', 250000)
            ->assertJsonPath('sales_by_currency.0.commission_total', 12500)
            ->assertJsonMissingPath('sales_by_currency.0.customer_name')
            ->assertJsonMissingPath('sales_by_currency.0.customer_email');
        $this->assertSame(1, count($response->json('sales_by_currency')));
    }

    public function test_global_commissioner_dashboard_handles_null_store_and_requires_an_assignment(): void
    {
        $commissioner = User::factory()->create([
            'role' => 'commissioner',
            'must_change_password' => false,
            'ref_code' => 'ORV-GLOBAL',
        ]);
        $commissioner->commissionerAssignment()->create([
            'store_id' => null,
            'assignment_scope_key' => 'orvex:principal',
        ]);
        Commission::create([
            'commissioner_user_id' => $commissioner->id,
            'order_type' => 'store_order',
            'order_id' => 999,
            'sale_cents' => 500000,
            'commission_cents' => 25000,
            'rate_percent' => 5,
            'status' => 'pending',
        ]);
        $customer = User::factory()->create(['role' => 'customer']);
        $ordenCop = Order::create([
            'number' => 'COM-GLOBAL-COP-001', 'user_id' => $customer->id, 'status' => 'paid',
            'country' => 'Colombia', 'currency' => 'COP', 'total' => 250000, 'payment_status' => 'paid',
        ]);
        $ordenUsd = Order::create([
            'number' => 'COM-GLOBAL-USD-001', 'user_id' => $customer->id, 'status' => 'paid',
            'country' => 'Ecuador', 'currency' => 'USD', 'total' => 600000, 'payment_status' => 'paid',
        ]);
        $ordenCop->forceFill(['commissioner_user_id' => $commissioner->id])->save();
        $ordenUsd->forceFill(['commissioner_user_id' => $commissioner->id])->save();
        app(CommissionService::class)->acreditar($ordenCop);
        app(CommissionService::class)->acreditar($ordenUsd);
        $token = $commissioner->createToken('commissioner')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/commissioner/dashboard')
            ->assertOk()
            ->assertJsonPath('store', null)
            ->assertJsonPath('is_global', true)
            ->assertJsonPath('metrics.commission_cents', 1250000)
            ->assertJsonFragment(['currency' => 'COP', 'commission_total' => 12500])
            ->assertJsonFragment(['currency' => 'USD', 'commission_total' => 30000])
            ->assertJsonPath('referral_url', url('/?ref=ORV-GLOBAL'));
        $this->withToken($token)
            ->getJson('/api/commissioner/stores/tienda-comisionista-global/dashboard')
            ->assertForbidden();
    }

    public function test_commissioner_without_assignment_cannot_use_global_dashboard(): void
    {
        $unassigned = User::factory()->create([
            'role' => 'commissioner',
            'must_change_password' => false,
        ]);
        $this->assertDatabaseMissing('commissioner_store_assignments', ['commissioner_user_id' => $unassigned->id]);
        $unassignedToken = $unassigned->createToken('commissioner')->plainTextToken;
        $this->getJson('/api/commissioner/dashboard', [
            'Authorization' => 'Bearer '.$unassignedToken,
        ])
            ->assertForbidden();
    }

    /** El ?ref= vincula la orden al comisionista y devenga 5% al aprobar el pago. */
    public function test_ref_code_attribures_order_and_earns_five_percent_commission(): void
    {
        [$commissioner, $store] = $this->createCommissioner();
        $commissioner->forceFill(['ref_code' => 'ORV-TEST01', 'must_change_password' => false])->save();
        StoreComisionista::query()->where('user_id', $commissioner->id)->update(['referral_code' => 'ORV-TEST01']);
        $categoria = ProductCategory::create(['name' => 'Gorras', 'slug' => 'gorras-ref', 'icon' => 'G', 'position' => 1]);
        $producto = Product::create([
            'product_category_id' => $categoria->id, 'name' => 'Gorra Ref', 'reference' => 'REF-01',
            'description' => 'Gorra de prueba', 'base_price_cop' => 100000,
            'country_prices' => ['Colombia' => 100000], 'stock' => 20,
            'is_demo' => false, 'is_published' => true,
        ]);
        StoreInventory::create([
            'store_id' => $store->id, 'product_id' => $producto->id,
            'stock' => 10, 'retail_prices' => ['Colombia' => 100000],
        ]);
        $metodo = StorePaymentMethod::create([
            'store_id' => $store->id, 'country' => 'Colombia', 'method' => 'bank_transfer',
            'label' => 'Transferencia', 'instructions' => 'Pagar a ORVEX', 'enabled' => true,
        ]);

        $respuesta = $this->postJson("/api/stores/{$store->slug}/orders", [
            'customer' => ['name' => 'Comprador', 'email' => 'comprador@test.com', 'phone' => '3001234567'],
            'country' => 'Colombia',
            'shipping_address' => ['line1' => 'Calle 1', 'city' => 'Bogotá'],
            'payment_method_id' => $metodo->id,
            'ref_code' => 'orv-test01',
            'items' => [['product_id' => $producto->id, 'quantity' => 1]],
        ])->assertCreated();

        $orden = StoreOrder::query()->firstOrFail();
        $this->assertSame($commissioner->id, $orden->commissioner_user_id);
        $this->assertSame('ORV-TEST01', $orden->ref_code);
        $otherStore = $this->createStore('otra-tienda-comisionista');
        $this->assertNull(app(CommissionService::class)->resolver('ORV-TEST01', $otherStore->id));
        $this->assertNull(app(CommissionService::class)->resolver('ORV-TEST01'));

        $this->getJson('/api/public/stores/'.$store->slug)
            ->assertOk()
            ->assertJsonPath('commissioner.id', $commissioner->id)
            ->assertJsonPath('commissioner.code', 'ORV-TEST01');

        $orden->forceFill(['payment_status' => 'paid', 'status' => 'paid'])->save();
        app(CommissionService::class)->acreditar($orden->fresh());

        $this->assertDatabaseHas('commissions', [
            'commissioner_user_id' => $commissioner->id,
            'order_type' => 'store_order',
            'order_id' => $orden->id,
            'sale_cents' => 10000000,
            'commission_cents' => 500000,
            'rate_percent' => 5,
        ]);
    }

    public function test_store_owner_assigns_commissioner_with_email_and_document_and_sends_verification_email(): void
    {
        $store = $this->createStore('tienda-credenciales');
        $owner = $store->owner;
        $token = $owner->createToken('owner')->plainTextToken;
        $commissionerUser = User::factory()->create([
            'name' => 'Cuenta Comisionista',
            'email' => 'comi.cred@example.com',
            'role' => 'customer',
            'approval_status' => 'approved',
        ]);

        $this->withToken($token)->postJson('/api/stores/mine/commissioner', [
            'email' => $commissionerUser->email,
            'document_id' => 'CRED-001',
        ])->assertCreated()
            ->assertJsonPath('commissioner.email', $commissionerUser->email)
            ->assertJsonPath('commissioner.status', 'active');

        $this->assertDatabaseHas('commissioner_store_assignments', [
            'commissioner_user_id' => $commissionerUser->id,
            'store_id' => $store->id,
            'assignment_scope_key' => 'store:'.$store->id,
        ]);
        $this->assertDatabaseHas('store_comisionistas', [
            'store_id' => $store->id,
            'user_id' => $commissionerUser->id,
            'status' => 'active',
            'commission_rate' => 5,
        ]);
        $this->assertSame('commissioner', $commissionerUser->fresh()->role);
        $this->assertSame('CRED-001', $commissionerUser->fresh()->document_id);
        Mail::assertSent(CorporateNotificationMail::class, fn (CorporateNotificationMail $mail): bool =>
            $mail->to[0]['address'] === $commissionerUser->email
            && str_contains($mail->subjectLine, 'verificada')
            && str_contains($mail->buttonUrl, '/tienda/'.$store->slug.'?auth=login'));
    }

    public function test_store_owner_cannot_assign_commissioner_already_in_another_store(): void
    {
        $storeA = $this->createStore('tienda-a');
        $storeB = $this->createStore('tienda-b');
        $tokenA = $storeA->owner->createToken('ownerA')->plainTextToken;
        $tokenB = $storeB->owner->createToken('ownerB')->plainTextToken;

        $user = User::factory()->create([
            'email' => 'comi.multi@example.com',
            'role' => 'customer',
            'approval_status' => 'approved',
        ]);

        $this->withToken($tokenA)->postJson('/api/stores/mine/commissioner', [
            'email' => $user->email,
            'document_id' => 'MULTI-001',
        ])->assertCreated();

        $this->app['auth']->forgetGuards();
        $this->withToken($tokenB)->postJson('/api/stores/mine/commissioner', [
            'email' => $user->email,
            'document_id' => 'MULTI-001',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->assertDatabaseCount('store_comisionistas', 1);
    }

    public function test_store_commission_is_credited_only_for_assigned_store_orders(): void
    {
        $storeA = $this->createStore('tienda-comision-a');
        $storeB = $this->createStore('tienda-comision-b');
        $commissioner = User::factory()->create([
            'role' => 'commissioner',
            'approval_status' => 'approved',
            'ref_code' => 'ORV-AONLY',
        ]);
        $commissioner->commissionerAssignment()->create([
            'store_id' => $storeA->id,
            'assignment_scope_key' => 'store:'.$storeA->id,
        ]);
        StoreComisionista::create([
            'store_id' => $storeA->id,
            'active_store_id' => $storeA->id,
            'user_id' => $commissioner->id,
            'email' => $commissioner->email,
            'commission_rate' => 5,
            'referral_code' => 'ORV-AONLY',
            'invite_token' => 'invite-a-only',
            'status' => 'active',
            'invited_at' => now(),
            'accepted_at' => now(),
        ]);

        $category = ProductCategory::create(['name' => 'Cat', 'slug' => 'cat-com-a', 'icon' => 'C', 'position' => 1]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Producto',
            'reference' => 'P-A-1',
            'description' => 'x',
            'stock' => 10,
            'is_demo' => false,
            'is_published' => true,
        ]);

        $orderA = $this->createConfirmedOrder($storeA, $product, 'A-001', 100000, 1);
        $orderA->forceFill(['commissioner_user_id' => $commissioner->id, 'ref_code' => 'ORV-AONLY', 'payment_status' => 'paid'])->save();
        app(CommissionService::class)->acreditar($orderA->fresh());

        $orderB = $this->createConfirmedOrder($storeB, $product, 'B-001', 100000, 1);
        $orderB->forceFill(['commissioner_user_id' => $commissioner->id, 'ref_code' => 'ORV-AONLY', 'payment_status' => 'paid'])->save();
        app(CommissionService::class)->acreditar($orderB->fresh());

        $this->assertDatabaseHas('commissions', [
            'commissioner_user_id' => $commissioner->id,
            'order_type' => 'store_order',
            'order_id' => $orderA->id,
            'commission_cents' => 500000,
        ]);
        $this->assertDatabaseMissing('commissions', [
            'commissioner_user_id' => $commissioner->id,
            'order_type' => 'store_order',
            'order_id' => $orderB->id,
        ]);
    }

    private function createCommissioner(string $slug = 'tienda-comisionista'): array
    {
        $store = $this->createStore($slug);
        $commissioner = User::factory()->create([
            'role' => 'commissioner',
            'approval_status' => 'approved',
            'must_change_password' => true,
            'password' => 'temporary-password',
            'ref_code' => 'REF-'.$store->id,
        ]);
        $commissioner->commissionerAssignment()->create([
            'store_id' => $store->id,
            'assignment_scope_key' => 'store:'.$store->id,
        ]);
        StoreComisionista::create([
            'store_id' => $store->id,
            'active_store_id' => $store->id,
            'user_id' => $commissioner->id,
            'email' => $commissioner->email,
            'commission_rate' => 5,
            'referral_code' => $commissioner->ref_code,
            'invite_token' => 'invite-'.$store->id,
            'status' => 'active',
            'invited_at' => now(),
            'accepted_at' => now(),
        ]);

        return [$commissioner, $store, 'temporary-password'];
    }

    private function createStore(string $slug): Store
    {
        $owner = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
        ]);

        return Store::create([
            'owner_user_id' => $owner->id,
            'name' => str_replace('-', ' ', ucfirst($slug)),
            'slug' => $slug,
            'status' => 'active',
            'approval_status' => 'approved',
        ]);
    }

    private function createConfirmedOrder(Store $store, Product $product, string $number, int $total, int $quantity, string $currency = 'COP'): StoreOrder
    {
        $country = $currency === 'USD' ? 'Ecuador' : 'Colombia';
        $method = StorePaymentMethod::create([
            'store_id' => $store->id,
            'country' => $country,
            'method' => 'bank_transfer',
            'label' => 'Transferencia',
            'instructions' => 'Instrucciones de prueba.',
            'enabled' => true,
        ]);

        $order = StoreOrder::create([
            'store_id' => $store->id,
            'number' => $number,
            'status' => 'confirmed',
            'payment_status' => 'verified_manually',
            'country' => $country,
            'currency' => $currency,
            'payment_method' => $method->method,
            'payment_method_label' => $method->label,
            'payment_instructions' => $method->instructions,
            'customer_name' => 'Datos privados del comprador',
            'customer_email' => 'private@example.com',
            'customer_phone' => '+57000000000',
            'shipping_address' => ['line1' => 'Dirección privada', 'city' => 'Bogotá'],
            'subtotal' => $total,
            'total' => $total,
        ]);
        $order->items()->create([
            'product_id' => $product->id,
            'product_name' => $product->name,
            'product_reference' => $product->reference,
            'quantity' => $quantity,
            'unit_price' => intdiv($total, $quantity),
            'subtotal' => $total,
        ]);

        return $order;
    }
}
