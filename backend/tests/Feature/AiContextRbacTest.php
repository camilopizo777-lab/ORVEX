<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\QuoteRequest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Contexto vivo del chatbot: métricas globales solo para administradores. */
class AiContextRbacTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_receives_real_global_metrics(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $cliente = User::factory()->create(['role' => 'b2b_customer', 'name' => 'Cliente Prueba', 'country' => 'Colombia']);
        $comprador = User::factory()->create(['role' => 'customer', 'country' => 'Colombia']);

        QuoteRequest::create([
            'number' => 'COT-261126-ABC123', 'user_id' => $cliente->id, 'status' => 'pending',
            'country' => 'Colombia', 'currency' => 'COP', 'total' => 1500000,
        ]);
        Order::create([
            'number' => 'ORV-261126-B2B001', 'user_id' => $cliente->id, 'status' => 'pending',
            'revision_status' => 'pendiente_revision', 'shipping_status' => 'pendiente_despacho',
            'country' => 'Colombia', 'currency' => 'COP', 'total' => 900000,
        ]);
        Order::create([
            'number' => 'ORV-261126-B2C001', 'user_id' => $comprador->id, 'status' => 'confirmed',
            'revision_status' => 'no_aplica', 'shipping_status' => 'pendiente_despacho',
            'country' => 'Colombia', 'currency' => 'COP', 'total' => 250000,
        ]);
        $this->producto(5);

        $respuesta = $this->actingAs($admin, 'sanctum')->getJson('/api/ai/context')->assertOk();

        $respuesta->assertJsonPath('live_context.perfil.perfil', 'admin');
        $respuesta->assertJsonPath('live_context.cotizaciones_pendientes.total', 1);
        $respuesta->assertJsonPath('live_context.cotizaciones_pendientes.recientes.0.codigo', 'COT-261126-ABC123');
        $respuesta->assertJsonPath('live_context.cotizaciones_pendientes.recientes.0.cliente', 'Cliente Prueba');
        $respuesta->assertJsonPath('live_context.pedidos_b2b_revision.total', 1);
        $respuesta->assertJsonPath('live_context.pedidos_b2b_revision.codigos.0', 'ORV-261126-B2B001');
        $respuesta->assertJsonPath('live_context.pedidos_b2c_hoy.total', 1);
        $respuesta->assertJsonPath('live_context.pedidos_b2c_hoy.monto_acumulado', 250000);
        $respuesta->assertJsonPath('live_context.inventario_bajo.total', 1);
        $respuesta->assertJsonPath('live_context.catalogo_activo.total', 1);
    }

    public function test_session_fallback_via_web_guard_keeps_admin_metrics(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $cliente = User::factory()->create(['role' => 'b2b_customer', 'name' => 'Cliente Correo', 'email' => 'cliente-ia@example.com']);

        QuoteRequest::create([
            'number' => 'COT-261126-DEF456', 'user_id' => $cliente->id, 'status' => 'pending',
            'country' => 'Colombia', 'currency' => 'COP', 'total' => 775000,
        ]);

        // Sesión stateful real del SPA: el guard sanctum reconoce la cookie.
        $respuesta = $this->actingAs($admin, 'sanctum')->getJson('/api/ai/context')->assertOk();

        $respuesta->assertJsonPath('live_context.perfil.perfil', 'admin');
        $respuesta->assertJsonPath('live_context.cotizaciones_pendientes.total', 1);
        $respuesta->assertJsonPath('live_context.cotizaciones_pendientes.recientes.0.correo', 'cliente-ia@example.com');
    }

    public function test_b2c_only_sees_own_orders_and_catalog(): void
    {
        $comprador = User::factory()->create(['role' => 'customer', 'country' => 'Colombia']);
        $otro = User::factory()->create(['role' => 'customer', 'country' => 'Colombia']);

        $propia = Order::create([
            'number' => 'ORV-261126-MIO001', 'user_id' => $comprador->id, 'status' => 'confirmed',
            'revision_status' => 'no_aplica', 'shipping_status' => 'en_transito',
            'country' => 'Colombia', 'currency' => 'COP', 'total' => 120000,
        ]);
        Order::create([
            'number' => 'ORV-261126-AJENO01', 'user_id' => $otro->id, 'status' => 'confirmed',
            'revision_status' => 'no_aplica', 'shipping_status' => 'pendiente_despacho',
            'country' => 'Colombia', 'currency' => 'COP', 'total' => 999999,
        ]);
        $this->producto(50);

        $respuesta = $this->actingAs($comprador, 'sanctum')->getJson('/api/ai/context')->assertOk();

        $respuesta->assertJsonPath('live_context.perfil.perfil', 'b2c');
        $respuesta->assertJsonPath('live_context.mis_pedidos.total', 1);
        $respuesta->assertJsonPath('live_context.mis_pedidos.estados.0.codigo', $propia->number);
        $respuesta->assertJsonMissingPath('live_context.cotizaciones_pendientes');
        $respuesta->assertJsonMissingPath('live_context.pedidos_b2b_revision');
        $respuesta->assertJsonMissingPath('live_context.inventario_bajo');
        $respuesta->assertJsonMissing(['codigo' => 'ORV-261126-AJENO01']);
    }

    public function test_anonymous_visitor_only_gets_public_catalog(): void
    {
        $this->producto(50);

        $respuesta = $this->getJson('/api/ai/context')->assertOk();

        $respuesta->assertJsonPath('live_context.perfil.perfil', 'visitante_publico');
        $respuesta->assertJsonPath('live_context.perfil.autenticado', false);
        $respuesta->assertJsonPath('live_context.catalogo_activo.total', 1);
        $respuesta->assertJsonMissingPath('live_context.mis_pedidos');
        $respuesta->assertJsonMissingPath('live_context.cotizaciones_pendientes');
        $respuesta->assertJsonMissingPath('live_context.pedidos_b2b_revision');
        $respuesta->assertJsonMissingPath('live_context.inventario_bajo');
    }

    private function producto(int $stock): Product
    {
        $categoria = ProductCategory::create([
            'name' => 'Gorras IA '.fake()->unique()->numberBetween(1, 99999),
            'slug' => 'gorras-ia-'.fake()->unique()->numberBetween(1, 99999),
            'icon' => 'G', 'position' => 1,
        ]);

        return Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra Contexto IA',
            'reference' => fake()->unique()->bothify('IA-#####'),
            'description' => 'Producto de prueba del contexto vivo.',
            'base_price_cop' => 100000,
            'country_prices' => ['Colombia' => 100000],
            'stock' => $stock,
            'is_demo' => false,
            'is_published' => true,
        ]);
    }
}
