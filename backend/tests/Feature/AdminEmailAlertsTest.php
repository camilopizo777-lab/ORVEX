<?php

namespace Tests\Feature;

use App\Mail\AdminActivityAlertMail;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\StorePaymentMethod;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** Alertas automáticas al correo administrador principal. */
class AdminEmailAlertsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        config(['mail.admin_address' => 'adminorvex41@gmail.com']);
    }

    public function test_b2b_order_sends_admin_alert(): void
    {
        [$cliente, $producto] = $this->escenario();

        $this->withToken($cliente->createToken('alerta')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia', 'credit_terms' => true,
                'items' => [['product_id' => $producto->id, 'quantity' => 4]],
            ])->assertCreated();

        Mail::assertSent(AdminActivityAlertMail::class, fn (AdminActivityAlertMail $mail): bool => $mail->tipo === 'pedido_b2b');
        Mail::assertSent(AdminActivityAlertMail::class, fn (AdminActivityAlertMail $mail): bool => $mail->hasTo('adminorvex41@gmail.com'));
    }

    public function test_b2c_purchase_sends_admin_alert(): void
    {
        $comprador = User::factory()->create(['role' => 'customer']);
        $producto = $this->producto();
        $metodo = StorePaymentMethod::create([
            'store_id' => null, 'country' => 'Colombia', 'method' => 'wompi',
            'label' => 'Wompi Sandbox', 'instructions' => 'Pago seguro', 'enabled' => true,
        ]);

        $this->withToken($comprador->createToken('b2c')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia', 'payment_method_id' => $metodo->id,
                'items' => [['product_id' => $producto->id, 'quantity' => 1]],
            ])->assertCreated();

        Mail::assertSent(AdminActivityAlertMail::class, fn (AdminActivityAlertMail $mail): bool => $mail->tipo === 'compra_b2c');
    }

    public function test_mobile_app_b2c_purchase_sends_specific_admin_alert(): void
    {
        $comprador = User::factory()->create(['role' => 'customer']);
        $producto = $this->producto();
        $metodo = StorePaymentMethod::create([
            'store_id' => null, 'country' => 'Colombia', 'method' => 'wompi',
            'label' => 'Tarjeta Wompi', 'instructions' => 'Pago seguro', 'enabled' => true,
        ]);

        $respuesta = $this->withToken($comprador->createToken('app')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia', 'payment_method_id' => $metodo->id,
                'channel' => 'mobile_app',
                'items' => [['product_id' => $producto->id, 'quantity' => 2]],
            ])->assertCreated();

        Mail::assertSent(AdminActivityAlertMail::class, fn (AdminActivityAlertMail $mail): bool => $mail->tipo === 'compra_b2c_movil'
            && $mail->hasTo('adminorvex41@gmail.com')
            && str_contains($mail->envelope()->subject, 'App Móvil'));
        $this->assertSame('mobile_app', $respuesta->json('order.channel'));
    }

    public function test_3d_quote_sends_admin_alert(): void
    {
        [$cliente] = $this->escenario();

        $this->withToken($cliente->createToken('cotiza')->plainTextToken)
            ->postJson('/api/quotes', [
                'country' => 'Colombia',
                'custom_design' => [
                    'code' => 'DISENO-1', 'tipo' => 'Trucker', 'corona' => '#111827',
                    'visera' => '#d4af37', 'detalle' => '#f4f1ea', 'cantidad' => 24,
                ],
            ])->assertCreated();

        Mail::assertSent(AdminActivityAlertMail::class, fn (AdminActivityAlertMail $mail): bool => $mail->tipo === 'cotizacion_3d');
    }

    public function test_mail_failure_does_not_break_checkout(): void
    {
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('SMTP caído'));

        [$cliente, $producto] = $this->escenario();
        $this->withToken($cliente->createToken('fallo')->plainTextToken)
            ->postJson('/api/orders', [
                'country' => 'Colombia', 'credit_terms' => true,
                'items' => [['product_id' => $producto->id, 'quantity' => 2]],
            ])->assertCreated();
    }

    /** @return array{0: User, 1: Product} */
    private function escenario(): array
    {
        $cliente = User::factory()->create([
            'role' => 'b2b_customer', 'approval_status' => 'approved',
            'credit_limit' => 1000000, 'password' => Hash::make('ClaveFuerte123!'),
        ]);

        return [$cliente, $this->producto()];
    }

    private function producto(): Product
    {
        $categoria = ProductCategory::create([
            'name' => 'Gorras '.fake()->unique()->numberBetween(1, 99999),
            'slug' => 'gorras-alerta-'.fake()->unique()->numberBetween(1, 99999),
            'icon' => 'G', 'position' => 1,
        ]);

        return Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra Alerta', 'reference' => fake()->unique()->bothify('CAP-#####'),
            'description' => 'Producto de prueba de alertas.',
            'base_price_cop' => 100000, 'country_prices' => ['Colombia' => 100000],
            'stock' => 100, 'is_demo' => false, 'is_published' => true,
        ]);
    }
}
