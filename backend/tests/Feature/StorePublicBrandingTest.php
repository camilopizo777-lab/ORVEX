<?php

namespace Tests\Feature;

use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StoreCampaign;
use App\Models\StoreSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StorePublicBrandingTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_can_read_branding_and_published_campaigns_by_slug(): void
    {
        [$owner, $store] = $this->createStore('tienda-publica');

        StoreSetting::query()->create([
            'store_id' => $store->id,
            'brand_name' => 'Marca Pública',
            'primary_color' => '#123456',
            'accent_color' => '#abcdef',
        ]);

        $category = ProductCategory::create([
            'name' => 'Gorras',
            'slug' => 'gorras-publicas',
            'icon' => 'G',
            'position' => 1,
        ]);

        StoreCampaign::query()->create([
            'store_id' => $store->id,
            'internal_name' => 'Portada pública',
            'title' => 'Campaña publicada',
            'button_text' => 'Ver más',
            'destination_type' => 'category',
            'product_category_id' => $category->id,
            'status' => 'published',
            'position' => 0,
        ]);

        StoreCampaign::query()->create([
            'store_id' => $store->id,
            'internal_name' => 'Borrador',
            'title' => 'Campaña oculta',
            'button_text' => 'Ver más',
            'destination_type' => 'url',
            'destination_url' => 'https://example.com',
            'status' => 'draft',
            'position' => 1,
        ]);

        // Sin autenticación: lectura pública de branding.
        $this->getJson('/api/stores/tienda-publica/settings')
            ->assertOk()
            ->assertJsonPath('brand_name', 'Marca Pública')
            ->assertJsonPath('primary_color', '#123456');

        // Sin autenticación: solo campañas publicadas, nunca borradores.
        $this->getJson('/api/stores/tienda-publica/campaigns')
            ->assertOk()
            ->assertJsonCount(1, 'campaigns')
            ->assertJsonPath('campaigns.0.title', 'Campaña publicada');

        // El almacenamiento sigue enclosing privado: la ruta /stores/mine/* requiere auth.
        $this->getJson('/api/stores/mine/settings')->assertUnauthorized();
    }

    public function test_guest_and_other_users_cannot_modify_store_branding_or_campaigns(): void
    {
        [$owner, $store] = $this->createStore('tienda-protegida');

        $payload = [
            'brand_name' => 'Hackeada',
            'primary_color' => '#000000',
            'accent_color' => '#ffffff',
        ];

        // Invitado: middleware auth:sanctum bloquea toda escritura.
        $this->putJson('/api/stores/mine/settings', $payload)->assertUnauthorized();
        $this->postJson('/api/stores/mine/campaigns', [
            'internal_name' => 'Hack',
            'title' => 'Hack',
            'button_text' => 'Ir',
            'destination_type' => 'url',
            'destination_url' => 'https://example.com',
        ])->assertUnauthorized();

        // Otro usuario B2B: no es dueño de esa tienda, por lo que ownedStore() lo rechaza.
        $otro = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
        ]);
        $token = $otro->createToken('otro')->plainTextToken;

        $this->withToken($token)
            ->putJson('/api/stores/mine/settings', $payload)
            ->assertNotFound();
        $this->withToken($token)
            ->postJson('/api/stores/mine/campaigns', [
                'internal_name' => 'Hack',
                'title' => 'Hack',
                'button_text' => 'Ir',
                'destination_type' => 'url',
                'destination_url' => 'https://example.com',
            ])
            ->assertNotFound();

        // La tienda original permanece intacta.
        $this->assertDatabaseMissing('store_settings', [
            'store_id' => $store->id,
            'brand_name' => 'Hackeada',
        ]);
        $this->assertDatabaseMissing('store_campaigns', ['title' => 'Hack']);
    }

    /**
     * @return array{0: User, 1: Store}
     */
    private function createStore(string $slug): array
    {
        $owner = User::factory()->create([
            'role' => 'b2b_customer',
            'approval_status' => 'approved',
        ]);
        $store = Store::create([
            'owner_user_id' => $owner->id,
            'name' => ucfirst($slug),
            'slug' => $slug,
            'status' => 'active',
        ]);

        return [$owner, $store];
    }
}
