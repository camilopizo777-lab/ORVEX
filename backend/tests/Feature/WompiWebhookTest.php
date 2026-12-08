<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use App\Mail\CorporateNotificationMail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class WompiWebhookTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET = 'events_test_orvex';

    protected function setUp(): void
    {
        parent::setUp();

        config(['services.wompi.events_secret' => self::SECRET]);
        Mail::fake();
    }

    public function test_a_valid_signed_event_updates_the_order_payment_status(): void
    {
        $order = $this->createOrder();

        $this->postJson('/api/payments/wompi/webhook', $this->payload($order, 'APPROVED'))
            ->assertOk()
            ->assertJsonPath('received', true);

        $order->refresh();
        $this->assertSame('paid', $order->payment_status);
        $this->assertSame('tx-orvex-1', $order->wompi_transaction_id);
    }

    public function test_an_event_with_a_different_amount_is_rejected_without_touching_the_order(): void
    {
        $order = $this->createOrder();

        $this->postJson('/api/payments/wompi/webhook', $this->payload($order, 'APPROVED', amountInCents: 1))
            ->assertStatus(422);

        $this->assertSame('pending', $order->fresh()->payment_status);
    }

    public function test_an_event_with_a_different_currency_is_rejected(): void
    {
        $order = $this->createOrder();

        $this->postJson('/api/payments/wompi/webhook', $this->payload($order, 'APPROVED', currency: 'USD'))
            ->assertStatus(422);

        $this->assertSame('pending', $order->fresh()->payment_status);
    }

    public function test_an_event_with_an_invalid_checksum_is_rejected(): void
    {
        $order = $this->createOrder();
        $payload = $this->payload($order, 'APPROVED');
        $payload['signature']['checksum'] = str_repeat('0', 64);

        $this->postJson('/api/payments/wompi/webhook', $payload)->assertUnauthorized();

        $this->assertSame('pending', $order->fresh()->payment_status);
    }

    public function test_repeating_the_same_event_is_idempotent(): void
    {
        $order = $this->createOrder();
        $payload = $this->payload($order, 'APPROVED');

        $this->postJson('/api/payments/wompi/webhook', $payload)->assertOk();
        $this->postJson('/api/payments/wompi/webhook', $payload)
            ->assertOk()
            ->assertJsonPath('duplicate', true);

        $this->assertSame('paid', $order->fresh()->payment_status);
        $this->assertNotNull($order->fresh()->payment_confirmation_sent_at);
        Mail::assertSent(CorporateNotificationMail::class, 1);
    }

    public function test_a_conflicting_event_does_not_revert_an_approved_payment(): void
    {
        $order = $this->createOrder();

        $this->postJson('/api/payments/wompi/webhook', $this->payload($order, 'APPROVED'))->assertOk();
        $this->postJson('/api/payments/wompi/webhook', $this->payload($order, 'DECLINED', transactionId: 'tx-orvex-2'))
            ->assertOk()
            ->assertJsonPath('duplicate', true);

        $order->refresh();
        $this->assertSame('paid', $order->payment_status);
        $this->assertSame('tx-orvex-1', $order->wompi_transaction_id);
    }

    public function test_a_new_approved_transaction_can_replace_a_declined_status(): void
    {
        $order = $this->createOrder();

        $this->postJson('/api/payments/wompi/webhook', $this->payload($order, 'DECLINED'))->assertOk();
        $this->postJson('/api/payments/wompi/webhook', $this->payload($order, 'APPROVED', transactionId: 'tx-orvex-3'))
            ->assertOk();

        $order->refresh();
        $this->assertSame('paid', $order->payment_status);
        $this->assertSame('tx-orvex-3', $order->wompi_transaction_id);
    }

    private function createOrder(): Order
    {
        $customer = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
            'country' => 'Colombia',
        ]);

        return Order::create([
            'number' => 'ORV-TEST-000001',
            'user_id' => $customer->id,
            'status' => 'pending',
            'country' => 'Colombia',
            'currency' => 'COP',
            'total' => 250000,
            'payment_status' => 'pending',
            'wompi_reference' => 'ORVEX-TEST-1',
        ]);
    }

    /**
     * Construye un evento firmado exactamente como lo envía Wompi.
     *
     * @return array<string, mixed>
     */
    private function payload(
        Order $order,
        string $status,
        ?int $amountInCents = null,
        string $currency = 'COP',
        string $transactionId = 'tx-orvex-1',
    ): array {
        $data = [
            'transaction' => [
                'id' => $transactionId,
                'reference' => $order->wompi_reference,
                'status' => $status,
                'amount_in_cents' => $amountInCents ?? $order->total * 100,
                'currency' => $currency,
            ],
        ];

        $properties = [
            'data.transaction.id',
            'data.transaction.reference',
            'data.transaction.status',
            'data.transaction.amount_in_cents',
            'data.transaction.currency',
        ];
        $payload = [
            'timestamp' => 1737748800000,
            'data' => $data,
            'signature' => ['properties' => $properties, 'checksum' => ''],
        ];

        $cadena = '';
        foreach ($properties as $property) {
            $cadena .= (string) data_get($payload, $property, '');
        }
        $cadena .= (string) $payload['timestamp'];
        $cadena .= self::SECRET;
        $payload['signature']['checksum'] = hash('sha256', $cadena);

        return $payload;
    }
}
