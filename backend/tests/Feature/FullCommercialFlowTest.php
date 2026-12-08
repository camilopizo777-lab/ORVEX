<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StoreInventory;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class FullCommercialFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_b2b_customer_can_complete_wholesale_and_storefront_sale_after_admin_approval(): void
    {
        Mail::fake();
        $admin = User::factory()->create(['role' => 'admin']);
        $product = $this->createPublishedProduct();

        $registration = $this->postJson('/api/auth/register', [
            'name' => 'Distribuidora Andina',
            'email' => 'compras@distribuidora-andina.test',
            'password' => 'ClaveMayorista2026!',
            'password_confirmation' => 'ClaveMayorista2026!',
            'country' => 'Colombia',
            'phone' => '+573001112233',
            'account_type' => 'b2b',
            'store_name' => 'Distribuidora Andina',
            'business_stage' => 'active_store',
            'tax_id' => '900123456',
            'city' => 'Bogotá',
            'sales_channels' => ['Tienda física'],
            'monthly_volume' => '50-200',
        ])->assertCreated()
            ->assertJsonPath('requires_review', true);

        $customer = User::query()->where('email', 'compras@distribuidora-andina.test')->firstOrFail();
        $customerId = $customer->id;
        $this->assertNull($customer->email_verified_at);
        $this->assertDatabaseHas('users', [
            'id' => $customerId,
            'approval_status' => 'pending',
            'store_id' => $customer->store_id,
        ]);

        $this->postJson('/api/auth/login', [
            'email' => 'compras@distribuidora-andina.test',
            'password' => 'ClaveMayorista2026!',
        ])->assertOk()->assertJsonPath('user.approval_status', 'pending');

        $adminToken = $admin->createToken('admin-flow')->plainTextToken;
        $this->authenticateWith($adminToken);

        $this->getJson('/api/admin/requests')
            ->assertOk()
            ->assertJsonCount(1, 'requests')
            ->assertJsonPath('requests.0.email', 'compras@distribuidora-andina.test');

        $approval = $this->patchJson("/api/admin/requests/{$customerId}/approve")
            ->assertOk()
            ->assertJsonPath('user.approval_status', 'approved')
            ->assertJsonPath('store.status', 'active');
        $storeId = $approval->json('store.id');
        $storeSlug = $approval->json('store.slug');

        $this->assertDatabaseHas('users', [
            'id' => $customerId,
            'approval_status' => 'approved',
            'store_id' => $storeId,
        ]);
        $this->assertDatabaseHas('stores', [
            'id' => $storeId,
            'owner_user_id' => $customerId,
            'slug' => $storeSlug,
        ]);

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $login = $this->postJson('/api/auth/login', [
            'email' => 'compras@distribuidora-andina.test',
            'password' => 'ClaveMayorista2026!',
        ])
            ->assertOk()
            ->assertJsonPath('user.store.slug', $storeSlug);
        $customerToken = $login->json('token');

        $this->authenticateWith($adminToken);
        $paymentSetup = $this->putJson('/api/admin/payment-methods', [
            'payment_methods' => [[
                'country' => 'Colombia',
                'method' => 'bank_transfer',
                'label' => 'Transferencia ORVEX',
                'instructions' => 'Cuenta empresarial de ORVEX terminada en 8899.',
                'enabled' => true,
            ]],
        ])
            ->assertOk()
            ->assertJsonPath('payment_methods.0.label', 'Transferencia ORVEX');
        $platformPaymentMethodId = $paymentSetup->json('payment_methods.0.id');

        $this->authenticateWith($customerToken);
        $wholesaleOrder = $this->postJson('/api/orders', [
            'country' => 'Colombia',
            'city' => 'Medellín',
            'payment_method_id' => $platformPaymentMethodId,
            'items' => [
                ['product_id' => $product->id, 'quantity' => 3],
            ],
        ])
            ->assertCreated()
            ->assertJsonPath('order.status', 'pending')
            ->assertJsonPath('order.currency', 'COP')
            ->assertJsonPath('order.total', 300000)
            ->assertJsonPath('order.payment_method', 'Transferencia ORVEX')
            ->assertJsonPath('order.destination_city', 'Medellín')
            ->assertJsonPath('payment_instructions', 'Cuenta empresarial de ORVEX terminada en 8899.')
            ->assertJsonPath('order.customer.email', 'compras@distribuidora-andina.test');
        $this->assertNotNull($wholesaleOrder->json('order.estimated_arrival'));
        $wholesaleOrderId = $wholesaleOrder->json('order.id');

        $this->getJson("/api/orders/{$wholesaleOrderId}/tracking")
            ->assertOk()
            ->assertJsonPath('destination_city', 'Medellín')
            ->assertJsonPath('destination.lat', 6.2442)
            ->assertJsonPath('origin.etiqueta', 'Bodega ORVEX');

        $this->assertSame(10, $product->fresh()->stock);
        $this->assertDatabaseMissing('product_stock_movements', ['order_id' => $wholesaleOrderId]);

        $this->patchJson("/api/admin/orders/{$wholesaleOrderId}/confirm")->assertForbidden();

        $this->authenticateWith($adminToken);
        $confirmation = $this->patchJson("/api/admin/orders/{$wholesaleOrderId}/confirm")
            ->assertOk()
            ->assertJsonPath('order.status', 'confirmed')
            ->assertJsonPath('order.total', 300000)
            ->assertJsonPath('store.slug', $storeSlug);
        $receiptNumber = $confirmation->json('order.receipt.number');
        $this->assertMatchesRegularExpression('/^ORV-REC-\\d{8}-\\d{6}$/', $receiptNumber);

        $this->assertSame(7, $product->fresh()->stock);
        $this->assertSame(
            3,
            StoreInventory::query()
                ->where('store_id', $storeId)
                ->where('product_id', $product->id)
                ->value('stock'),
        );
        $this->assertDatabaseHas('product_stock_movements', [
            'order_id' => $wholesaleOrderId,
            'type' => 'sale',
            'quantity_change' => -3,
            'stock_before' => 10,
            'stock_after' => 7,
        ]);
        $this->assertDatabaseHas('store_inventory_movements', [
            'store_id' => $storeId,
            'order_id' => $wholesaleOrderId,
            'type' => 'purchase',
            'quantity_change' => 3,
            'stock_before' => 0,
            'stock_after' => 3,
        ]);
        $this->assertDatabaseHas('receipts', [
            'order_id' => $wholesaleOrderId,
            'number' => $receiptNumber,
        ]);

        $this->authenticateWith($customerToken);
        $this->getJson('/api/orders/mine')
            ->assertOk()
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath('orders.0.id', $wholesaleOrderId)
            ->assertJsonPath('orders.0.status', 'confirmed')
            ->assertJsonPath('orders.0.receipt.number', $receiptNumber);

        $this->getJson("/api/orders/{$wholesaleOrderId}/receipt")
            ->assertOk()
            ->assertJsonPath('receipt.number', $receiptNumber)
            ->assertJsonPath('receipt.snapshot.total', 300000)
            ->assertJsonPath('receipt.snapshot.buyer.email', 'compras@distribuidora-andina.test')
            ->assertJsonPath(
                'receipt.snapshot.legal_notice',
                'Comprobante comercial no fiscal. No es una factura electrónica ni sustituye un documento tributario autorizado.',
            );

        $this->putJson("/api/stores/mine/inventory/{$product->id}/prices", [
            'retail_prices' => ['Colombia' => 150000],
        ])
            ->assertOk()
            ->assertJsonPath('retail_prices.Colombia', 150000);

        $storePaymentSetup = $this->putJson('/api/stores/mine/payment-methods', [
            'payment_methods' => [[
                'country' => 'Colombia',
                'method' => 'bank_transfer',
                'label' => 'Transferencia Nequi',
                'instructions' => 'Envía el comprobante al WhatsApp de la tienda.',
                'enabled' => true,
            ]],
        ])
            ->assertOk()
            ->assertJsonPath('payment_methods.0.label', 'Transferencia Nequi');
        $storePaymentMethodId = $storePaymentSetup->json('payment_methods.0.id');

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $this->getJson("/api/stores/{$storeSlug}")
            ->assertOk()
            ->assertJsonPath('store.slug', $storeSlug)
            ->assertJsonPath('products.0.id', $product->id)
            ->assertJsonPath('products.0.base_price_cop', 150000)
            ->assertJsonPath('products.0.country_prices.Colombia', 150000)
            ->assertJsonPath('products.0.stock', 3)
            ->assertJsonPath('products.0.is_demo', false)
            ->assertJsonPath('payment_methods.0.id', $storePaymentMethodId)
            ->assertJsonPath('payment_methods.0.label', 'Transferencia Nequi');

        $storeOrder = $this->postJson("/api/stores/{$storeSlug}/orders", [
            'customer' => [
                'name' => 'Cliente Final',
                'email' => 'cliente.final@example.com',
                'phone' => '+573004445566',
            ],
            'country' => 'Colombia',
            'shipping_address' => [
                'line1' => 'Carrera 7 # 45-12',
                'city' => 'Bogotá',
                'region' => 'Cundinamarca',
                'postal_code' => '110231',
            ],
            'payment_method_id' => $storePaymentMethodId,
            'items' => [
                ['product_id' => $product->id, 'quantity' => 2],
            ],
        ])
            ->assertCreated()
            ->assertJsonPath('order.status', 'pending')
            ->assertJsonPath('order.payment_status', 'pending')
            ->assertJsonPath('order.total', 300000)
            ->assertJsonPath('order.payment_method', 'Transferencia Nequi')
            ->assertJsonPath('payment_instructions', 'Envía el comprobante al WhatsApp de la tienda.')
            ->assertJsonPath('order.customer.email', 'cliente.final@example.com');
        $storeOrderId = $storeOrder->json('order.id');

        $this->assertSame(
            1,
            StoreInventory::query()
                ->where('store_id', $storeId)
                ->where('product_id', $product->id)
                ->value('stock'),
        );
        $this->assertDatabaseHas('store_inventory_movements', [
            'store_order_id' => $storeOrderId,
            'type' => 'order_reserved',
            'quantity_change' => -2,
            'stock_before' => 3,
            'stock_after' => 1,
        ]);

        $this->authenticateWith($customerToken);
        $this->getJson('/api/stores/mine/orders')
            ->assertOk()
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath('orders.0.id', $storeOrderId)
            ->assertJsonPath('orders.0.customer.email', 'cliente.final@example.com')
            ->assertJsonPath('inventory.0.stock', 1)
            ->assertJsonPath('inventory.0.retail_prices.Colombia', 150000);

        $otherOwner = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
        ]);
        Store::create([
            'owner_user_id' => $otherOwner->id,
            'name' => 'Tienda Competidora',
            'slug' => 'tienda-competidora',
            'status' => 'active',
        ]);
        $otherToken = $otherOwner->createToken('other-owner')->plainTextToken;

        $this->authenticateWith($otherToken);
        $this->getJson('/api/stores/mine/orders')
            ->assertOk()
            ->assertJsonCount(0, 'orders');
        $this->patchJson("/api/stores/mine/orders/{$storeOrderId}", ['action' => 'confirm'])
            ->assertNotFound();

        $this->assertDatabaseHas('store_orders', [
            'id' => $storeOrderId,
            'status' => 'pending',
        ]);

        $this->authenticateWith($customerToken);
        $this->patchJson("/api/stores/mine/orders/{$storeOrderId}", ['action' => 'confirm'])
            ->assertOk()
            ->assertJsonPath('order.status', 'confirmed')
            ->assertJsonPath('order.payment_status', 'verified_manually');

        $this->assertDatabaseHas('store_orders', [
            'id' => $storeOrderId,
            'status' => 'confirmed',
            'payment_status' => 'verified_manually',
            'reviewed_by' => $customerId,
        ]);
        $this->assertSame(
            1,
            StoreInventory::query()
                ->where('store_id', $storeId)
                ->where('product_id', $product->id)
                ->value('stock'),
        );
    }

    private function createPublishedProduct(): Product
    {
        $category = ProductCategory::create([
            'name' => 'Gorras premium',
            'slug' => 'gorras-premium-flow',
            'icon' => 'G',
            'position' => 1,
        ]);

        return Product::create([
            'product_category_id' => $category->id,
            'name' => 'Gorra mayorista de prueba',
            'reference' => 'FLOW-CAP-001',
            'description' => 'Producto para validar el flujo comercial completo.',
            'base_price_cop' => 100000,
            'country_prices' => ['Colombia' => 100000, 'Venezuela' => 700],
            'stock' => 10,
            'is_demo' => false,
            'is_published' => true,
        ]);
    }

    public function test_custom_cap_design_can_be_quoted_and_priced_by_admin(): void
    {
        $customer = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
        ]);
        $admin = User::factory()->create(['role' => 'admin']);

        $this->authenticateWith($customer->createToken('custom-design')->plainTextToken);

        $response = $this->postJson('/api/quotes', [
            'country' => 'Colombia',
            'custom_design' => [
                'code' => 'ORV-ABC12',
                'tipo' => 'Trucker',
                'corona' => 'Rojo',
                'visera' => 'Negro',
                'detalle' => 'Dorado',
                'cantidad' => 24,
            ],
        ])->assertCreated()
            ->assertJsonPath('quote.status', 'pending')
            ->assertJsonPath('quote.custom_design.code', 'ORV-ABC12')
            ->assertJsonCount(0, 'quote.items');

        $quoteId = $response->json('quote.id');
        $this->assertDatabaseHas('quote_requests', [
            'id' => $quoteId,
            'user_id' => $customer->id,
            'total' => null,
        ]);

        $this->authenticateWith($admin->createToken('admin-quote')->plainTextToken);
        $this->patchJson("/api/admin/quotes/{$quoteId}", [
            'status' => 'quoted',
            'total' => 1800000,
        ])->assertOk()
            ->assertJsonPath('quote.status', 'quoted')
            ->assertJsonPath('quote.total', 1800000);
    }

    private function authenticateWith(string $token): void
    {
        $this->app['auth']->forgetGuards();
        $this->app['auth']->guard('web')->forgetUser();
        $this->flushHeaders()->withToken($token);
    }
}
