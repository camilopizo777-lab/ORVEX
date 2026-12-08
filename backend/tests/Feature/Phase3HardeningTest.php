<?php

namespace Tests\Feature;

use App\Jobs\GenerateInvoiceAndMail;
use App\Mail\OrderInvoiceMail;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Receipt;
use App\Models\Store;
use App\Models\StoreOrder;
use App\Models\User;
use App\Support\InvoiceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Phase3HardeningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Config::set('filesystems.default', 'local');
        Config::set('services.resend.key', 're_test');
        Config::set('services.wompi.events_secret', 'eventos-secret-orvex');
        Config::set('services.n99_envios.hmac_secret', 'n99-secret-test');
        Storage::fake('local');
        Mail::fake();
    }

    public function test_store_order_invoice_job_is_idempotent_when_invoice_path_already_exists(): void
    {
        $store = Store::create([
            'owner_user_id' => User::factory()->create(['role' => 'b2b_customer', 'approval_status' => 'approved'])->id,
            'name' => 'Tienda Hardening',
            'slug' => 'tienda-hardening',
            'status' => 'active',
        ]);

        $order = StoreOrder::create([
            'store_id' => $store->id,
            'number' => 'ST-1-TEST',
            'tracking_token' => str_repeat('a', 48),
            'status' => 'confirmed',
            'payment_status' => 'verified_manually',
            'country' => 'Colombia',
            'currency' => 'COP',
            'payment_method' => 'bank_transfer',
            'payment_method_label' => 'Transferencia',
            'payment_instructions' => 'Pagar por transferencia.',
            'customer_name' => 'Cliente',
            'customer_email' => 'cliente@ejemplo.com',
            'customer_phone' => '3000000000',
            'shipping_address' => ['line1' => 'Calle 1', 'city' => 'Bogotá'],
            'subtotal' => 100000,
            'total' => 100000,
            'invoice_path' => 'invoices/ORV-FAC-EXISTING.pdf',
        ]);

        Storage::disk('local')->put('invoices/ORV-FAC-EXISTING.pdf', '%PDF-existing');

        $job = new GenerateInvoiceAndMail(
            0,
            'ORV-FAC-STORE-000001',
            ['receipt_number' => 'ORV-FAC-STORE-000001', 'order_number' => $order->number, 'buyer' => ['name' => 'Cliente', 'email' => 'cliente@ejemplo.com'], 'items' => []],
            'cliente@ejemplo.com',
            (string) $order->id,
        );

        $job->handle(app(InvoiceService::class));

        $order->refresh();
        $this->assertSame('invoices/ORV-FAC-EXISTING.pdf', $order->invoice_path);
        Storage::disk('local')->assertExists('invoices/ORV-FAC-EXISTING.pdf');
        $this->assertSame('%PDF-existing', Storage::disk('local')->get('invoices/ORV-FAC-EXISTING.pdf'));
        Mail::assertNotSent(OrderInvoiceMail::class);
    }

    public function test_matrix_invoice_job_remains_idempotent_for_receipt(): void
    {
        $category = ProductCategory::create(['name' => 'Gorras', 'slug' => 'gorras-hardening', 'icon' => 'G', 'position' => 1]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Gorra',
            'reference' => 'CAP-H-001',
            'description' => 'Prueba',
            'base_price_cop' => 50000,
            'country_prices' => ['Colombia' => 50000],
            'stock' => 10,
            'is_demo' => false,
            'is_published' => true,
        ]);
        $customer = User::factory()->create(['role' => 'customer', 'approval_status' => 'approved', 'country' => 'Colombia']);
        $order = Order::create([
            'number' => 'ORV-H-1',
            'wompi_reference' => 'ORVEX-H-1',
            'user_id' => $customer->id,
            'status' => 'confirmed',
            'shipping_status' => 'pendiente_despacho',
            'country' => 'Colombia',
            'currency' => 'COP',
            'total' => 50000,
            'payment_status' => 'paid',
        ]);
        $order->items()->create([
            'product_id' => $product->id,
            'product_name' => $product->name,
            'product_reference' => $product->reference,
            'quantity' => 1,
            'unit_price' => 50000,
            'subtotal' => 50000,
        ]);

        $job = new GenerateInvoiceAndMail(
            $order->id,
            'ORV-FAC-MATRIX-000001',
            ['receipt_number' => 'ORV-FAC-MATRIX-000001', 'order_number' => $order->number, 'buyer' => ['name' => $customer->name, 'email' => $customer->email], 'items' => []],
            $customer->email,
        );

        $job->handle(app(InvoiceService::class));
        $job->handle(app(InvoiceService::class));

        $this->assertSame(1, Receipt::query()->where('number', 'ORV-FAC-MATRIX-000001')->count());
        Mail::assertSent(OrderInvoiceMail::class, 1);
    }

    public function test_n99_webhook_rejects_invalid_signature(): void
    {
        $payload = [
            'tracking_number' => 'N99-TEST-001',
            'status' => 'in_transit',
        ];

        $this->postJson('/api/webhooks/99envios', $payload, [
            'X-Webhook-Timestamp' => (string) time(),
            'X-Webhook-Signature' => 'v1=invalid',
        ])->assertStatus(401);
    }

    public function test_n99_webhook_is_idempotent_for_replayed_status(): void
    {
        $owner = User::factory()->create(['role' => 'b2b_customer', 'approval_status' => 'approved']);
        $store = Store::create([
            'owner_user_id' => $owner->id,
            'name' => 'Tienda N99',
            'slug' => 'tienda-n99',
            'status' => 'active',
        ]);
        $order = StoreOrder::create([
            'store_id' => $store->id,
            'number' => 'ST-N99-1',
            'tracking_token' => str_repeat('b', 48),
            'status' => 'confirmed',
            'payment_status' => 'verified_manually',
            'country' => 'Colombia',
            'currency' => 'COP',
            'payment_method' => 'bank_transfer',
            'payment_method_label' => 'Transferencia',
            'payment_instructions' => 'Pagar por transferencia.',
            'customer_name' => 'Cliente',
            'customer_email' => 'n99@ejemplo.com',
            'customer_phone' => '3000000000',
            'shipping_address' => ['line1' => 'Calle 1', 'city' => 'Bogotá'],
            'subtotal' => 100000,
            'total' => 100000,
            'tracking_number' => 'N99-TRACK-001',
            'shipping_provider_status' => 'in_transit',
        ]);

        $payload = [
            'tracking_number' => 'N99-TRACK-001',
            'status' => 'in_transit',
        ];
        $raw = json_encode($payload, JSON_THROW_ON_ERROR);
        $ts = (string) time();
        $sig = 'v1='.hash_hmac('sha256', "99envios.webhook.v1.{$ts}.{$raw}", 'n99-secret-test');

        $this->call('POST', '/api/webhooks/99envios', [], [], [], [
            'HTTP_X_WEBHOOK_TIMESTAMP' => $ts,
            'HTTP_X_WEBHOOK_SIGNATURE' => $sig,
            'CONTENT_TYPE' => 'application/json',
        ], $raw)->assertOk()->assertJsonPath('duplicate', true);

        $order->refresh();
        $this->assertSame('in_transit', $order->shipping_provider_status);
    }

    public function test_matrix_and_storefront_order_endpoints_remain_separated(): void
    {
        $owner = User::factory()->create(['role' => 'b2b_customer', 'approval_status' => 'approved', 'country' => 'Colombia']);
        $store = Store::create([
            'owner_user_id' => $owner->id,
            'name' => 'Tienda Separación',
            'slug' => 'tienda-separacion',
            'status' => 'active',
        ]);
        $category = ProductCategory::create(['name' => 'Gorras', 'slug' => 'gorras-sep', 'icon' => 'G', 'position' => 1]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Gorra Sep',
            'reference' => 'CAP-SEP-001',
            'description' => 'Prueba',
            'base_price_cop' => 100000,
            'country_prices' => ['Colombia' => 100000],
            'stock' => 10,
            'is_demo' => false,
            'is_published' => true,
        ]);

        // Storefront endpoint exige payload de tienda (customer + shipping_address).
        $this->postJson("/api/stores/{$store->slug}/orders", [
            'country' => 'Colombia',
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ])->assertStatus(422);

        // Matriz B2B no acepta payload storefront y no crea store_order.
        $this->actingAs($owner, 'sanctum')->postJson('/api/orders', [
            'country' => 'Venezuela',
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
            'customer' => ['name' => 'X', 'email' => 'x@example.com', 'phone' => '3000000000'],
            'shipping_address' => ['line1' => 'Calle 1', 'city' => 'Bogotá'],
        ])->assertStatus(422);

        $this->assertDatabaseCount('store_orders', 0);
        $this->assertDatabaseCount('orders', 0);
    }
}
