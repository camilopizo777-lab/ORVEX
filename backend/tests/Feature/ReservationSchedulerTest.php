<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\StockReservation;
use App\Models\Store;
use App\Models\StoreInventory;
use App\Models\StoreOrder;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schedule;
use Tests\TestCase;

class ReservationSchedulerTest extends TestCase
{
    use RefreshDatabase;

    public function test_command_is_scheduled_every_five_minutes(): void
    {
        $eventos = collect(Schedule::events())->filter(
            fn ($evento) => str_contains($evento->command, 'orders:release-expired-reservations')
        );

        $this->assertCount(1, $eventos);
        $this->assertSame('*/5 * * * *', $eventos->first()->expression);
    }

    public function test_expired_reservation_releases_stock_and_cancels_unpaid_order(): void
    {
        [$producto] = $this->contexto();
        $cliente = User::factory()->create(['role' => 'customer', 'approval_status' => 'approved']);
        $pedido = Order::create([
            'number' => 'ORV-VENCIDO-1',
            'user_id' => $cliente->id,
            'status' => 'pending',
            'shipping_status' => 'pendiente_despacho',
            'country' => 'Colombia',
            'currency' => 'COP',
            'total' => 65000,
            'payment_status' => 'pendiente',
        ]);
        StockReservation::create([
            'order_id' => $pedido->id,
            'product_id' => $producto->id,
            'quantity' => 3,
            'expires_at' => now()->subMinute(),
        ]);

        $this->artisan('orders:release-expired-reservations')->assertSuccessful();

        $this->assertSame(0, StockReservation::query()->count());
        $pedido->refresh();
        $this->assertSame('cancelled', $pedido->status);
        $this->assertSame('expired', $pedido->payment_status);
    }

    public function test_paid_or_dispatched_order_is_never_released(): void
    {
        [$producto] = $this->contexto();
        $cliente = User::factory()->create(['role' => 'customer', 'approval_status' => 'approved']);

        $pagado = Order::create([
            'number' => 'ORV-PAGADO-1', 'user_id' => $cliente->id, 'status' => 'pending',
            'shipping_status' => 'pendiente_despacho', 'country' => 'Colombia', 'currency' => 'COP',
            'total' => 65000, 'payment_status' => 'approved',
        ]);
        StockReservation::create([
            'order_id' => $pagado->id, 'product_id' => $producto->id, 'quantity' => 2,
            'expires_at' => now()->subMinute(),
        ]);

        $this->artisan('orders:release-expired-reservations')->assertSuccessful();

        $pagado->refresh();
        $this->assertSame('pending', $pagado->status);
        $this->assertSame('approved', $pagado->payment_status);
        $this->assertSame(0, StockReservation::query()->count());
    }

    public function test_expired_store_order_is_marked_expired_and_stock_returned(): void
    {
        [$producto, $tienda] = $this->contexto();
        $inventario = StoreInventory::query()->where('product_id', $producto->id)->firstOrFail();
        $inventario->update(['stock' => 5]);
        $pedido = StoreOrder::create([
            'store_id' => $tienda->id,
            'number' => 'ST-VENCIDO-1',
            'status' => 'pending',
            'payment_status' => 'pending',
            'payment_method' => 'bank_transfer',
            'payment_method_label' => 'Transferencia',
            'payment_instructions' => 'Transferir a la tienda.',
            'country' => 'Colombia',
            'currency' => 'COP',
            'subtotal' => 65000,
            'total' => 65000,
            'reserved_until' => now()->subMinute(),
            'customer_name' => 'Cliente',
            'customer_email' => 'cliente@ejemplo.com',
            'customer_phone' => '3001234567',
            'shipping_address' => ['line1' => 'Calle 1'],
        ]);
        $pedido->items()->create([
            'product_id' => $producto->id,
            'product_name' => $producto->name,
            'product_reference' => $producto->reference,
            'quantity' => 2,
            'unit_price' => 65000,
            'subtotal' => 130000,
        ]);

        $this->artisan('orders:release-expired-reservations')->assertSuccessful();

        $pedido->refresh();
        $this->assertSame('expired', $pedido->status);
        $this->assertNull($pedido->reserved_until);
        $this->assertSame(7, $inventario->fresh()->stock);
    }

    /** @return array{0: Product, 1: Store} */
    private function contexto(): array
    {
        $dueno = User::factory()->create(['role' => 'b2b_customer', 'approval_status' => 'approved', 'credit_limit' => 1000000]);
        $tienda = Store::create([
            'owner_user_id' => $dueno->id,
            'name' => 'Tienda Prueba',
            'slug' => 'tienda-prueba-cron',
            'status' => 'active',
        ]);
        $categoria = ProductCategory::create(['name' => 'Gorras', 'slug' => 'gorras-cron', 'icon' => 'G', 'position' => 1]);
        $producto = Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra Cron',
            'reference' => 'CAP-CRON-001',
            'description' => 'Producto de prueba.',
            'base_price_cop' => 65000,
            'country_prices' => ['Colombia' => 65000],
            'stock' => 20,
            'is_demo' => false,
            'is_published' => true,
        ]);
        StoreInventory::create([
            'store_id' => $tienda->id,
            'product_id' => $producto->id,
            'stock' => 5,
            'retail_prices' => ['Colombia' => 65000],
        ]);

        return [$producto, $tienda];
    }
}
