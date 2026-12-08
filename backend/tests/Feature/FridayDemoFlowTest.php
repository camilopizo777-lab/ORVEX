<?php

namespace Tests\Feature;

use App\Mail\CorporateNotificationMail;
use App\Models\Commission;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StoreComisionista;
use App\Models\StoreInventory;
use App\Models\StoreInventoryMovement;
use App\Models\StoreOrder;
use App\Models\StorePaymentMethod;
use App\Models\User;
use App\Services\CommissionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class FridayDemoFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        config([
            'services.wompi.public_key' => 'pub_test_friday',
            'services.wompi.private_key' => 'priv_test_friday',
            'services.wompi.integrity_secret' => 'integrity_friday',
            'services.wompi.events_secret' => 'events_friday',
            'services.wompi.sandbox' => true,
            'services.wompi.base_url' => 'https://sandbox.wompi.co/v1',
            'security.require_email_verification' => false,
            'security.force_2fa' => false,
        ]);
    }

    public function test_friday_b2b_paid_orders_stock_two_stores_and_their_commissioners_earn_five_percent(): void
    {
        $category = ProductCategory::create([
            'name' => 'Gorras viernes',
            'slug' => 'gorras-viernes',
            'icon' => 'G',
            'position' => 1,
        ]);
        $product1 = $this->product($category, 'FRIDAY-B2B-001');
        $product2 = $this->product($category, 'FRIDAY-B2B-002');
        $method = StorePaymentMethod::create([
            'store_id' => null,
            'country' => 'Colombia',
            'method' => 'wompi',
            'label' => 'Wompi Sandbox',
            'instructions' => 'Pago seguro.',
            'enabled' => true,
        ]);

        [$owner1, $store1] = $this->approvedStore('B2B 1', 'b2b-1');
        [$owner2, $store2] = $this->approvedStore('B2B 2', 'b2b-2');
        StoreInventory::create([
            'store_id' => $store1->id,
            'product_id' => $product1->id,
            'stock' => 3,
            'retail_prices' => ['Colombia' => 2500],
        ]);

        $order1 = $this->buyWholesaleAndApprove($owner1, $product1, $method, 'TRX-FRIDAY-B2B-1');
        $order2 = $this->buyWholesaleAndApprove($owner2, $product2, $method, 'TRX-FRIDAY-B2B-2');

        $this->assertSame($owner2->id, $order2->user_id);
        $this->assertSame('paid', $order1->fresh()->payment_status);
        $this->assertSame('paid', $order2->fresh()->payment_status);
        $this->assertDatabaseHas('store_inventory_movements', [
            'order_id' => $order2->id,
            'store_id' => $store2->id,
            'product_id' => $product2->id,
            'type' => 'purchase',
        ]);
        $this->assertSame(11, (int) StoreInventory::query()
            ->where('store_id', $store1->id)->where('product_id', $product1->id)->value('stock'));
        $this->assertSame(8, (int) StoreInventory::query()
            ->where('store_id', $store2->id)->where('product_id', $product2->id)->value('stock'));
        $this->assertSame(2500, (int) StoreInventory::query()
            ->where('store_id', $store1->id)->where('product_id', $product1->id)->firstOrFail()->retail_prices['Colombia']);
        $this->assertSame(2000, (int) StoreInventory::query()
            ->where('store_id', $store2->id)->where('product_id', $product2->id)->firstOrFail()->retail_prices['Colombia']);
        $this->assertSame(1, StoreInventoryMovement::query()
            ->where('order_id', $order1->id)->where('type', 'purchase')->count());
        $this->assertSame(1, StoreInventoryMovement::query()
            ->where('order_id', $order2->id)->where('type', 'purchase')->count());

        $admin = User::factory()->create(['role' => 'admin']);
        $adminToken = $admin->createToken('dispatch-after-payment')->plainTextToken;
        foreach ([$order1, $order2] as $order) {
            $this->app['auth']->forgetGuards();
            $this->withToken($adminToken)->patchJson('/api/admin/orders/'.$order->id.'/despachar', [
                'destination_city' => 'Bogotá',
            ])->assertOk();
        }
        $this->assertSame(11, (int) StoreInventory::query()
            ->where('store_id', $store1->id)->where('product_id', $product1->id)->value('stock'));
        $this->assertSame(8, (int) StoreInventory::query()
            ->where('store_id', $store2->id)->where('product_id', $product2->id)->value('stock'));
        $this->assertSame(92, (int) $product1->fresh()->stock);
        $this->assertSame(92, (int) $product2->fresh()->stock);

        foreach ([
            [$owner1, $store1, $product1, 11, 2500],
            [$owner2, $store2, $product2, 8, 2000],
        ] as [$owner, $store, $product, $expectedStock, $expectedRetailPrice]) {
            $token = $owner->createToken('inventory-check')->plainTextToken;
            $this->app['auth']->forgetGuards();
            $this->withToken($token)->getJson('/api/stores/mine/inventory')
                ->assertOk()
                ->assertJsonPath('store.id', $store->id)
                ->assertJsonPath('inventory.0.product_id', $product->id)
                ->assertJsonPath('inventory.0.stock', $expectedStock)
                ->assertJsonPath('inventory.0.retail_prices.Colombia', $expectedRetailPrice);
            $this->getJson('/api/stores/'.$store->slug)
                ->assertOk()
                ->assertJsonPath('products.0.id', $product->id)
                ->assertJsonPath('products.0.stock', $expectedStock)
                ->assertJsonPath('products.0.country_prices.Colombia', $expectedRetailPrice);
        }

        $commissioners = [];
        foreach ([[$owner1, $store1, 'C1'], [$owner2, $store2, 'C2']] as [$owner, $store, $name]) {
            $ownerToken = $owner->createToken('commissioner-assignment')->plainTextToken;
            $account = User::factory()->create([
                'name' => $name.' Comisionista',
                'email' => strtolower($name).'@example.com',
                'password' => $name.'Pass123!',
                'role' => 'customer',
                'approval_status' => 'approved',
            ]);
            $account2 = User::factory()->create([
                'name' => $name.' Segundo',
                'email' => strtolower($name).'.segundo@example.com',
                'password' => $name.'Pass456!',
                'role' => 'customer',
                'approval_status' => 'approved',
            ]);
            $this->app['auth']->forgetGuards();
            $response = $this->withToken($ownerToken)->postJson('/api/stores/mine/commissioner', [
                'email' => $account->email,
                'document_id' => 'FRIDAY-DOC-'.$name,
            ])->assertCreated();
            $commissioners[$name] = User::query()->findOrFail($response->json('commissioner.user_id'));
            $this->app['auth']->forgetGuards();
            $this->withToken($ownerToken)->postJson('/api/stores/mine/commissioner', [
                'email' => $account2->email,
                'document_id' => 'FRIDAY-DOC2-'.$name,
            ])->assertUnprocessable()->assertJsonValidationErrors('store_id');
        }

        foreach ([[$store1, $product1, 'C1'], [$store2, $product2, 'C2']] as [$store, $product, $name]) {
            $commissioner = $commissioners[$name];
            $invite = StoreComisionista::query()
                ->where('store_id', $store->id)
                ->where('user_id', $commissioner->id)
                ->firstOrFail();
            $this->assertSame($commissioner->ref_code, $invite->referral_code);
            $this->assertSame('commissioner', $invite->user->role);
            $this->assertSame($store->id, $invite->user->commissionerAssignment->store_id);
            $publicStore = $this->getJson('/api/public/stores/'.$store->slug)
                ->assertOk()
                ->assertJsonPath('commissioner.id', $commissioner->id)
                ->assertJsonPath('commissioner.name', $commissioner->name)
                ->assertJsonPath('commissioner.code', $commissioner->ref_code);
            $otherCommissioner = $commissioners[$name === 'C1' ? 'C2' : 'C1'];
            $publicStore->assertJsonMissing(['id' => $otherCommissioner->id, 'name' => $otherCommissioner->name]);
            $this->assertSame(
                $commissioner->id,
                app(CommissionService::class)->resolver($commissioner->ref_code, $store->id)?->id,
            );
            $this->sellDirectAndWithCommissioner($store, $product, $commissioners[$name], $name);
        }

        $this->assertSame(2, Commission::query()->where('order_type', 'store_order')->count());
        $this->assertDatabaseHas('commissions', [
            'commissioner_user_id' => $commissioners['C1']->id,
            'order_type' => 'store_order',
            'commission_cents' => 12500,
            'rate_percent' => 5,
        ]);
        $this->assertDatabaseHas('commissions', [
            'commissioner_user_id' => $commissioners['C2']->id,
            'order_type' => 'store_order',
            'commission_cents' => 10000,
            'rate_percent' => 5,
        ]);
        $this->assertSame(10, Mail::sent(CorporateNotificationMail::class)->count());
        foreach ($commissioners as $commissioner) {
            $saleNotices = Mail::sent(CorporateNotificationMail::class)->filter(
                fn (CorporateNotificationMail $mail): bool => $mail->to[0]['address'] === $commissioner->email
                    && str_starts_with($mail->subjectLine, 'ORVEX · ¡Venta exitosa! Ganaste una comisión en '),
            );
            $this->assertCount(1, $saleNotices);
        }
    }

    private function product(ProductCategory $category, string $reference): Product
    {
        return Product::create([
            'product_category_id' => $category->id,
            'name' => 'Gorra '.$reference,
            'reference' => $reference,
            'description' => 'Inventario mayorista para el escenario de sustentación.',
            'base_price_cop' => 2000,
            'country_prices' => str_ends_with($reference, '002')
                ? ['Venezuela' => 1500]
                : ['Colombia' => 1000],
            'stock' => 100,
            'is_demo' => false,
            'is_published' => true,
        ]);
    }

    /** @return array{0: User, 1: Store} */
    private function approvedStore(string $name, string $slug): array
    {
        $owner = User::factory()->create([
            'name' => $name,
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
            'email_verified_at' => now(),
            'country' => 'Colombia',
        ]);
        $store = Store::create([
            'owner_user_id' => $owner->id,
            'name' => $name,
            'slug' => $slug,
            'status' => 'active',
            'approval_status' => 'approved',
        ]);
        $owner->forceFill(['store_id' => $store->id])->save();

        return [$owner->fresh(), $store];
    }

    private function buyWholesaleAndApprove(
        User $owner,
        Product $product,
        StorePaymentMethod $method,
        string $transactionId,
    ): Order {
        $token = $owner->createToken('wholesale-checkout')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $response = $this->withToken($token)->postJson('/api/orders', [
            'country' => 'Colombia',
            'payment_method_id' => $method->id,
            'items' => [['product_id' => $product->id, 'quantity' => 8]],
        ])->assertCreated();
        $orderId = (int) $response->json('order.id');

        $this->app['auth']->forgetGuards();
        $checkout = $this->withToken($token)->postJson('/api/orders/'.$orderId.'/wompi/checkout')->assertOk();
        $this->assertTrue(str_starts_with($checkout->json('reference'), 'ORVEX-B2B-'));

        $order = Order::query()->findOrFail($orderId);
        $event = $this->approvedEvent($order, $transactionId);
        $this->postJson('/api/webhooks/wompi', $event)
            ->assertOk()
            ->assertJsonPath('status', 'paid');
        $this->postJson('/api/webhooks/wompi', $event)
            ->assertOk()
            ->assertJsonPath('duplicate', true);

        return $order->fresh();
    }

    private function sellDirectAndWithCommissioner(
        Store $store,
        Product $product,
        User $commissioner,
        string $commissionerLabel,
    ): void {
        $inventory = StoreInventory::query()
            ->where('store_id', $store->id)
            ->where('product_id', $product->id)
            ->firstOrFail();
        $startingStock = (int) $inventory->stock;
        $retailPrice = (int) $inventory->retail_prices['Colombia'];
        $paymentMethod = StorePaymentMethod::query()->whereNull('store_id')
            ->where('country', 'Colombia')->where('method', 'wompi')->firstOrFail();
        $basePayload = [
            'customer' => ['name' => 'Cliente final', 'email' => 'cliente.final@example.com', 'phone' => '+573001112233'],
            'country' => 'Colombia',
            'pay_with_wompi' => true,
            'payment_method_id' => $paymentMethod->id,
            'shipping_address' => ['line1' => 'Calle 1 # 2-3', 'city' => 'Bogotá'],
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ];

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/stores/'.$store->slug.'/orders', $basePayload)
            ->assertCreated()
            ->assertJsonPath('order.payment_status', 'pending');
        $direct = StoreOrder::query()->latest('id')->firstOrFail();
        $this->assertSame($startingStock - 1, (int) $inventory->fresh()->stock);
        $this->postJson('/api/webhooks/wompi', $this->approvedEvent($direct, 'TRX-DIRECT-'.$commissionerLabel))
            ->assertOk()
            ->assertJsonPath('status', 'paid');
        $this->assertNull($direct->fresh()->commissioner_user_id);
        $this->assertSame(0, (int) $direct->fresh()->commission_cents);

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/stores/'.$store->slug.'/orders', [
            ...$basePayload,
            'customer' => [
                'name' => 'Cliente atribuido',
                'email' => 'cliente.atribuido.'.strtolower($commissionerLabel).'@example.com',
                'phone' => '+573009998877',
            ],
            'ref_code' => $commissioner->fresh()->ref_code,
        ])->assertCreated();
        $attributed = StoreOrder::query()->latest('id')->firstOrFail();
        $this->assertSame($commissioner->id, $attributed->commissioner_user_id);
        $this->postJson('/api/webhooks/wompi', $this->approvedEvent($attributed, 'TRX-ATTR-'.$commissionerLabel))
            ->assertOk()
            ->assertJsonPath('status', 'paid');
        $this->postJson('/api/webhooks/wompi', $this->approvedEvent($attributed, 'TRX-ATTR-'.$commissionerLabel))
            ->assertOk()
            ->assertJsonPath('duplicate', true);
        $this->assertSame((int) round($retailPrice * 100 * 0.05), (int) $attributed->fresh()->commission_cents);
        $this->assertNotNull($attributed->fresh()->commissioner_sale_email_sent_at);
        $saleMails = Mail::sent(CorporateNotificationMail::class)->filter(
            fn (CorporateNotificationMail $mail): bool => $mail->to[0]['address'] === $commissioner->email
                && str_starts_with($mail->subjectLine, 'ORVEX · ¡Venta exitosa! Ganaste una comisión en '),
        );
        $this->assertCount(1, $saleMails);

        $this->assertSame(
            $startingStock - 2,
            (int) StoreInventory::query()->findOrFail($inventory->id)->fresh()->stock,
        );
        $verificationMail = Mail::sent(CorporateNotificationMail::class)->first(
            fn (CorporateNotificationMail $mail): bool => $mail->to[0]['address'] === $commissioner->email
                && isset($mail->summary['Contraseña de acceso']),
        );
        $this->assertNotNull($verificationMail);
        $this->openCommissionerPanel($commissioner, (string) $verificationMail->summary['Contraseña de acceso']);
    }

    private function openCommissionerPanel(User $commissioner, string $password): void
    {
        $this->app['auth']->forgetGuards();
        $login = $this->postJson('/api/auth/login', [
            'email' => $commissioner->email,
            'password' => $password,
            'store_slug' => $commissioner->commissionerAssignment->store->slug,
        ])->assertOk();
        $token = $login->json('token');

        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/commissioner/stores/'.$commissioner->commissionerAssignment->store->slug.'/dashboard')
            ->assertOk()
            ->assertJsonPath('metrics.confirmed_orders', 1)
            ->assertJsonPath('metrics.commission_cents', (int) round(
                (float) StoreOrder::query()
                    ->where('commissioner_user_id', $commissioner->id)
                    ->value('total') * 100 * 0.05,
            ));
    }

    /** @return array<string, mixed> */
    private function approvedEvent(Order|StoreOrder $order, string $transactionId): array
    {
        $properties = [
            'data.transaction.reference',
            'data.transaction.status',
            'data.transaction.amount_in_cents',
            'data.transaction.currency',
        ];
        $event = [
            'timestamp' => 1796250000000,
            'data' => ['transaction' => [
                'id' => $transactionId,
                'reference' => $order->wompi_reference,
                'status' => 'APPROVED',
                'amount_in_cents' => (int) round((float) $order->total * 100),
                'currency' => $order->currency,
                'payment_method_type' => 'CARD',
            ]],
            'signature' => ['properties' => $properties, 'checksum' => ''],
        ];
        $signature = '';
        foreach ($properties as $property) {
            $signature .= (string) data_get($event, $property, '');
        }
        $signature .= (string) $event['timestamp'].'events_friday';
        $event['signature']['checksum'] = hash('sha256', $signature);

        return $event;
    }
}
