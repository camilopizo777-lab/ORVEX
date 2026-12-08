<?php

namespace Tests\Feature;

use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class StrictRoleLoginRoutingTest extends TestCase
{
    use RefreshDatabase;

    private string $password = 'OrvexSegura2026!';

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'security.force_2fa' => false,
            'security.require_email_verification' => false,
        ]);
    }

    private function crearUsuario(string $role, array $extra = []): User
    {
        return User::factory()->create(array_merge([
            'password' => Hash::make($this->password),
            'role' => $role,
            'approval_status' => 'approved',
            'email_verified_at' => now(),
            'two_factor_forced' => false,
            'two_factor_confirmed_at' => null,
            'is_demo' => false,
        ], $extra));
    }

    private function loginConContexto(string $email, string $context, ?string $slug = null): TestResponse
    {
        return $this->postJson('/api/auth/login', [
            'identifier' => $email,
            'password' => $this->password,
            'login_context' => $context,
            'store_slug' => $slug,
        ]);
    }

    // ── ROL ADMIN ────────────────────────────────────────────────────────────

    public function test_admin_aceptado_desde_main_web_sin_store_slug(): void
    {
        $admin = $this->crearUsuario('admin', ['email' => 'admin.strict@orvex.test']);

        $res = $this->loginConContexto($admin->email, 'main_web', null);

        $res->assertOk()
            ->assertJsonPath('workspace', 'admin')
            ->assertJsonPath('redirect_to', '/admin')
            ->assertJsonPath('user.workspace', 'admin')
            ->assertJsonPath('user.redirect_to', '/admin');
    }

    public function test_admin_rechazado_desde_mobile_app_y_storefront(): void
    {
        $admin = $this->crearUsuario('admin', ['email' => 'admin.block@orvex.test']);

        $this->loginConContexto($admin->email, 'mobile_app', null)
            ->assertStatus(403)
            ->assertJsonPath('message', 'Las cuentas de administración solo pueden ingresar desde el portal principal web.');

        $this->loginConContexto($admin->email, 'storefront', 'tienda-demo')
            ->assertStatus(403)
            ->assertJsonPath('message', 'Las cuentas de administración solo pueden ingresar desde el portal principal web.');

        $this->loginConContexto($admin->email, 'main_web', 'tienda-demo')
            ->assertStatus(403);
    }

    // ── ROL B2B_CUSTOMER ─────────────────────────────────────────────────────

    public function test_b2b_rechazado_desde_mobile_app_y_storefront_ajeno(): void
    {
        $b2b = $this->crearUsuario('b2b_customer', ['email' => 'b2b.propio@orvex.test']);
        $otra = $this->crearUsuario('b2b_customer', ['email' => 'b2b.otro@orvex.test']);

        $miTienda = Store::create([
            'owner_user_id' => $b2b->id,
            'name' => 'Mi Tienda B2B',
            'slug' => 'mi-tienda-b2b',
            'status' => 'active',
        ]);
        $b2b->update(['store_id' => $miTienda->id]);

        Store::create([
            'owner_user_id' => $otra->id,
            'name' => 'Tienda Ajena',
            'slug' => 'tienda-ajena',
            'status' => 'active',
        ]);

        $this->loginConContexto($b2b->email, 'mobile_app', null)
            ->assertStatus(403)
            ->assertJsonPath('message', 'Tu cuenta es Mayorista B2B. Ingresa desde la plataforma web para gestionar tu catálogo y subtienda.');

        $this->loginConContexto($b2b->email, 'storefront', 'tienda-ajena')
            ->assertStatus(403)
            ->assertJsonPath('message', 'No tienes permisos de gestión sobre esta tienda.');
    }

    public function test_b2b_aceptado_en_main_web_y_su_propio_storefront(): void
    {
        $b2b = $this->crearUsuario('b2b_customer', ['email' => 'b2b.ok@orvex.test']);
        $tienda = Store::create([
            'owner_user_id' => $b2b->id,
            'name' => 'Tienda Propia',
            'slug' => 'tienda-propia',
            'status' => 'active',
        ]);
        $b2b->update(['store_id' => $tienda->id]);

        $this->loginConContexto($b2b->email, 'main_web', null)
            ->assertOk()
            ->assertJsonPath('workspace', 'b2b')
            ->assertJsonPath('redirect_to', '/tienda-propia');

        $this->loginConContexto($b2b->email, 'storefront', 'tienda-propia')
            ->assertOk()
            ->assertJsonPath('workspace', 'b2b')
            ->assertJsonPath('redirect_to', '/tienda-propia');
    }

    // ── ROL COMMISSIONER ─────────────────────────────────────────────────────

    public function test_commissioner_global_puede_ingresar_desde_main_web_y_va_a_su_panel(): void
    {
        $comisionista = $this->crearUsuario('commissioner', ['email' => 'comi.global@orvex.test']);
        $comisionista->commissionerAssignment()->create(['store_id' => null]);

        $this->loginConContexto($comisionista->email, 'main_web')
            ->assertOk()
            ->assertJsonPath('workspace', 'commissioner')
            ->assertJsonPath('redirect_to', '/commissioner/dashboard');

        $this->loginConContexto($comisionista->email, 'mobile_app')
            ->assertForbidden();

        $this->loginConContexto($comisionista->email, 'storefront', 'tienda-prueba')
            ->assertForbidden();
    }

    public function test_commissioner_rechazado_fuera_de_su_storefront_asignado(): void
    {
        $dueno = $this->crearUsuario('b2b_customer', ['email' => 'dueno.com@orvex.test']);
        $otroDueno = $this->crearUsuario('b2b_customer', ['email' => 'otro.dueno@orvex.test']);
        $tiendaAsignada = Store::create([
            'owner_user_id' => $dueno->id,
            'name' => 'Tienda Asignada',
            'slug' => 'tienda-asignada',
            'status' => 'active',
        ]);
        Store::create([
            'owner_user_id' => $otroDueno->id,
            'name' => 'Otra Tienda',
            'slug' => 'otra-tienda',
            'status' => 'active',
        ]);

        $comisionista = $this->crearUsuario('commissioner', ['email' => 'comi@orvex.test']);
        $comisionista->commissionerAssignment()->create([
            'store_id' => $tiendaAsignada->id,
        ]);

        $this->loginConContexto($comisionista->email, 'main_web', null)
            ->assertStatus(403)
            ->assertJsonPath('message', 'Acceso restringido: debes iniciar sesión directamente desde el enlace de tu tienda asignada.');

        $this->loginConContexto($comisionista->email, 'mobile_app', null)
            ->assertStatus(403);

        $this->loginConContexto($comisionista->email, 'storefront', 'otra-tienda')
            ->assertStatus(403);

        $this->loginConContexto($comisionista->email, 'storefront', 'tienda-asignada')
            ->assertOk()
            ->assertJsonPath('workspace', 'commissioner')
            ->assertJsonPath('redirect_to', '/tienda-asignada');
    }

    // ── ROL CUSTOMER (B2C) ───────────────────────────────────────────────────

    public function test_customer_siempre_redirige_a_raiz_sin_importar_tienda_referida(): void
    {
        $dueno = $this->crearUsuario('b2b_customer', ['email' => 'dueno.b2c@orvex.test']);
        $tiendaRef = Store::create([
            'owner_user_id' => $dueno->id,
            'name' => 'Tienda Referida',
            'slug' => 'tienda-ref',
            'status' => 'active',
        ]);

        $clienteSinRef = $this->crearUsuario('customer', ['email' => 'b2c.libre@orvex.test']);
        $clienteConRef = $this->crearUsuario('customer', [
            'email' => 'b2c.ref@orvex.test',
            'referred_store_id' => $tiendaRef->id,
        ]);

        $this->loginConContexto($clienteSinRef->email, 'main_web', null)
            ->assertOk()
            ->assertJsonPath('workspace', 'b2c')
            ->assertJsonPath('redirect_to', '/');

        $this->loginConContexto($clienteSinRef->email, 'mobile_app', null)
            ->assertOk()
            ->assertJsonPath('workspace', 'b2c')
            ->assertJsonPath('redirect_to', '/?app=b2c');

        $this->loginConContexto($clienteSinRef->email, 'storefront', 'tienda-ref')
            ->assertOk()
            ->assertJsonPath('workspace', 'b2c')
            ->assertJsonPath('redirect_to', '/');

        $this->loginConContexto($clienteConRef->email, 'main_web', null)
            ->assertOk()
            ->assertJsonPath('workspace', 'b2c')
            ->assertJsonPath('redirect_to', '/');

        $this->loginConContexto($clienteConRef->email, 'mobile_app', null)
            ->assertOk()
            ->assertJsonPath('workspace', 'b2c')
            ->assertJsonPath('redirect_to', '/?app=b2c');
    }

    // ── CONSISTENCIA EN /api/auth/me Y VERIFICACIÓN ──────────────────────────

    public function test_me_devuelve_workspace_y_redirect_to_canonicos(): void
    {
        $admin = $this->crearUsuario('admin', ['email' => 'me.admin@orvex.test']);

        $this->actingAs($admin)
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('workspace', 'admin')
            ->assertJsonPath('redirect_to', '/admin')
            ->assertJsonPath('user.workspace', 'admin')
            ->assertJsonPath('user.redirect_to', '/admin');
    }

    public function test_demo_b2b_login_is_not_gated_by_email_otp(): void
    {
        Mail::fake();
        config([
            'security.force_2fa' => true,
            'security.require_email_verification' => true,
        ]);

        $demoB2B = $this->crearUsuario('b2b_customer', [
            'email' => 'adrian@gmail.com',
            'is_demo' => true,
            'two_factor_forced' => true,
            'email_verified_at' => null,
        ]);
        $tienda = Store::create([
            'owner_user_id' => $demoB2B->id,
            'name' => 'Tienda Demo B2B',
            'slug' => 'tienda-demo-b2b',
            'status' => 'active',
        ]);
        $demoB2B->update(['store_id' => $tienda->id]);

        // El límite de rol se aplica antes de emitir una sesión.
        $this->loginConContexto($demoB2B->email, 'mobile_app', null)
            ->assertStatus(403)
            ->assertJsonPath('message', 'Tu cuenta es Mayorista B2B. Ingresa desde la plataforma web para gestionar tu catálogo y subtienda.');

        $this->loginConContexto($demoB2B->email, 'main_web', null)
            ->assertOk()
            ->assertJsonMissingPath('requires_2fa');

        $demoB2B->forceFill(['email_verified_at' => now()])->save();
        $this->loginConContexto($demoB2B->email, 'main_web', null)
            ->assertOk()
            ->assertJsonMissingPath('requires_2fa');
    }
}
