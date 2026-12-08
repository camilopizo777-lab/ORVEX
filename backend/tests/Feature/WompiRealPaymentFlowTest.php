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
use App\Models\StoreOrder;
use App\Models\StorePaymentMethod;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** AI-WOMPI-2.0: checkout real, firma de integridad, webhook y verificación activa. */
class WompiRealPaymentFlowTest extends TestCase
{
    use RefreshDatabase;

    private const INTEGRITY = 'integrity_test_orvex';

    private const EVENTS = 'events_test_orvex';

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        Storage::fake('local');
        config(['filesystems.default' => 'local']);
        config([
            'services.wompi.public_key' => 'pub_test_orvex',
            'services.wompi.private_key' => 'priv_test_orvex',
            'services.wompi.integrity_secret' => self::INTEGRITY,
            'services.wompi.events_secret' => self::EVENTS,
            'services.wompi.sandbox' => true,
            'services.wompi.base_url' => 'https://sandbox.wompi.co/v1',
            'security.require_email_verification' => false,
            'security.force_2fa' => false,
        ]);
        StorePaymentMethod::firstOrCreate(
            ['store_id' => null, 'country' => 'Colombia', 'method' => 'wompi'],
            ['label' => 'Wompi', 'instructions' => 'Pago seguro', 'enabled' => true],
        );
    }

    private function comprador(): User
    {
        return User::factory()->create([
            'role' => 'customer', 'country' => 'Colombia', 'approval_status' => 'approved',
            'email_verified_at' => now(), 'password' => Hash::make('ClaveFuerte123!'),
        ]);
    }

    private function producto(): Product
    {
        $categoria = ProductCategory::create([
            'name' => 'Gorras Wompi', 'slug' => 'gorras-wompi', 'icon' => 'G', 'position' => 1,
        ]);

        return Product::create([
            'product_category_id' => $categoria->id, 'name' => 'Gorra Wompi',
            'reference' => 'WOMPI-001', 'description' => 'Prueba de pago real.',
            'base_price_cop' => 100000, 'country_prices' => ['Colombia' => 100000],
            'stock' => 20, 'is_demo' => false, 'is_published' => true,
        ]);
    }

    public function test_orden_b2c_nace_pending_payment_con_firma_sha256_exacta(): void
    {
        $producto = $this->producto();
        $token = $this->comprador()->createToken('wompi')->plainTextToken;

        $metodo = StorePaymentMethod::whereNull('store_id')->where('country', 'Colombia')->where('method', 'wompi')->firstOrFail();
        $respuesta = $this->withToken($token)->postJson('/api/orders', [
            'country' => 'Colombia', 'payment_method_id' => $metodo->id,
            'items' => [['product_id' => $producto->id, 'quantity' => 2]],
        ])->assertCreated();

        $respuesta->assertJsonPath('order.status', 'pending_payment');
        $respuesta->assertJsonPath('order.payment_status', 'pending');
        $orden = Order::query()->firstOrFail();
        $this->assertNotNull($orden->wompi_reference);
        $this->assertStringStartsWith('ORVEX-B2C-', $orden->wompi_reference);

        $checkout = $this->withToken($token)
            ->postJson("/api/orders/{$orden->id}/wompi/checkout")
            ->assertOk();

        $esperado = hash('sha256', $checkout->json('reference').$checkout->json('amount_in_cents').'COP'.self::INTEGRITY);
        $checkout->assertJsonPath('currency', 'COP');
        $checkout->assertJsonPath('amount_in_cents', 20000000);
        $checkout->assertJsonPath('signature_integrity', $esperado);
        $this->assertSame('pending_payment', $orden->fresh()->status);
    }

    public function test_webhook_firmado_aprueba_y_firma_invalida_da_401(): void
    {
        $producto = $this->producto();
        $token = $this->comprador()->createToken('wompi')->plainTextToken;
        $metodo = StorePaymentMethod::whereNull('store_id')->where('country', 'Colombia')->where('method', 'wompi')->firstOrFail();
        $this->withToken($token)->postJson('/api/orders', [
            'country' => 'Colombia', 'payment_method_id' => $metodo->id,
            'items' => [['product_id' => $producto->id, 'quantity' => 1]],
        ])->assertCreated();
        $orden = Order::query()->firstOrFail();

        $evento = [
            'timestamp' => 1737748800000,
            'signature' => [
                'properties' => [
                    'data.transaction.reference',
                    'data.transaction.status',
                    'data.transaction.amount_in_cents',
                    'data.transaction.currency',
                ],
                'checksum' => '',
            ],
            'data' => ['transaction' => [
                'reference' => $orden->wompi_reference,
                'status' => 'APPROVED',
                'amount_in_cents' => 10000000,
                'currency' => 'COP',
                'id' => 'TRX-ORVEX-REAL-1',
                'payment_method_type' => 'NEQUI',
            ]],
        ];
        $cadena = $orden->wompi_reference.'APPROVED'.'10000000'.'COP'.'1737748800000'.self::EVENTS;
        $evento['signature']['checksum'] = hash('sha256', $cadena);

        $this->postJson('/api/webhooks/wompi', $evento)->assertOk()->assertJsonPath('status', 'paid');
        $orden->refresh();
        $this->assertSame('paid', $orden->payment_status);
        $this->assertSame('TRX-ORVEX-REAL-1', $orden->wompi_transaction_id);
        $this->assertSame('NEQUI', $orden->payment_method_type);
        $this->assertNotNull($orden->paid_at);

        $evento['signature']['checksum'] = str_repeat('0', 64);
        $this->postJson('/api/webhooks/wompi', $evento)->assertStatus(401);
    }

    public function test_verify_con_api_de_wompi_simulada_confirma_instantaneamente(): void
    {
        $producto = $this->producto();
        $token = $this->comprador()->createToken('wompi')->plainTextToken;
        $metodo = StorePaymentMethod::whereNull('store_id')->where('country', 'Colombia')->where('method', 'wompi')->firstOrFail();
        $this->withToken($token)->postJson('/api/orders', [
            'country' => 'Colombia', 'payment_method_id' => $metodo->id,
            'items' => [['product_id' => $producto->id, 'quantity' => 1]],
        ])->assertCreated();
        $orden = Order::query()->firstOrFail();

        Http::fake([
            'sandbox.wompi.co/v1/transactions*' => Http::response([
                'data' => [[
                    'id' => 'TRX-VERIFY-ORVEX',
                    'status' => 'APPROVED',
                    'reference' => $orden->wompi_reference,
                    'amount_in_cents' => (int) $orden->total * 100,
                    'currency' => $orden->currency,
                    'payment_method_type' => 'PSE',
                ]],
            ], 200),
        ]);

        $respuesta = $this->getJson('/api/payments/wompi/verify/'.urlencode($orden->wompi_reference))->assertOk();
        $respuesta->assertJsonPath('status', 'approved');
        $respuesta->assertJsonPath('transaction_id', 'TRX-VERIFY-ORVEX');

        $this->assertSame('paid', $orden->fresh()->payment_status);
        $this->assertSame('TRX-VERIFY-ORVEX', $orden->fresh()->wompi_transaction_id);
        $this->assertNotNull($orden->fresh()->payment_confirmation_sent_at);
        Mail::assertSent(CorporateNotificationMail::class, 1);
        Http::assertSent(fn ($request) => str_contains($request->url(), 'transactions')
            && $request->hasHeader('Authorization', 'Bearer priv_test_orvex'));
    }

    /** Cada reintento pendiente usa referencia única, firma válida y conciliación con la orden original. */
    public function test_reintento_pending_payment_genera_intentos_unicos_y_reconcilia_verify_y_webhook(): void
    {
        $producto = $this->producto();
        $token = $this->comprador()->createToken('wompi-retry')->plainTextToken;
        $metodo = StorePaymentMethod::whereNull('store_id')->where('country', 'Colombia')->where('method', 'wompi')->firstOrFail();
        $this->withToken($token)->postJson('/api/orders', [
            'country' => 'Colombia', 'payment_method_id' => $metodo->id,
            'items' => [['product_id' => $producto->id, 'quantity' => 1]],
        ])->assertCreated();
        $orden = Order::query()->firstOrFail();
        $this->assertSame('pending_payment', $orden->status);

        $primera = $this->withToken($token)->postJson("/api/orders/{$orden->id}/wompi/checkout")->assertOk()->json();
        $segunda = $this->withToken($token)->postJson("/api/orders/{$orden->id}/wompi/checkout")->assertOk()->json();

        $this->assertNotSame($primera['reference'], $segunda['reference']);
        $referenciaOriginal = preg_replace('/-ATT\d+$/', '', $primera['reference']);
        $this->assertSame($referenciaOriginal.'-ATT1', $primera['reference']);
        $this->assertSame($referenciaOriginal.'-ATT2', $segunda['reference']);
        $this->assertSame($segunda['reference'], $orden->fresh()->wompi_reference);

        foreach ([$primera, $segunda] as $intento) {
            $esperada = hash('sha256', $intento['reference'].$intento['amount_in_cents'].$intento['currency'].self::INTEGRITY);
            $this->assertSame($esperada, $intento['signature_integrity']);
        }

        $monto = $segunda['amount_in_cents'];
        Http::fake(['sandbox.wompi.co/v1/transactions/*' => Http::response([
            'data' => [
                'id' => 'TRX-REINTENTO-REAL', 'status' => 'APPROVED', 'reference' => $segunda['reference'],
                'amount_in_cents' => $monto, 'currency' => 'COP', 'payment_method_type' => 'PSE',
            ],
        ], 200)]);

        $this->withToken($token)->postJson('/api/wompi/verify', [
            'transaction_id' => 'TRX-REINTENTO-REAL', 'reference' => $segunda['reference'],
            'amount_in_cents' => $monto, 'currency' => 'COP',
        ])->assertOk()->assertJsonPath('status', 'APPROVED')->assertJsonPath('reference', $segunda['reference']);
        $this->assertSame('paid', $orden->fresh()->payment_status);

        // Un webhook firmado puede llegar con la referencia original o con un intento; ambos concilian la misma orden.
        $evento = [
            'timestamp' => 1737748800000,
            'signature' => [
                'properties' => ['data.transaction.reference', 'data.transaction.status', 'data.transaction.amount_in_cents'],
                'checksum' => '',
            ],
            'data' => ['transaction' => [
                'reference' => $referenciaOriginal, 'status' => 'APPROVED', 'amount_in_cents' => $monto,
                'id' => 'TRX-REINTENTO-REAL', 'currency' => 'COP', 'payment_method_type' => 'PSE',
            ]],
        ];
        $cadena = $referenciaOriginal.'APPROVED'.$monto.'1737748800000'.self::EVENTS;
        $evento['signature']['checksum'] = hash('sha256', $cadena);

        $this->postJson('/api/webhooks/wompi', $evento)->assertOk()->assertJsonPath('status', 'paid');
        $this->assertSame('paid', $orden->fresh()->payment_status);
        $this->assertSame('TRX-REINTENTO-REAL', $orden->fresh()->wompi_transaction_id);
        Mail::assertSent(CorporateNotificationMail::class, 1);
    }

    /** Un B2C autenticado nunca debe ser bloqueado por no estar aprobado como mayorista. */
    /** Seguridad financiera: verify exige APPROVED real, ID, reference, monto y moneda. */
    public function test_verify_transaction_rechaza_estado_distinto_a_aprobado_sin_marcar_pagada(): void
    {
        $cliente = User::factory()->create([
            'role' => 'customer', 'country' => 'Colombia',
            'approval_status' => 'approved', 'email_verified_at' => now(),
        ]);
        $metodo = StorePaymentMethod::create([
            'store_id' => null, 'country' => 'Colombia', 'method' => 'wompi',
            'label' => 'Wompi', 'instructions' => 'Pago seguro', 'enabled' => true,
        ]);
        $producto = $this->producto();
        $this->withToken($cliente->createToken('verify')->plainTextToken)->postJson('/api/orders', [
            'country' => 'Colombia', 'payment_method_id' => $metodo->id,
            'items' => [['product_id' => $producto->id, 'quantity' => 1]],
        ])->assertCreated();
        $orden = Order::query()->firstOrFail();

        Http::fake(['sandbox.wompi.co/v1/transactions/*' => Http::response([
            'data' => [
                'id' => 'TRX-DECLINED', 'status' => 'DECLINED',
                'reference' => $orden->wompi_reference,
                'amount_in_cents' => 6500000, 'currency' => 'COP',
            ],
        ], 200)]);

        $this->postJson('/api/wompi/verify', [
            'transaction_id' => 'TRX-DECLINED', 'reference' => $orden->wompi_reference,
            'amount_in_cents' => 6500000, 'currency' => 'COP',
        ])->assertStatus(422);

        $this->assertSame('pending', $orden->fresh()->payment_status);
        $this->assertSame('pending_payment', $orden->fresh()->status);
        $this->assertNull($orden->fresh()->paid_at);
    }

    /** Un monto distinto al de la orden nunca confirma el pago. */
    public function test_verify_transaction_rechaza_monto_distinto_sin_marcar_pagada(): void
    {
        $cliente = User::factory()->create([
            'role' => 'customer', 'country' => 'Colombia',
            'approval_status' => 'approved', 'email_verified_at' => now(),
        ]);
        $metodo = StorePaymentMethod::create([
            'store_id' => null, 'country' => 'Colombia', 'method' => 'wompi',
            'label' => 'Wompi', 'instructions' => 'Pago seguro', 'enabled' => true,
        ]);
        $producto = $this->producto();
        $this->withToken($cliente->createToken('verify2')->plainTextToken)->postJson('/api/orders', [
            'country' => 'Colombia', 'payment_method_id' => $metodo->id,
            'items' => [['product_id' => $producto->id, 'quantity' => 1]],
        ])->assertCreated();
        $orden = Order::query()->firstOrFail();

        Http::fake(['sandbox.wompi.co/v1/transactions/*' => Http::response([
            'data' => [
                'id' => 'TRX-APROBADA', 'status' => 'APPROVED',
                'reference' => $orden->wompi_reference,
                'amount_in_cents' => 999, 'currency' => 'COP',
            ],
        ], 200)]);

        $this->postJson('/api/wompi/verify', [
            'transaction_id' => 'TRX-APROBADA', 'reference' => $orden->wompi_reference,
            'amount_in_cents' => 6500000, 'currency' => 'COP',
        ])->assertStatus(422);

        $this->assertSame('pending', $orden->fresh()->payment_status);
        $this->assertNull($orden->fresh()->paid_at);
    }

    public function test_b2c_sin_aprobacion_mayorista_puede_comprar_y_recibe_wompi_checkout(): void
    {
        $producto = $this->producto();
        $comprador = User::factory()->create([
            'role' => 'customer', 'country' => 'Colombia', 'approval_status' => 'pending',
            'email_verified_at' => now(), 'password' => Hash::make('ClaveFuerte123!'),
        ]);
        $token = $comprador->createToken('b2c')->plainTextToken;
        $metodo = StorePaymentMethod::whereNull('store_id')->where('country', 'Colombia')->where('method', 'wompi')->firstOrFail();

        $respuesta = $this->withToken($token)->postJson('/api/orders', [
            'country' => 'Colombia', 'payment_method_id' => $metodo->id,
            'items' => [['product_id' => $producto->id, 'quantity' => 1]],
        ])->assertCreated();

        $respuesta->assertJsonPath('order.status', 'pending_payment');
        $respuesta->assertJsonPath('order.payment_status', 'pending');
        $respuesta->assertJsonStructure(['wompi_checkout' => ['reference', 'amount_in_cents', 'signature_integrity']]);
        $this->assertSame('pending', $comprador->fresh()->approval_status);
    }

    public function test_store_wompi_paga_5_por_ciento_solo_con_ref_y_confirma_correo_idempotentemente(): void
    {
        $producto = $this->producto();
        $cliente = $this->comprador();
        $owner = User::factory()->create(['role' => 'b2b_customer', 'approval_status' => 'approved']);
        $store = Store::create([
            'owner_user_id' => $owner->id,
            'name' => 'Tienda Comisionista',
            'slug' => 'tienda-comisionista-wompi',
            'status' => 'active',
            'approval_status' => 'approved',
        ]);
        $commissioner = User::factory()->create([
            'role' => 'commissioner',
            'ref_code' => 'ST-REF-001',
            'must_change_password' => false,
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
            'referral_code' => 'ST-REF-001',
            'invite_token' => 'invite-store-wompi-1',
            'status' => 'active',
            'invited_at' => now(),
            'accepted_at' => now(),
        ]);
        StoreInventory::create([
            'store_id' => $store->id,
            'product_id' => $producto->id,
            'stock' => 10,
            'retail_prices' => ['Colombia' => 100000],
        ]);
        $paymentMethod = StorePaymentMethod::whereNull('store_id')
            ->where('country', 'Colombia')
            ->where('method', 'wompi')
            ->firstOrFail();

        $checkout = fn (?string $refCode) => $this->postJson('/api/stores/'.$store->slug.'/orders', [
            'customer' => ['name' => 'Comprador B2C', 'email' => $cliente->email, 'phone' => '3001234567'],
            'country' => 'Colombia',
            'pay_with_wompi' => true,
            'payment_method_id' => $paymentMethod->id,
            'ref_code' => $refCode,
            'shipping_address' => ['line1' => 'Calle 1', 'city' => 'Bogotá'],
            'items' => [['product_id' => $producto->id, 'quantity' => 1]],
        ])->assertCreated();

        $checkout($commissioner->ref_code)->assertJsonStructure(['wompi_checkout' => ['reference', 'amount_in_cents']]);
        $atribuido = StoreOrder::query()->latest('id')->firstOrFail();
        $this->aprobarWebhookStore($atribuido, 'TRX-STORE-ATTRIBUTED');
        $this->aprobarWebhookStore($atribuido, 'TRX-STORE-ATTRIBUTED');

        $this->assertSame(500000, (int) $atribuido->fresh()->commission_cents);
        $this->assertDatabaseHas('commissions', [
            'commissioner_user_id' => $commissioner->id,
            'order_type' => 'store_order',
            'order_id' => $atribuido->id,
            'sale_cents' => 10000000,
            'commission_cents' => 500000,
            'rate_percent' => 5,
        ]);

        $checkout(null);
        $directo = StoreOrder::query()->latest('id')->firstOrFail();
        $this->aprobarWebhookStore($directo, 'TRX-STORE-DIRECT');
        $this->assertNull($directo->fresh()->commissioner_user_id);
        $this->assertSame(0, (int) $directo->fresh()->commission_cents);
        $this->assertSame(1, Commission::query()->where('order_type', 'store_order')->count());
        Mail::assertSent(CorporateNotificationMail::class, 3);
        Mail::assertSent(CorporateNotificationMail::class, fn (CorporateNotificationMail $mail): bool => $mail->hasTo($commissioner->email)
            && str_contains($mail->subjectLine, 'Venta exitosa')
        );
    }

    public function test_orvex_b2c_acredita_5_por_ciento_solo_con_asesor_seleccionado(): void
    {
        $producto = $this->producto();
        $cliente = $this->comprador();
        $commissioner = User::factory()->create([
            'role' => 'commissioner',
            'ref_code' => 'ORV-REF-001',
            'must_change_password' => false,
        ]);
        $commissioner->commissionerAssignment()->create([
            'store_id' => null,
            'assignment_scope_key' => 'orvex:principal',
        ]);
        $metodo = StorePaymentMethod::whereNull('store_id')
            ->where('country', 'Colombia')
            ->where('method', 'wompi')
            ->firstOrFail();
        $token = $cliente->createToken('orvex-b2c')->plainTextToken;
        $createOrder = function (bool $withAdvisor) use ($producto, $metodo, $token, $commissioner): Order {
            $payload = [
                'country' => 'Colombia',
                'payment_method_id' => $metodo->id,
                'items' => [['product_id' => $producto->id, 'quantity' => 1]],
            ];
            if ($withAdvisor) {
                $payload['referral_code'] = 'ORV-REF-001';
                $payload['commissioner_id'] = $commissioner->id;
            }

            $this->withToken($token)->postJson('/api/orders', $payload)->assertCreated();

            return Order::query()->latest('id')->firstOrFail();
        };

        $attributed = $createOrder(true);
        $this->assertSame($commissioner->id, $attributed->commissioner_user_id);
        $this->aprobarWebhookOrder($attributed, 'TRX-ORVEX-ATTRIBUTED');
        $this->aprobarWebhookOrder($attributed, 'TRX-ORVEX-ATTRIBUTED');
        $this->assertSame(500000, (int) $attributed->fresh()->commission_cents);
        $this->assertDatabaseHas('commissions', [
            'commissioner_user_id' => $commissioner->id,
            'order_type' => 'order',
            'order_id' => $attributed->id,
            'sale_cents' => 10000000,
            'commission_cents' => 500000,
            'rate_percent' => 5,
        ]);
        $this->assertNotNull($attributed->fresh()->commissioner_sale_email_sent_at);

        $direct = $createOrder(false);
        $this->aprobarWebhookOrder($direct, 'TRX-ORVEX-DIRECT');
        $this->assertNull($direct->fresh()->commissioner_user_id);
        $this->assertSame(0, (int) $direct->fresh()->commission_cents);
        $this->assertSame(1, Commission::query()->where('order_type', 'order')->count());
        Mail::assertSent(CorporateNotificationMail::class, 3);
        Mail::assertSent(CorporateNotificationMail::class, fn (CorporateNotificationMail $mail): bool => $mail->hasTo($commissioner->email)
            && str_contains($mail->subjectLine, 'Venta exitosa')
        );
    }

    public function test_orvex_b2b_colombia_con_wompi_atribuye_comisionista_y_liquida_al_pago(): void
    {
        $producto = $this->producto();
        $cliente = User::factory()->create(['role' => 'b2b_customer', 'approval_status' => 'approved']);
        $commissioner = User::factory()->create(['role' => 'commissioner', 'ref_code' => 'ORV-B2B-01', 'must_change_password' => false]);
        $commissioner->commissionerAssignment()->create(['store_id' => null, 'assignment_scope_key' => 'orvex:principal']);
        $payment = StorePaymentMethod::whereNull('store_id')->where('country', 'Colombia')->where('method', 'wompi')->firstOrFail();
        $token = $cliente->createToken('orvex-b2b-wompi')->plainTextToken;

        $response = $this->withToken($token)->postJson('/api/orders', [
            'country' => 'Colombia', 'payment_method_id' => $payment->id,
            'referral_code' => 'ORV-B2B-01', 'commissioner_id' => $commissioner->id,
            'items' => [['product_id' => $producto->id, 'quantity' => 1]],
        ])->assertCreated();

        $order = Order::query()->findOrFail($response->json('order.id'));
        $this->assertSame($commissioner->id, $order->commissioner_user_id);
        $this->assertSame('pending', $order->payment_status);
        $this->assertNotNull($order->wompi_reference);
        $this->aprobarWebhookOrder($order, 'TRX-ORVEX-B2B-COMMISSION');
        $this->aprobarWebhookOrder($order, 'TRX-ORVEX-B2B-COMMISSION');
        $this->assertDatabaseHas('commissions', [
            'commissioner_user_id' => $commissioner->id,
            'order_type' => 'order', 'order_id' => $order->id,
            'rate_percent' => 5, 'commission_cents' => 500000,
        ]);
        $this->assertNotNull($order->fresh()->commissioner_sale_email_sent_at);
        Mail::assertSent(CorporateNotificationMail::class, fn (CorporateNotificationMail $mail): bool => $mail->hasTo($commissioner->email) && str_contains($mail->subjectLine, 'Venta exitosa')
        );
        Mail::assertSent(CorporateNotificationMail::class, 2);
    }

    private function aprobarWebhookOrder(Order $order, string $transactionId): void
    {
        $evento = [
            'timestamp' => 1737748800000,
            'signature' => [
                'properties' => [
                    'data.transaction.id',
                    'data.transaction.reference',
                    'data.transaction.status',
                    'data.transaction.amount_in_cents',
                    'data.transaction.currency',
                ],
                'checksum' => '',
            ],
            'data' => ['transaction' => [
                'id' => $transactionId,
                'reference' => $order->wompi_reference,
                'status' => 'APPROVED',
                'amount_in_cents' => (int) $order->total * 100,
                'currency' => $order->currency,
                'payment_method_type' => 'PSE',
            ]],
        ];
        $cadena = $transactionId.$order->wompi_reference.'APPROVED'.((int) $order->total * 100).$order->currency.'1737748800000'.self::EVENTS;
        $evento['signature']['checksum'] = hash('sha256', $cadena);

        $this->postJson('/api/webhooks/wompi', $evento)
            ->assertOk()
            ->assertJsonPath('status', 'paid');
    }

    private function aprobarWebhookStore(StoreOrder $order, string $transactionId): void
    {
        $evento = [
            'timestamp' => 1737748800000,
            'signature' => [
                'properties' => [
                    'data.transaction.id',
                    'data.transaction.reference',
                    'data.transaction.status',
                    'data.transaction.amount_in_cents',
                    'data.transaction.currency',
                ],
                'checksum' => '',
            ],
            'data' => ['transaction' => [
                'id' => $transactionId,
                'reference' => $order->wompi_reference,
                'status' => 'APPROVED',
                'amount_in_cents' => (int) $order->total * 100,
                'currency' => $order->currency,
                'payment_method_type' => 'PSE',
            ]],
        ];
        $cadena = $transactionId.$order->wompi_reference.'APPROVED'.((int) $order->total * 100).$order->currency.'1737748800000'.self::EVENTS;
        $evento['signature']['checksum'] = hash('sha256', $cadena);

        $this->postJson('/api/webhooks/wompi', $evento)
            ->assertOk()
            ->assertJsonPath('status', 'paid');
    }
}
