<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StorePaymentMethod;
use App\Models\User;
use Database\Seeders\DemoCatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class AuthenticationAndStoresTest extends TestCase
{
    use RefreshDatabase;

    public function test_b2b_registration_is_pending_until_an_admin_approves_it(): void
    {
        Mail::fake();
        $registration = $this->postJson('/api/auth/register', [
            'name' => 'Tienda Nueva',
            'email' => 'new@example.com',
            'password' => 'StrongPassword2026!',
            'password_confirmation' => 'StrongPassword2026!',
            'country' => 'Colombia',
            'phone' => '+573001112233',
            'account_type' => 'b2b',
            'store_name' => 'Tienda Nueva',
            'business_stage' => 'active_store',
            'tax_id' => '901234567',
            'city' => 'Bogotá',
            'sales_channels' => ['Tienda física'],
            'monthly_volume' => '12-50',
        ])->assertCreated()
            ->assertJsonPath('requires_review', true);

        $customer = User::where('email', 'new@example.com')->firstOrFail();
        $this->assertNull($customer->email_verified_at);
        $this->postJson('/api/auth/login', [
            'email' => $customer->email,
            'password' => 'StrongPassword2026!',
        ])->assertOk()->assertJsonPath('user.approval_status', 'pending');

        $admin = User::factory()->create(['role' => 'admin']);
        $token = $admin->createToken('test')->plainTextToken;

        $this->withToken($token)
            ->patchJson("/api/admin/requests/{$customer->id}/approve")
            ->assertOk()
            ->assertJsonPath('user.approval_status', 'approved')
            ->assertJsonPath('store.name', 'Tienda Nueva')
            ->assertJsonPath('store.status', 'active')
            ->assertJsonPath('store.url', '/tienda-nueva')
            ->assertJsonPath('user.store.slug', 'tienda-nueva');

        $this->assertDatabaseHas('stores', [
            'owner_user_id' => $customer->id,
            'name' => 'Tienda Nueva',
            'slug' => 'tienda-nueva',
            'status' => 'active',
        ]);
        $this->assertDatabaseHas('users', [
            'id' => $customer->id,
            'approval_status' => 'approved',
            'store_id' => Store::where('owner_user_id', $customer->id)->value('id'),
        ]);
        $this->getJson('/api/stores/tienda-nueva')
            ->assertOk()
            ->assertJsonPath('products', []);

        $customerToken = $customer->createToken('test')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($customerToken)
            ->getJson('/api/stores/mine/orders')
            ->assertOk()
            ->assertJsonPath('store.slug', 'tienda-nueva')
            ->assertJsonPath('inventory', [])
            ->assertJsonPath('orders', []);

        $this->postJson('/api/auth/login', [
            'email' => $customer->email,
            'password' => 'StrongPassword2026!',
        ])->assertOk()
            ->assertJsonPath('user.role', 'b2b_customer')
            ->assertJsonPath('user.store.slug', 'tienda-nueva');
    }

    public function test_non_admin_cannot_review_registration_requests(): void
    {
        $commissioner = User::factory()->create(['role' => 'commissioner']);
        $token = $commissioner->createToken('test')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/admin/requests')
            ->assertForbidden();
    }

    public function test_login_identifies_roles_from_the_account_without_a_role_parameter(): void
    {
        foreach (['admin', 'commissioner', 'b2b_customer'] as $role) {
            $user = User::factory()->create([
                'role' => $role,
                'approval_status' => 'approved',
            ]);

            $credentials = [
                'email' => $user->email,
                'password' => 'password',
            ];
            if ($role === 'commissioner') {
                $storeOwner = User::factory()->create([
                    'role' => 'b2b_customer',
                    'approval_status' => 'approved',
                ]);
                $store = Store::create([
                    'owner_user_id' => $storeOwner->id,
                    'name' => 'Tienda asignada',
                    'slug' => 'tienda-comisionista-'.$user->id,
                    'status' => 'active',
                ]);
                $user->commissionerAssignment()->create(['store_id' => $store->id]);
                $credentials['store_slug'] = $store->slug;
            }

            $this->postJson('/api/auth/login', $credentials)->assertOk()
                ->assertJsonPath('user.role', $role)
                ->assertJsonStructure(['token', 'user']);
        }
    }

    public function test_session_logout_invalidates_the_session(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $frontend = ['Origin' => config('app.url'), 'Referer' => config('app.url').'/'];

        $this->withHeaders($frontend)->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'password',
        ])->assertOk();

        $this->withHeaders($frontend)->getJson('/api/auth/me')->assertOk();

        // Regresión: con sesión, Sanctum usa TransientToken, que no tiene
        // delete(). El logout debe responder 200 y no lanzar un 500.
        $this->withHeaders($frontend)->postJson('/api/auth/logout')->assertOk()
            ->assertJsonPath('message', 'Sesión cerrada correctamente.');
    }

    public function test_demo_catalog_contains_fifty_non_sellable_products_in_five_categories(): void
    {
        $this->seed(DemoCatalogSeeder::class);

        $this->getJson('/api/products')
            ->assertOk()
            ->assertJsonCount(5, 'categories')
            ->assertJsonCount(50, 'products')
            ->assertJsonPath('products.0.is_demo', true)
            ->assertJsonPath('products.0.stock', 0)
            ->assertJsonPath('products.0.base_price_cop', null);

        $this->assertDatabaseCount('product_categories', 5);
        $this->assertDatabaseCount('products', 50);
    }

    public function test_only_an_admin_can_publish_a_product_to_the_catalog(): void
    {
        $this->seed(DemoCatalogSeeder::class);
        $category = ProductCategory::firstOrFail();
        $admin = User::factory()->create(['role' => 'admin']);
        $token = $admin->createToken('test')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/admin/products', [
                'name' => 'Producto validado',
                'reference' => 'VALIDATED-001',
                'product_category_id' => $category->id,
                'description' => 'Descripción comercial confirmada.',
                'base_price_cop' => 125000,
                'country_prices' => [
                    'Venezuela' => 35000,
                    'Ecuador' => 40,
                    'Panamá' => 42,
                ],
                'stock' => 0,
            ])
            ->assertCreated()
            ->assertJsonPath('product.is_demo', false)
            ->assertJsonPath('product.stock', 0)
            ->assertJsonPath('product.country_prices.Venezuela', 35000)
            ->assertJsonPath('product.country_prices.Ecuador', 40)
            ->assertJsonPath('product.country_prices.Panamá', 42);

        $commissioner = User::factory()->create(['role' => 'commissioner']);
        $commissionerToken = $commissioner->createToken('test')->plainTextToken;

        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($commissionerToken)
            ->postJson('/api/admin/products', [])
            ->assertForbidden();

        $this->assertDatabaseHas('products', [
            'reference' => 'VALIDATED-001',
            'is_demo' => false,
            'stock' => 0,
        ]);
        $this->assertDatabaseCount('product_price_history', 4);
        $this->assertDatabaseHas('product_price_history', [
            'product_id' => Product::where('reference', 'VALIDATED-001')->value('id'),
            'country' => 'Colombia',
            'currency' => 'COP',
            'old_price' => null,
            'new_price' => 125000,
        ]);
    }

    public function test_admin_can_restock_and_publish_a_demo_product_with_verified_prices(): void
    {
        $category = ProductCategory::create([
            'name' => 'Hogar',
            'slug' => 'hogar',
            'icon' => '🏠',
            'position' => 1,
        ]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Licuadora verificada',
            'reference' => 'BLENDER-VERIFIED-001',
            'description' => 'Producto pendiente de verificación comercial.',
            'stock' => 0,
            'is_demo' => true,
            'is_published' => true,
        ]);
        $admin = User::factory()->create(['role' => 'admin']);
        $adminToken = $admin->createToken('test')->plainTextToken;

        $this->withToken($adminToken)
            ->postJson("/api/admin/products/{$product->id}/restock", [
                'quantity' => 10,
                'reason' => 'Conteo físico verificado',
            ])
            ->assertOk()
            ->assertJsonPath('product.stock', 10);

        $this->assertDatabaseHas('product_stock_movements', [
            'product_id' => $product->id,
            'user_id' => $admin->id,
            'type' => 'restock',
            'quantity_change' => 10,
            'stock_before' => 0,
            'stock_after' => 10,
        ]);

        $unverifiedPrices = [
            'base_price_cop' => 125000,
            'country_prices' => ['Venezuela' => 35000, 'Ecuador' => 40, 'Panamá' => 42],
            'confirm_as_real' => false,
        ];
        $this->withToken($adminToken)
            ->putJson("/api/admin/products/{$product->id}/prices", $unverifiedPrices)
            ->assertUnprocessable();
        $this->assertDatabaseHas('products', ['id' => $product->id, 'is_demo' => true]);

        $this->withToken($adminToken)
            ->putJson("/api/admin/products/{$product->id}/prices", [
                ...$unverifiedPrices,
                'confirm_as_real' => true,
            ])
            ->assertOk()
            ->assertJsonPath('product.is_demo', false)
            ->assertJsonPath('product.is_published', true)
            ->assertJsonPath('product.country_prices.Venezuela', 35000);

        $historyResponse = $this->withToken($adminToken)
            ->getJson("/api/admin/products/{$product->id}/history");
        $historyResponse->assertOk()
            ->assertJsonCount(1, 'stock_movements')
            ->assertJsonCount(4, 'price_history')
            ->assertJsonPath('stock_movements.0.stock_after', 10)
            ->assertJsonPath('price_history.0.user', $admin->name);

        $this->assertDatabaseHas('products', [
            'id' => $product->id,
            'stock' => 10,
            'base_price_cop' => 125000,
            'is_demo' => false,
            'is_published' => true,
        ]);

        $customer = User::factory()->create(['role' => 'b2b_customer', 'approval_status' => 'approved']);
        $customerToken = $customer->createToken('test')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($customerToken)
            ->postJson("/api/admin/products/{$product->id}/restock", [
                'quantity' => 5,
                'reason' => 'No autorizado',
            ])
            ->assertForbidden();
    }

    public function test_logout_revokes_the_current_token(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('test')->plainTextToken;

        $this->withToken($token)->postJson('/api/auth/logout')->assertOk();
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/auth/me')->assertUnauthorized();
    }

    public function test_b2b_order_waits_for_admin_confirmation_before_deducting_inventory(): void
    {
        $category = ProductCategory::create([
            'name' => 'Herramientas',
            'slug' => 'herramientas',
            'icon' => '🛠️',
            'position' => 1,
        ]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Taladro confirmado',
            'reference' => 'DRILL-001',
            'description' => 'Producto disponible.',
            'base_price_cop' => 100000,
            'country_prices' => ['Colombia' => 100000, 'Ecuador' => 25],
            'stock' => 8,
            'is_demo' => false,
            'is_published' => true,
        ]);
        $customer = User::factory()->create([
            'name' => 'Tienda Nueva',
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
            'country' => 'Colombia',
        ]);
        $customerToken = $customer->createToken('test')->plainTextToken;
        $admin = User::factory()->create(['role' => 'admin']);
        $adminToken = $admin->createToken('test')->plainTextToken;
        $paymentMethod = $this->createOrvexPaymentMethod('Colombia');

        $orderResponse = $this->withToken($customerToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'payment_method_id' => $paymentMethod->id,
                'items' => [['product_id' => $product->id, 'quantity' => 3]],
            ]);

        $orderResponse->assertCreated()
            ->assertJsonPath('order.status', 'pending')
            ->assertJsonPath('order.total', 300000)
            ->assertJsonPath('order.currency', 'COP');
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 8]);

        $orderId = Order::query()->firstOrFail()->id;
        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($adminToken)
            ->patchJson("/api/admin/orders/{$orderId}/confirm")
            ->assertOk()
            ->assertJsonPath('order.status', 'confirmed')
            ->assertJsonPath('store.slug', 'tienda-nueva-'.$customer->id);

        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 5]);
        $this->assertDatabaseHas('store_inventory', [
            'store_id' => Store::where('owner_user_id', $customer->id)->value('id'),
            'product_id' => $product->id,
            'stock' => 3,
        ]);
        $this->assertDatabaseHas('store_inventory_movements', [
            'product_id' => $product->id,
            'order_id' => $orderId,
            'type' => 'purchase',
            'quantity_change' => 3,
            'stock_before' => 0,
            'stock_after' => 3,
        ]);
        $this->getJson('/api/stores/tienda-nueva-'.$customer->id)
            ->assertOk()
            ->assertJsonPath('products.0.stock', 3);
        $this->assertDatabaseHas('product_stock_movements', [
            'product_id' => $product->id,
            'order_id' => $orderId,
            'type' => 'sale',
            'quantity_change' => -3,
            'stock_before' => 8,
            'stock_after' => 5,
        ]);
        $this->assertDatabaseHas('orders', [
            'id' => $orderId,
            'status' => 'confirmed',
            'reviewed_by' => $admin->id,
        ]);
        $this->withToken($adminToken)
            ->patchJson("/api/admin/orders/{$orderId}/confirm")
            ->assertStatus(409);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 5]);
    }

    public function test_order_confirmation_cannot_overdraw_stock_or_confirm_the_same_order_twice(): void
    {
        $category = ProductCategory::create([
            'name' => 'Accesorios demo test',
            'slug' => 'accesorios-demo-test',
            'icon' => '⌚',
            'position' => 1,
        ]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Reloj con stock limitado',
            'reference' => 'WATCH-001',
            'description' => 'Producto disponible.',
            'base_price_cop' => 50000,
            'country_prices' => ['Colombia' => 50000],
            'stock' => 2,
            'is_demo' => false,
            'is_published' => true,
        ]);
        $customer = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
        ]);
        $customerToken = $customer->createToken('test')->plainTextToken;
        $admin = User::factory()->create(['role' => 'admin']);
        $adminToken = $admin->createToken('test')->plainTextToken;
        $paymentMethod = $this->createOrvexPaymentMethod('Colombia');

        $firstOrderResponse = $this->withToken($customerToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'payment_method_id' => $paymentMethod->id,
                'items' => [['product_id' => $product->id, 'quantity' => 2]],
            ]);
        $firstOrderResponse->assertCreated();
        $secondOrderResponse = $this->withToken($customerToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'payment_method_id' => $paymentMethod->id,
                'items' => [['product_id' => $product->id, 'quantity' => 2]],
            ]);
        $secondOrderResponse->assertStatus(422);
        $this->assertDatabaseCount('orders', 1);
        $orderId = Order::query()->value('id');

        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($adminToken)
            ->patchJson("/api/admin/orders/{$orderId}/confirm")
            ->assertOk();
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 0]);

        $this->withToken($adminToken)
            ->patchJson("/api/admin/orders/{$orderId}/confirm")
            ->assertStatus(409);
        $this->assertDatabaseHas('orders', ['id' => $orderId, 'status' => 'confirmed']);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 0]);
    }

    public function test_confirmed_purchases_are_isolated_between_customer_stores(): void
    {
        $category = ProductCategory::create([
            'name' => 'Accesorios tienda',
            'slug' => 'accesorios-tienda',
            'icon' => '⌚',
            'position' => 1,
        ]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Mochila urbana',
            'reference' => 'BAG-STORE-001',
            'description' => 'Producto para validar aislamiento.',
            'base_price_cop' => 50000,
            'country_prices' => ['Colombia' => 50000],
            'stock' => 8,
            'is_demo' => false,
            'is_published' => true,
        ]);
        $admin = User::factory()->create(['role' => 'admin']);
        $adminToken = $admin->createToken('test')->plainTextToken;
        $paymentMethod = $this->createOrvexPaymentMethod('Colombia');
        $customers = collect([
            ['name' => 'Tienda Uno', 'quantity' => 2],
            ['name' => 'Tienda Dos', 'quantity' => 3],
        ])->map(function (array $data) use ($product, $adminToken, $paymentMethod): array {
            $customer = User::factory()->create([
                'name' => $data['name'],
                'role' => 'b2b_customer',
                'approval_status' => 'approved',
                'country' => 'Colombia',
            ]);
            $customerToken = $customer->createToken('test')->plainTextToken;
            $this->app['auth']->forgetGuards();
            $this->flushHeaders();
            $orderResponse = $this->withToken($customerToken)
                ->postJson('/api/orders', [
                    'country' => 'Colombia',
                    'payment_method_id' => $paymentMethod->id,
                    'items' => [['product_id' => $product->id, 'quantity' => $data['quantity']]],
                ]);
            $orderResponse->assertCreated();
            $orderId = Order::query()->where('user_id', $customer->id)->value('id');

            $this->app['auth']->forgetGuards();
            $this->flushHeaders()->withToken($adminToken)
                ->patchJson("/api/admin/orders/{$orderId}/confirm")
                ->assertOk();

            return ['customer' => $customer, 'quantity' => $data['quantity']];
        });

        foreach ($customers as $data) {
            $store = Store::query()->where('owner_user_id', $data['customer']->id)->firstOrFail();
            $this->getJson("/api/stores/{$store->slug}")
                ->assertOk()
                ->assertJsonPath('products.0.id', $product->id)
                ->assertJsonPath('products.0.stock', $data['quantity']);
        }

        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3]);
        $this->assertDatabaseCount('store_inventory', 2);
        $this->assertDatabaseCount('store_inventory_movements', 2);
    }

    public function test_admin_can_reject_an_order_without_changing_inventory(): void
    {
        $category = ProductCategory::create([
            'name' => 'Herramientas',
            'slug' => 'herramientas',
            'icon' => '🛠️',
            'position' => 1,
        ]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Taladro rechazado',
            'reference' => 'DRILL-REJECT-001',
            'description' => 'Producto disponible.',
            'base_price_cop' => 100000,
            'country_prices' => ['Colombia' => 100000],
            'stock' => 8,
            'is_demo' => false,
            'is_published' => true,
        ]);
        $customer = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
            'country' => 'Colombia',
        ]);
        $customerToken = $customer->createToken('test')->plainTextToken;
        $admin = User::factory()->create(['role' => 'admin']);
        $adminToken = $admin->createToken('test')->plainTextToken;
        $paymentMethod = $this->createOrvexPaymentMethod('Colombia');
        $orderResponse = $this->withToken($customerToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'payment_method_id' => $paymentMethod->id,
                'items' => [['product_id' => $product->id, 'quantity' => 3]],
            ]);
        $orderResponse->assertCreated();
        $orderId = Order::query()->firstOrFail()->id;

        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->withToken($adminToken)
            ->patchJson("/api/admin/orders/{$orderId}/reject")
            ->assertOk();
        $this->assertDatabaseHas('orders', ['id' => $orderId, 'status' => 'rejected']);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 8]);

        $this->withToken($adminToken)
            ->patchJson("/api/admin/orders/{$orderId}/confirm")
            ->assertStatus(409);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 8]);
    }

    public function test_admin_dashboard_does_not_count_demo_products_as_real_inventory(): void
    {
        $this->seed(DemoCatalogSeeder::class);
        $admin = User::factory()->create(['role' => 'admin']);
        $token = $admin->createToken('test')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('stats.products', 0)
            ->assertJsonPath('stats.units_in_stock', 0)
            ->assertJsonPath('stats.low_stock', 0)
            ->assertJsonCount(50, 'inventory')
            ->assertJsonCount(0, 'monthly_sales');
    }

    public function test_dashboard_keeps_confirmed_sales_separate_by_currency(): void
    {
        $category = ProductCategory::create([
            'name' => 'Herramientas',
            'slug' => 'herramientas',
            'icon' => '🛠️',
            'position' => 1,
        ]);
        $product = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Taladro multi mercado',
            'reference' => 'DRILL-MARKETS-001',
            'description' => 'Producto disponible.',
            'base_price_cop' => 100000,
            'country_prices' => ['Colombia' => 100000, 'Ecuador' => 25],
            'stock' => 10,
            'is_demo' => false,
            'is_published' => true,
        ]);
        $customer = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
            'country' => 'Colombia',
        ]);
        $customerToken = $customer->createToken('test')->plainTextToken;
        $admin = User::factory()->create(['role' => 'admin']);
        $adminToken = $admin->createToken('test')->plainTextToken;
        $colombiaPaymentMethod = $this->createOrvexPaymentMethod('Colombia');
        $ecuadorPaymentMethod = $this->createOrvexPaymentMethod('Ecuador');

        $this->withToken($customerToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'payment_method_id' => $colombiaPaymentMethod->id,
                'items' => [['product_id' => $product->id, 'quantity' => 1]],
            ])
            ->assertCreated()
            ->assertJsonPath('order.currency', 'COP')
            ->assertJsonPath('order.total', 100000);
        $this->withToken($customerToken)
            ->postJson('/api/orders', [
                'country' => 'Ecuador',
                'payment_method_id' => $ecuadorPaymentMethod->id,
                'items' => [['product_id' => $product->id, 'quantity' => 1]],
            ])
            ->assertCreated()
            ->assertJsonPath('order.currency', 'USD')
            ->assertJsonPath('order.total', 25);

        Order::query()->create([
            'number' => 'ORV-TEST-MEXICO',
            'user_id' => $customer->id,
            'status' => 'confirmed',
            'country' => 'México',
            'currency' => 'MXN',
            'total' => 99000,
            'revision_status' => 'approved',
            'confirmed_at' => now(),
        ]);

        $orderIds = Order::query()->where('country', '!=', 'México')->orderBy('id')->pluck('id');
        foreach ($orderIds as $orderId) {
            $this->app['auth']->forgetGuards();
            $this->flushHeaders()
                ->withToken($adminToken)
                ->patchJson("/api/admin/orders/{$orderId}/confirm")
                ->assertOk();
        }

        $this->app['auth']->forgetGuards();
        $response = $this->flushHeaders()
            ->withToken($adminToken)
            ->getJson('/api/admin/dashboard')
            ->assertOk();
        $markets = collect($response->json('monthly_sales'))->keyBy('currency');

        $this->assertCount(2, $markets);
        $this->assertSame(100000, $markets->get('COP')['total_revenue']);
        $this->assertSame(25, $markets->get('USD')['total_revenue']);
        $response->assertJsonPath('stats.confirmed_orders', 2)
            ->assertJsonPath('stats.confirmed_revenue', 100000);
        $this->assertArrayNotHasKey('MXN', $markets->all());
    }

    public function test_only_approved_b2b_customers_can_submit_orders(): void
    {
        $customer = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'pending',
        ]);
        $token = $customer->createToken('test')->plainTextToken;

        $this->flushHeaders()
            ->withToken($token)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'items' => [['product_id' => 1, 'quantity' => 1]],
            ])
            ->assertForbidden();
    }

    public function test_b2b_order_defaults_to_wompi_in_colombia_when_no_manual_method_is_selected(): void
    {
        $category = \App\Models\ProductCategory::create(['name' => 'Gorras', 'slug' => 'gorras-test-wompi-default', 'icon' => 'Package', 'sort_order' => 1, 'is_active' => true]);
        $product = Product::create([
            'name' => 'Gorra Test Wompi',
            'reference' => 'GW-001',
            'product_category_id' => $category->id,
            'description' => 'Test',
            'base_price_cop' => 100000,
            'country_prices' => ['Colombia' => 100000],
            'stock' => 10,
            'is_published' => true,
            'is_demo' => false,
        ]);
        $customer = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
        ]);
        $token = $customer->createToken('test')->plainTextToken;

        $response = $this->withToken($token)
            ->postJson('/api/orders', [
                'country' => 'Colombia',
                'items' => [['product_id' => $product->id, 'quantity' => 1]],
            ]);

        $response->assertCreated();
        $this->assertNotNull($response->json('wompi_checkout.reference'));
        $this->assertSame('pending_payment', $response->json('order.status'));
        $this->assertSame('pending', $response->json('order.payment_status'));
        $this->assertDatabaseCount('orders', 1);
    }

    public function test_unauthenticated_api_requests_return_json_without_accept_header(): void
    {
        $this->get('/api/auth/me')
            ->assertUnauthorized()
            ->assertJson(['message' => 'Tu sesión ha expirado. Inicia sesión nuevamente.']);
    }

    private function createOrvexPaymentMethod(string $country): StorePaymentMethod
    {
        return StorePaymentMethod::create([
            'store_id' => null,
            'country' => $country,
            'method' => 'bank_transfer',
            'label' => 'Transferencia bancaria',
            'instructions' => 'Instrucciones de prueba.',
            'enabled' => true,
        ]);
    }
}
