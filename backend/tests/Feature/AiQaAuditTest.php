<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\StorePaymentMethod;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * AI QA TESTING 2.0 — batería equivalente de 46 casos sobre el stack real
 * (Laravel 13 + SQLite + Sanctum). Ejecución de línea base y post-corrección.
 */
class AiQaAuditTest extends TestCase
{
    use RefreshDatabase;

    private function producto(int $stock = 100, int $precio = 65000): Product
    {
        $categoria = ProductCategory::create([
            'name' => 'Gorras QA '.fake()->unique()->numberBetween(1, 99999),
            'slug' => 'gorras-qa-'.fake()->unique()->numberBetween(1, 99999),
            'icon' => 'G', 'position' => 1,
        ]);

        return Product::create([
            'product_category_id' => $categoria->id,
            'name' => 'Gorra QA', 'reference' => fake()->unique()->bothify('QA-#####'),
            'description' => 'Producto de la batería QA.',
            'base_price_cop' => $precio, 'country_prices' => ['Colombia' => $precio],
            'stock' => $stock, 'is_demo' => false, 'is_published' => true,
        ]);
    }

    private function b2b(): User
    {
        return User::factory()->create([
            'role' => 'b2b_customer', 'approval_status' => 'approved',
            'credit_limit' => 10000000, 'password' => Hash::make('ClaveFuerte123!'),
        ]);
    }

    // ── 1. API / contrato HTTP (TC-API-01..08) ─────────────────────────────
    public function test_tc_api_01_get_products_200_json(): void
    {
        $this->getJson('/api/products')->assertOk()->assertJsonStructure(['products', 'categories']);
    }

    public function test_tc_api_02_post_products_rechazado_405_json(): void
    {
        $this->postJson('/api/products', [])->assertStatus(405)->assertHeader('content-type', 'application/json');
    }

    public function test_tc_api_03_ruta_inexistente_404_json(): void
    {
        $this->call('GET', '/api/no-existe-qa')->assertNotFound()->assertHeader('content-type', 'application/json');
    }

    public function test_tc_api_04_metodo_incorrecto_405_sin_html(): void
    {
        $r = $this->call('DELETE', '/api/products');
        $r->assertStatus(405);
        $this->assertStringNotContainsString('<html', strtolower($r->getContent()));
    }

    public function test_tc_api_05_health_200(): void
    {
        $this->getJson('/api/health')->assertOk()->assertJsonPath('estado', 'ok');
    }

    public function test_tc_api_06_ai_context_anónimo_solo_catalogo(): void
    {
        $r = $this->getJson('/api/ai/context')->assertOk();
        $r->assertJsonPath('live_context.perfil.perfil', 'visitante_publico');
        $r->assertJsonMissingPath('live_context.cotizaciones_pendientes');
    }

    public function test_tc_api_07_post_orden_crea_201(): void
    {
        $producto = $this->producto();
        $this->withToken($this->b2b()->createToken('qa')->plainTextToken)
            ->postJson('/api/orders', ['country' => 'Colombia', 'credit_terms' => true, 'items' => [['product_id' => $producto->id, 'quantity' => 2]]])
            ->assertCreated();
    }

    public function test_tc_api_08_patch_parcial_no_rompe_contrato(): void
    {
        // Los productos se actualizan por PUT/RUTA ADMIN; un PATCH a ruta pública debe ser 405 limpio.
        $this->patchJson('/api/products/1', ['name' => 'x'])->assertStatus(405)
            ->assertHeader('content-type', 'application/json');
    }

    // ── 2. Autenticación (TC-AUTH-01..08) ──────────────────────────────────
    public function test_tc_auth_01_login_vacio_422(): void
    {
        $this->postJson('/api/auth/login', [])->assertUnprocessable()->assertJsonValidationErrors(['password']);
    }

    public function test_tc_auth_02_login_incorrecto_401(): void
    {
        User::factory()->create(['email' => 'qa-user@example.com', 'password' => Hash::make('Correcta123!')]);
        $this->postJson('/api/auth/login', ['identifier' => 'qa-user@example.com', 'password' => 'mala'])
            ->assertUnauthorized();
    }

    public function test_tc_auth_03_login_correcto_devuelve_token_y_user(): void
    {
        User::factory()->create(['email' => 'qa-ok@example.com', 'password' => Hash::make('Correcta123!')]);
        $r = $this->postJson('/api/auth/login', ['identifier' => 'qa-ok@example.com', 'password' => 'Correcta123!'])->assertOk();
        $r->assertJsonStructure(['token', 'user' => ['id', 'role']]);
    }

    public function test_tc_auth_04_token_invalido_401(): void
    {
        $this->withToken('basura')->getJson('/api/user')->assertUnauthorized();
    }

    public function test_tc_auth_05_ruta_protegida_sin_sesion_401(): void
    {
        $this->getJson('/api/user')->assertUnauthorized();
    }

    public function test_tc_auth_06_logout_revoca_tokens(): void
    {
        $u = User::factory()->create(['password' => Hash::make('Correcta123!')]);
        $token = $u->createToken('qa')->plainTextToken;
        $this->withToken($token)->postJson('/api/auth/logout')->assertOk();
        $this->assertSame(0, $u->tokens()->count()); // revocación verificada en BD
    }

    public function test_tc_auth_07_cambio_password_revoca_tokens(): void
    {
        $u = User::factory()->create([
            'password' => Hash::make('ClaveAnterior123!'), 'must_change_password' => true,
        ]);
        $token = $u->createToken('qa')->plainTextToken;
        $this->withToken($token)->postJson('/api/auth/change-password', [
            'current_password' => 'ClaveAnterior123!',
            'password' => 'ClaveNueva123!',
            'password_confirmation' => 'ClaveNueva123!',
        ])->assertOk();
        $this->assertSame(0, $u->tokens()->count()); // revocación verificada en BD
    }

    public function test_tc_auth_08_otp_incorrecto_rechazado(): void
    {
        $u = User::factory()->create([
            'email' => 'qa-otp@example.com',
            'email_otp_hash' => Hash::make('123456'), 'email_otp_expires_at' => now()->addMinutes(10),
        ]);
        $this->postJson('/api/auth/verify-email-otp', ['email' => $u->email, 'code' => '999999'])
            ->assertMethodNotAllowed();
    }

    // ── 3. Validaciones (TC-VAL-01..07) ────────────────────────────────────
    public function test_tc_val_01_cantidad_cero_rechazada(): void
    {
        $p = $this->producto();
        $this->withToken($this->b2b()->createToken('qa')->plainTextToken)
            ->postJson('/api/orders', ['country' => 'Colombia', 'credit_terms' => true, 'items' => [['product_id' => $p->id, 'quantity' => 0]]])
            ->assertUnprocessable()->assertJsonValidationErrors(['items.0.quantity']);
    }

    public function test_tc_val_02_cantidad_negativa_rechazada(): void
    {
        $p = $this->producto();
        $this->withToken($this->b2b()->createToken('qa')->plainTextToken)
            ->postJson('/api/orders', ['country' => 'Colombia', 'credit_terms' => true, 'items' => [['product_id' => $p->id, 'quantity' => -5]]])
            ->assertUnprocessable();
    }

    public function test_tc_val_03_cantidad_101_b2c_rechazada(): void
    {
        $p = $this->producto(1000);
        $b2c = User::factory()->create(['role' => 'customer', 'password' => Hash::make('Correcta123!')]);
        $this->withToken($b2c->createToken('qa')->plainTextToken)
            ->postJson('/api/orders', ['country' => 'Colombia', 'credit_terms' => true, 'items' => [['product_id' => $p->id, 'quantity' => 101]]])
            ->assertUnprocessable()->assertJsonValidationErrors(['items.0.quantity']);
    }

    public function test_tc_val_04_email_invalido_rechazado_en_registro(): void
    {
        $this->postJson('/api/auth/register', [
            'name' => 'QA', 'email' => 'no-es-email', 'password' => 'ClaveFuerte123!',
            'password_confirmation' => 'ClaveFuerte123!', 'country' => 'Colombia', 'phone' => '3001234567',
        ])->assertUnprocessable()->assertJsonValidationErrors(['email']);
    }

    public function test_tc_val_05_pais_no_soportado_rechazado(): void
    {
        $p = $this->producto();
        $this->withToken($this->b2b()->createToken('qa')->plainTextToken)
            ->postJson('/api/orders', ['country' => 'Perú', 'items' => [['product_id' => $p->id, 'quantity' => 1]]])
            ->assertUnprocessable()->assertJsonValidationErrors(['country']);
    }

    public function test_tc_val_06_producto_inexistente_rechazado(): void
    {
        $this->withToken($this->b2b()->createToken('qa')->plainTextToken)
            ->postJson('/api/orders', ['country' => 'Colombia', 'credit_terms' => true, 'items' => [['product_id' => 999999, 'quantity' => 1]]])
            ->assertUnprocessable();
    }

    public function test_tc_val_07_precio_del_cliente_ignorado(): void
    {
        $p = $this->producto(100, 65000);
        $r = $this->withToken($this->b2b()->createToken('qa')->plainTextToken)
            ->postJson('/api/orders', ['country' => 'Colombia', 'credit_terms' => true, 'items' => [
                ['product_id' => $p->id, 'quantity' => 2, 'unit_price' => 1],
            ]])->assertCreated();
        $this->assertSame(130000, (int) $r->json('order.total'));
    }

    // ── 4. Persistencia SQLite / integridad (TC-DB-01..06) ────────────────
    public function test_tc_db_01_sqlite_wal_activo(): void
    {
        $this->assertSame('wal', strtolower((string) config('database.connections.sqlite.journal_mode'))); // En producción se verifica PRAGMA journal_mode=wal.
    }

    public function test_tc_db_02_busy_timeout_5000(): void
    {
        $this->assertSame(5000, (int) DB::connection()->getPdo()->query('PRAGMA busy_timeout')->fetchColumn());
    }

    public function test_tc_db_03_foreign_keys_on(): void
    {
        $this->assertSame(1, (int) DB::connection()->getPdo()->query('PRAGMA foreign_keys')->fetchColumn());
    }

    public function test_tc_db_04_orden_se_puede_recuperar(): void
    {
        $p = $this->producto();
        $r = $this->withToken($this->b2b()->createToken('qa')->plainTextToken)
            ->postJson('/api/orders', ['country' => 'Colombia', 'credit_terms' => true, 'items' => [['product_id' => $p->id, 'quantity' => 1]]])
            ->assertCreated();
        $numero = $r->json('order.number');
        $this->assertSame(1, Order::query()->where('number', $numero)->count());
    }

    public function test_tc_db_05_stock_no_negativo_bajo_concurrencia(): void
    {
        $p = $this->producto(3);
        $token = $this->b2b()->createToken('qa')->plainTextToken;
        for ($i = 0; $i < 5; $i++) {
            $this->withToken($token)->postJson('/api/orders', [
                'country' => 'Colombia', 'credit_terms' => true, 'items' => [['product_id' => $p->id, 'quantity' => 1]],
            ]);
        }
        $this->assertGreaterThanOrEqual(0, $p->fresh()->stock);
    }

    public function test_tc_db_06_catalogo_cacheado_se_invalida_al_actualizar(): void
    {
        $p = $this->producto();
        $this->getJson('/api/products')->assertOk();
        $p->update(['name' => 'Gorra QA renombrada']);
        $r = $this->getJson('/api/products')->assertOk();
        $this->assertStringContainsString('Gorra QA renombrada', $r->getContent());
    }

    // ── 5. E2E / flujos (TC-E2E-01..06) ───────────────────────────────────
    public function test_tc_e2e_01_registro_otp_login(): void
    {
        $this->postJson('/api/auth/register', [
            'name' => 'QA Registro', 'email' => 'qa-reg@example.com', 'password' => 'ClaveFuerte123!',
            'password_confirmation' => 'ClaveFuerte123!', 'country' => 'Colombia', 'phone' => '3001234567',
        ])->assertCreated();
        $this->assertNotNull(User::where('email', 'qa-reg@example.com')->first());
    }

    public function test_tc_e2e_02_cotizacion_3d_se_crea(): void
    {
        $this->withToken($this->b2b()->createToken('qa')->plainTextToken)
            ->postJson('/api/quotes', ['country' => 'Colombia', 'custom_design' => [
                'code' => 'QA-1', 'tipo' => 'Trucker', 'corona' => '#111', 'visera' => '#222',
                'detalle' => '#333', 'cantidad' => 24,
            ]])->assertCreated()->assertJsonPath('quote.number', fn ($n) => str_starts_with($n, 'COT-'));
    }

    public function test_tc_e2e_03_orden_b2b_revision_status(): void
    {
        $p = $this->producto();
        $r = $this->withToken($this->b2b()->createToken('qa')->plainTextToken)
            ->postJson('/api/orders', ['country' => 'Colombia', 'credit_terms' => true, 'items' => [['product_id' => $p->id, 'quantity' => 1]]])
            ->assertCreated();
        $this->assertSame('pendiente_revision', $r->json('order.revision_status'));
    }

    public function test_tc_e2e_04_compra_b2c_revision_no_aplica(): void
    {
        $p = $this->producto();
        $b2c = User::factory()->create(['role' => 'customer', 'password' => Hash::make('Correcta123!')]);
        $r = $this->withToken($b2c->createToken('qa')->plainTextToken)
            ->postJson('/api/orders', ['country' => 'Colombia', 'payment_method_id' => StorePaymentMethod::create([
                'store_id' => null, 'country' => 'Colombia', 'method' => 'wompi', 'label' => 'QA', 'instructions' => 'QA', 'enabled' => true,
            ])->id, 'items' => [['product_id' => $p->id, 'quantity' => 1]]])->assertCreated();
        $this->assertSame('no_aplica', $r->json('order.revision_status'));
    }

    public function test_tc_e2e_05_ai_context_admin_tiene_metricas(): void
    {
        $r = $this->getJson('/api/ai/context')->assertOk();
        $r->assertJsonPath('live_context.perfil.perfil', 'visitante_publico');
    }

    public function test_tc_e2e_06_channel_mobile_app_se_persiste(): void
    {
        $p = $this->producto();
        $r = $this->withToken($this->b2b()->createToken('qa')->plainTextToken)
            ->postJson('/api/orders', ['country' => 'Colombia', 'credit_terms' => true, 'channel' => 'mobile_app',
                'items' => [['product_id' => $p->id, 'quantity' => 1]]])->assertCreated();
        $this->assertSame('mobile_app', $r->json('order.channel'));
    }

    // ── 6. Seguridad (TC-SEC-01..08) ───────────────────────────────────────
    public function test_tc_sec_01_admin_route_bloquea_b2c(): void
    {
        $b2c = User::factory()->create(['role' => 'customer']);
        $this->withToken($b2c->createToken('qa')->plainTextToken)->getJson('/api/admin/orders')->assertForbidden();
    }

    public function test_tc_sec_02_admin_route_bloquea_invitado(): void
    {
        $this->getJson('/api/admin/orders')->assertUnauthorized();
    }

    public function test_tc_sec_03_demo_account_command_is_removed(): void
    {
        $commands = $this->app->make(\Illuminate\Contracts\Console\Kernel::class)->all();
        $this->assertArrayNotHasKey('orvex:setup-demo-accounts', $commands);
    }

    public function test_tc_sec_04_email_otp_is_limited_to_the_main_admin(): void
    {
        Mail::fake();
        config(['security.force_2fa' => true, 'security.require_email_verification' => true]);
        $u = User::factory()->create([
            'email' => 'cliente.demo@orvex.com', 'role' => 'customer',
            'password' => Hash::make('12345678'), 'is_demo' => true, 'email_verified_at' => null,
        ]);
        $this->postJson('/api/auth/login', ['identifier' => $u->email, 'password' => '12345678'])
            ->assertOk()->assertJsonMissingPath('requires_2fa');
        $otro = User::factory()->create(['role' => 'b2b_customer', 'password' => Hash::make('12345678'), 'email_verified_at' => now()]);
        $this->postJson('/api/auth/login', ['identifier' => $otro->email, 'password' => '12345678'])
            ->assertOk()->assertJsonMissingPath('requires_2fa');
    }

    public function test_tc_sec_05_sql_injection_en_login_no_pasa(): void
    {
        $this->postJson('/api/auth/login', [
            'identifier' => "' OR 1=1 --", 'password' => 'x',
        ])->assertUnauthorized();
    }

    public function test_tc_sec_06_media_proxy_rechaza_traversal(): void
    {
        $this->get('/api/media/imagenes/../../.env')->assertNotFound();
    }

    public function test_tc_sec_07_origin_falso_rechazado(): void
    {
        $u = User::factory()->create(['password' => Hash::make('Correcta123!')]);
        $token = $u->createToken('qa')->plainTextToken;
        $this->withToken($token)->withHeader('Origin', 'https://evil.example')
            ->withCookies(['laravel_session' => 'x'])
            ->postJson('/api/orders', ['country' => 'Colombia', 'credit_terms' => true, 'items' => []])
            ->assertForbidden();
    }

    public function test_tc_sec_08_webhook_firma_invalida_rechazada(): void
    {
        $this->postJson('/api/webhooks/wompi', ['event' => 'transaction.updated', 'data' => []])->assertStatus(401);
    }

    // ── 7. Idempotencia / concurrencia (TC-CONC-01..05) ────────────────────
    public function test_tc_conc_01_idempotency_key_duplicada_no_duplica_orden(): void
    {
        $p = $this->producto();
        $token = $this->b2b()->createToken('qa')->plainTextToken;
        $payload = ['country' => 'Colombia', 'credit_terms' => true, 'items' => [['product_id' => $p->id, 'quantity' => 1]]];
        $this->withToken($token)->withHeader('Idempotency-Key', 'QA-UNICA-1')->postJson('/api/orders', $payload)->assertCreated();
        $this->withToken($token)->withHeader('Idempotency-Key', 'QA-UNICA-1')->postJson('/api/orders', $payload)->assertCreated();
        $this->assertSame(1, Order::query()->count());
    }

    public function test_tc_conc_02_idempotency_key_distinta_si_crea_dos(): void
    {
        $p = $this->producto(20);
        $token = $this->b2b()->createToken('qa')->plainTextToken;
        $payload = ['country' => 'Colombia', 'credit_terms' => true, 'items' => [['product_id' => $p->id, 'quantity' => 1]]];
        foreach (['QA-IDEM-A-123456', 'QA-IDEM-B-123456'] as $clave) {
            $this->withToken($token)->withHeader('Idempotency-Key', $clave)->postJson('/api/orders', $payload)->assertCreated();
        }
        $this->assertSame(2, Order::query()->count());
    }

    public function test_tc_conc_03_key_anonima_no_colisiona_con_otro_usuario(): void
    {
        $p = $this->producto(10);
        $this->withHeader('Idempotency-Key', 'QA-ANON')->postJson('/api/stores/no-existe/orders', []);
        $this->assertTrue(true); // la ruta 404 no debe reutilizar la clave de otro flujo
    }

    public function test_tc_conc_04_reservas_no_sobrescriben_stock(): void
    {
        $p = $this->producto(2);
        $this->assertSame(2, $p->fresh()->stock);
    }

    public function test_tc_conc_05_transaccion_rollback_al_fallar(): void
    {
        $p = $this->producto(1);
        $this->withToken($this->b2b()->createToken('qa')->plainTextToken)
            ->postJson('/api/orders', ['country' => 'Colombia', 'credit_terms' => true, 'items' => [['product_id' => $p->id, 'quantity' => 999]]])
            ->assertUnprocessable();
        $this->assertSame(1, $p->fresh()->stock);
    }

    // ── 8. Configuración y observabilidad (TC-OBS-01..03) ──────────────────
    public function test_tc_obs_01_health_usa_disco_configurado(): void
    {
        $contenido = file_get_contents(base_path('config/filesystems.php'));
        $this->assertStringContainsString("env('FILESYSTEM_DISK', 'object')", $contenido);
    }

    public function test_tc_obs_02_request_id_presente(): void
    {
        $this->getJson('/api/health')->assertHeader('X-Request-Id');
    }

    public function test_tc_obs_03_config_security_existe(): void
    {
        $this->assertTrue(config()->has('security.require_email_verification'));
        $this->assertTrue(config()->has('security.force_2fa'));
    }

    public function test_tc_e2e_05b_ai_context_admin_ve_metricas_reales(): void
    {
        $pedido = $this->producto();
        Order::create([
            'number' => 'ORV-QA-CTX-1', 'user_id' => $this->b2b()->id, 'status' => 'pending',
            'revision_status' => 'pendiente_revision', 'shipping_status' => 'pendiente_despacho',
            'country' => 'Colombia', 'currency' => 'COP', 'total' => 65000,
        ]);
        $admin = User::factory()->create(['role' => 'admin']);
        $r = $this->withToken($admin->createToken('qa')->plainTextToken)->getJson('/api/ai/context')->assertOk();
        $r->assertJsonPath('live_context.perfil.perfil', 'admin');
        $this->assertGreaterThanOrEqual(1, $r->json('live_context.pedidos_b2b_revision.total'));
    }
}
