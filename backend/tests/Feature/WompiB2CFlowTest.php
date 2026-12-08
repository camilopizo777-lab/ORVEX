<?php

namespace Tests\Feature;

use App\Mail\OrderInvoiceMail;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Receipt;
use App\Models\StorePaymentMethod;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class WompiB2CFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Config::set('filesystems.default', 'local');
        Config::set('services.wompi.events_secret', 'eventos-secret-orvex');
        Storage::fake('local');
        Mail::fake();
    }

    public function test_b2c_order_requires_wompi_and_rejects_credit_terms(): void
    {
        [$cliente, $metodo, $producto] = $this->contexto();

        $this->withToken($cliente->createToken('b2c')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'credit_terms' => true,
                'items' => [['product_id' => $producto->id, 'quantity' => 1]],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('credit_terms');

        $respuesta = $this->withToken($cliente->createToken('b2c2')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'payment_method_id' => $metodo->id,
                'items' => [['product_id' => $producto->id, 'quantity' => 1]],
            ]);
        $respuesta->assertCreated()->assertJsonPath('order.payment_status', 'pending');
        $this->assertDatabaseMissing('receipts', ['order_id' => $respuesta->json('order.id')]);
    }

    public function test_wompi_webhook_valid_signature_creates_invoice_in_object_storage_and_sends_email(): void
    {
        [$cliente, $metodo, $producto] = $this->contexto();
        $respuesta = $this->withToken($cliente->createToken('pago')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'payment_method_id' => $metodo->id,
                'items' => [['product_id' => $producto->id, 'quantity' => 2]],
            ]);
        $respuesta->assertCreated();
        $order = Order::query()->firstOrFail();
        $this->assertDatabaseMissing('receipts', ['order_id' => $order->id]);

        $payload = $this->payloadWompi($order, 'APPROVED');
        $checksum = $this->checksum($payload);
        $payload['signature']['checksum'] = $checksum;

        $this->postJson('/api/webhooks/wompi', $payload, ['X-Event-Checksum' => $checksum])
            ->assertOk()
            ->assertJsonPath('received', true);

        $order->refresh();
        $this->assertSame('paid', $order->payment_status);
        $receipt = Receipt::query()->firstOrFail();
        $this->assertStringStartsWith('ORV-FAC-', $receipt->number);
        Storage::disk('local')->assertExists($receipt->invoice_path);
        Mail::assertSent(OrderInvoiceMail::class, 1);
    }

    public function test_wompi_webhook_rejects_invalid_signature_and_tampered_amount(): void
    {
        [$cliente, $metodo, $producto] = $this->contexto();
        $this->withToken($cliente->createToken('pago')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'payment_method_id' => $metodo->id,
                'items' => [['product_id' => $producto->id, 'quantity' => 1]],
            ])->assertCreated();
        $order = Order::query()->firstOrFail();

        $payload = $this->payloadWompi($order, 'APPROVED');
        $payload['signature']['checksum'] = str_repeat('0', 64);
        $this->postJson('/api/webhooks/wompi', $payload, ['X-Event-Checksum' => str_repeat('0', 64)])
            ->assertUnauthorized();

        $payload = $this->payloadWompi($order, 'APPROVED');
        $payload['data']['transaction']['amount_in_cents'] = 999999;
        $payload['signature']['checksum'] = $this->checksum($payload);
        $this->postJson('/api/webhooks/wompi', $payload, ['X-Event-Checksum' => $payload['signature']['checksum']])
            ->assertStatus(422);
        $this->assertDatabaseMissing('receipts', ['order_id' => $order->id]);
    }

    public function test_wompi_webhook_is_idempotent_on_duplicate_event(): void
    {
        [$cliente, $metodo, $producto] = $this->contexto();
        $this->withToken($cliente->createToken('pago')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'payment_method_id' => $metodo->id,
                'items' => [['product_id' => $producto->id, 'quantity' => 1]],
            ])->assertCreated();
        $order = Order::query()->firstOrFail();

        $payload = $this->payloadWompi($order, 'APPROVED');
        $payload['signature']['checksum'] = $this->checksum($payload);
        $this->postJson('/api/webhooks/wompi', $payload, ['X-Event-Checksum' => $payload['signature']['checksum']])->assertOk();
        $segundo = $this->postJson('/api/webhooks/wompi', $payload, ['X-Event-Checksum' => $payload['signature']['checksum']]);
        $segundo->assertOk()->assertJsonPath('duplicate', true);
        $this->assertSame(1, Receipt::query()->count());
        Mail::assertSent(OrderInvoiceMail::class, 1);
    }

    public function test_b2b_customer_never_enters_wompi_b2c_flow(): void
    {
        [$cliente] = $this->contexto();
        $b2b = User::factory()->create(['role' => 'b2b_customer', 'approval_status' => 'approved', 'country' => 'Colombia', 'credit_limit' => 1000000]);
        $metodo = StorePaymentMethod::query()->firstOrFail();
        $producto = Product::query()->firstOrFail();

        $this->withToken($b2b->createToken('b2b')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'credit_terms' => true,
                'payment_method_id' => $metodo->id,
                'items' => [['product_id' => $producto->id, 'quantity' => 1]],
            ])
            ->assertCreated()
            ->assertJsonPath('order.payment_status', 'por_cobrar');
        $this->assertSame(0, Receipt::query()->count());
    }

    /** @return array{0: User, 1: StorePaymentMethod, 2: Product} */
    private function contexto(): array
    {
        $cliente = User::factory()->create(['role' => 'customer', 'approval_status' => 'approved', 'country' => 'Colombia']);
        $metodo = StorePaymentMethod::create([
            'store_id' => null,
            'country' => 'Colombia',
            'method' => 'wompi',
            'label' => 'Wompi Sandbox (demo)',
            'instructions' => 'Pago seguro con Wompi Sandbox.',
            'enabled' => true,
        ]);
        $categoria = ProductCategory::create(['name' => 'Gorras', 'slug' => 'gorras-wompi', 'icon' => 'G', 'position' => 1]);
        $producto = Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra Wompi',
            'reference' => 'CAP-WOMPI-001',
            'description' => 'Producto de prueba.',
            'base_price_cop' => 50000,
            'country_prices' => ['Colombia' => 50000],
            'stock' => 20,
            'is_demo' => false,
            'is_published' => true,
        ]);

        return [$cliente, $metodo, $producto];
    }

    /** @return array<string, mixed> */
    private function payloadWompi(Order $order, string $status): array
    {
        return [
            'timestamp' => 1737748800000,
            'data' => [
                'transaction' => [
                    'id' => 'TRX-'.str_pad((string) $order->id, 8, '0', STR_PAD_LEFT),
                    'reference' => $order->wompi_reference ?: 'ORVEX-'.$order->number,
                    'status' => $status,
                    'amount_in_cents' => $order->total * 100,
                    'currency' => $order->currency,
                ],
            ],
            'signature' => [
                'properties' => ['data.transaction.reference', 'data.transaction.status', 'data.transaction.amount_in_cents'],
                'checksum' => '',
            ],
        ];
    }

    /** @param array<string, mixed> $payload */
    private function checksum(array $payload): string
    {
        $cadena = '';
        foreach ($payload['signature']['properties'] as $propiedad) {
            $cadena .= (string) data_get($payload, $propiedad, '');
        }
        $cadena .= (string) data_get($payload, 'timestamp', '');
        $cadena .= 'eventos-secret-orvex';

        return hash('sha256', $cadena);
    }
}
