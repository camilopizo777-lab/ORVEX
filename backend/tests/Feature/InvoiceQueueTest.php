<?php

namespace Tests\Feature;

use App\Jobs\GenerateInvoiceAndMail;
use App\Mail\CorporateNotificationMail;
use App\Mail\OrderInvoiceMail;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Receipt;
use App\Models\StorePaymentMethod;
use App\Models\User;
use App\Support\InvoiceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class InvoiceQueueTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Config::set('filesystems.default', 'local');
        Config::set('services.resend.key', 're_test');
        Storage::fake('local');
        Mail::fake();
    }

    public function test_webhook_dispatches_invoice_job_instead_of_sending_inline(): void
    {
        Queue::fake();
        [$pedido] = $this->contexto();

        $respuesta = $this->postJson('/api/webhooks/wompi', $this->evento($pedido));
        $respuesta->assertOk();

        Queue::assertPushed(GenerateInvoiceAndMail::class, 1);
        $this->assertSame(0, Receipt::query()->count());
        Mail::assertSent(CorporateNotificationMail::class, 1);
        Mail::assertNotSent(OrderInvoiceMail::class);
    }

    public function test_job_generates_pdf_in_configured_disk_and_sends_mail(): void
    {
        [$pedido] = $this->contexto();
        $numero = 'ORV-FAC-20261124-000001';
        $datos = [
            'receipt_number' => $numero,
            'order_number' => $pedido->number,
            'total' => $pedido->total,
            'currency' => $pedido->currency,
            'buyer' => ['name' => 'Comprador', 'email' => 'comprador@ejemplo.com'],
            'items' => [],
        ];

        (new GenerateInvoiceAndMail($pedido->id, $numero, $datos, 'comprador@ejemplo.com'))->handle(app(InvoiceService::class));

        $recibo = Receipt::query()->firstOrFail();
        Storage::disk('local')->assertExists($recibo->invoice_path);
        $this->assertStringStartsWith('%PDF-', Storage::disk('local')->get($recibo->invoice_path));
        Mail::assertSent(OrderInvoiceMail::class, 1);
    }

    public function test_job_is_idempotent_on_retry(): void
    {
        [$pedido] = $this->contexto();
        $numero = 'ORV-FAC-20261124-000002';
        $datos = ['receipt_number' => $numero, 'order_number' => $pedido->number, 'buyer' => ['name' => 'C', 'email' => 'c@e.com'], 'items' => []];
        $job = new GenerateInvoiceAndMail($pedido->id, $numero, $datos, 'c@e.com');

        $job->handle(app(InvoiceService::class));
        $job->handle(app(InvoiceService::class));

        $this->assertSame(1, Receipt::query()->count());
        Mail::assertSent(OrderInvoiceMail::class, 1);
    }

    public function test_job_configures_async_semantics(): void
    {
        $job = new GenerateInvoiceAndMail(1, 'ORV-FAC-X', [], 'c@e.com');
        $this->assertSame(3, $job->tries);
        $this->assertSame(120, $job->timeout);
        $this->assertTrue($job->afterCommit);
    }

    /** @return array{0: Order} */
    private function contexto(): array
    {
        config(['services.wompi.events_secret' => 'eventos-secret-orvex']);
        $cliente = User::factory()->create([
            'role' => 'customer',
            'approval_status' => 'approved',
            'country' => 'Colombia',
        ]);
        $metodo = StorePaymentMethod::create([
            'store_id' => null,
            'country' => 'Colombia',
            'method' => 'wompi',
            'label' => 'Wompi',
            'instructions' => 'Pago seguro.',
            'enabled' => true,
        ]);
        $categoria = ProductCategory::create(['name' => 'Gorras', 'slug' => 'gorras-queue', 'icon' => 'G', 'position' => 1]);
        $producto = Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra Queue',
            'reference' => 'CAP-Q-001',
            'description' => 'Producto de prueba.',
            'base_price_cop' => 65000,
            'country_prices' => ['Colombia' => 65000],
            'stock' => 10,
            'is_demo' => false,
            'is_published' => true,
        ]);
        $pedido = Order::create([
            'number' => 'ORV-Q-1',
            'wompi_reference' => 'ORVEX-ORV-Q-1',
            'user_id' => $cliente->id,
            'status' => 'pending',
            'shipping_status' => 'pendiente_despacho',
            'country' => 'Colombia',
            'currency' => 'COP',
            'total' => 65000,
            'payment_status' => 'pendiente',
        ]);
        $pedido->items()->create([
            'product_id' => $producto->id,
            'product_name' => $producto->name,
            'product_reference' => $producto->reference,
            'quantity' => 1,
            'unit_price' => 65000,
            'subtotal' => 65000,
        ]);

        return [$pedido, $metodo];
    }

    /** @return array<string, mixed> */
    private function evento(Order $pedido): array
    {
        $payload = [
            'timestamp' => 1737748800000,
            'data' => ['transaction' => [
                'id' => 'TRX-QUEUE-1',
                'reference' => $pedido->wompi_reference,
                'status' => 'APPROVED',
                'amount_in_cents' => $pedido->total * 100,
                'currency' => 'COP',
            ]],
            'signature' => [
                'properties' => ['data.transaction.reference', 'data.transaction.status', 'data.transaction.amount_in_cents'],
                'checksum' => '',
            ],
        ];
        $cadena = '';
        foreach ($payload['signature']['properties'] as $propiedad) {
            $cadena .= (string) data_get($payload, $propiedad, '');
        }
        $cadena .= (string) $payload['timestamp'].'eventos-secret-orvex';
        $payload['signature']['checksum'] = hash('sha256', $cadena);

        return $payload;
    }
}
