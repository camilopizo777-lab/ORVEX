<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Receipt;
use App\Models\StorePaymentMethod;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReceiptTest extends TestCase
{
    use RefreshDatabase;

    public function test_confirmed_order_creates_a_persistent_non_fiscal_receipt_with_scoped_access(): void
    {
        [$order, $customer, $admin] = $this->createConfirmedOrder();
        $receipt = Receipt::query()->where('order_id', $order->id)->firstOrFail();

        $this->assertSame(1, Receipt::query()->where('order_id', $order->id)->count());
        $this->assertSame($order->number, $receipt->snapshot['order_number']);
        $this->assertStringContainsString('no fiscal', $receipt->snapshot['legal_notice']);

        $customerToken = $customer->createToken('receipt-test')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($customerToken)
            ->getJson("/api/orders/{$order->id}/receipt")
            ->assertOk()
            ->assertJsonPath('receipt.number', $receipt->number)
            ->assertJsonPath('receipt.snapshot.buyer.email', $customer->email)
            ->assertJsonPath('receipt.snapshot.total', 250000)
            ->assertJsonPath('receipt.snapshot.payment_method', 'Transferencia bancaria')
            ->assertJsonPath('receipt.snapshot.tax_total', null)
            ->assertJsonPath('receipt.snapshot.legal_notice', 'Comprobante comercial no fiscal. No es una factura electrónica ni sustituye un documento tributario autorizado.');

        $this->withToken($customerToken)
            ->getJson('/api/orders/mine')
            ->assertOk()
            ->assertJsonPath('orders.0.receipt.number', $receipt->number);

        $otherCustomer = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
        ]);
        $this->app['auth']->forgetGuards();
        $otherToken = $otherCustomer->createToken('other-customer')->plainTextToken;
        $this->flushHeaders()->withToken($otherToken)
            ->getJson("/api/orders/{$order->id}/receipt")
            ->assertNotFound();

        $this->app['auth']->forgetGuards();
        $adminToken = $admin->createToken('receipt-admin')->plainTextToken;
        $this->flushHeaders()->withToken($adminToken)
            ->getJson("/api/admin/orders/{$order->id}/receipt")
            ->assertOk()
            ->assertJsonPath('receipt.number', $receipt->number);

        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($adminToken)
            ->patchJson("/api/admin/orders/{$order->id}/confirm")
            ->assertStatus(409);
        $this->assertSame(1, Receipt::query()->where('order_id', $order->id)->count());
    }

    public function test_pending_orders_do_not_have_receipts_and_unrelated_roles_cannot_access_them(): void
    {
        [$order, $customer] = $this->createPendingOrder();
        $customerToken = $customer->createToken('receipt-test')->plainTextToken;

        $this->withToken($customerToken)
            ->getJson("/api/orders/{$order->id}/receipt")
            ->assertNotFound();

        $commissioner = User::factory()->create(['role' => 'commissioner']);
        $commissionerToken = $commissioner->createToken('commissioner')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($commissionerToken)
            ->getJson("/api/orders/{$order->id}/receipt")
            ->assertForbidden();

        $this->assertDatabaseMissing('receipts', ['order_id' => $order->id]);
    }

    public function test_rejected_orders_do_not_create_receipts(): void
    {
        [$order] = $this->createPendingOrder();
        $admin = User::factory()->create(['role' => 'admin']);
        $adminToken = $admin->createToken('reject-order')->plainTextToken;

        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($adminToken)
            ->patchJson("/api/admin/orders/{$order->id}/reject")
            ->assertOk();

        $this->assertDatabaseMissing('receipts', ['order_id' => $order->id]);
    }

    private function createPendingOrder(): array
    {
        $category = ProductCategory::create([
            'name' => 'Herramientas',
            'slug' => 'herramientas-recibo',
            'icon' => '🛠️',
            'position' => 1,
        ]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Taladro de prueba',
            'reference' => 'DRILL-RECEIPT-001',
            'description' => 'Producto disponible.',
            'base_price_cop' => 250000,
            'country_prices' => ['Colombia' => 250000],
            'stock' => 5,
            'is_demo' => false,
            'is_published' => true,
        ]);
        $customer = User::factory()->create([
            'name' => 'Comprador B2B',
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
            'country' => 'Colombia',
        ]);
        $token = $customer->createToken('receipt-order')->plainTextToken;
        $paymentMethod = StorePaymentMethod::create([
            'store_id' => null,
            'country' => 'Colombia',
            'method' => 'bank_transfer',
            'label' => 'Transferencia bancaria',
            'instructions' => 'Instrucciones de prueba.',
            'enabled' => true,
        ]);
        $this->withToken($token)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'payment_method_id' => $paymentMethod->id,
                'items' => [['product_id' => $product->id, 'quantity' => 1]],
            ])
            ->assertCreated();

        return [Order::query()->firstOrFail(), $customer];
    }

    private function createConfirmedOrder(): array
    {
        [$order, $customer] = $this->createPendingOrder();
        $admin = User::factory()->create(['role' => 'admin']);
        $adminToken = $admin->createToken('confirm-order')->plainTextToken;

        $this->app['auth']->forgetGuards();
        $response = $this->flushHeaders()->withToken($adminToken)
            ->patchJson("/api/admin/orders/{$order->id}/confirm")
            ->assertOk()
            ->assertJsonPath('order.status', 'confirmed');
        $this->assertIsString($response->json('order.receipt.number'));

        return [$order->fresh(), $customer, $admin];
    }
}
