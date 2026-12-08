<?php

namespace Tests\Feature;

use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StoreCampaign;
use App\Models\StoreSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class StoreBrandingTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_can_customize_identity_and_upload_logo_scoped_to_their_store(): void
    {
        Storage::fake(config('filesystems.default'));

        [$owner, $store] = $this->createStore('tienda-alfa');
        $token = $owner->createToken('owner')->plainTextToken;
        $this->withToken($token)
            ->putJson('/api/stores/mine/settings', [
                'brand_name' => 'Alfa',
                'brand_suffix' => 'Store',
                'tagline' => 'Gorras a tu medida',
                'primary_color' => '#123456',
                'accent_color' => '#abcdef',
                'hero_title' => 'Bienvenido a Alfa',
                'hero_subtitle' => 'Colección exclusiva',
            ])
            ->assertOk()
            ->assertJsonPath('settings.brand_name', 'Alfa')
            ->assertJsonPath('settings.primary_color', '#123456');

        $this->withToken($token)
            ->post('/api/stores/mine/settings/logo', ['logo' => UploadedFile::fake()->image('logo.png', 200, 200)])
            ->assertOk()
            ->assertJsonPath('message', 'Logo de tu tienda actualizado.');

        $logoPath = StoreSetting::query()->where('store_id', $store->id)->firstOrFail()->logo_path;
        $this->assertNotNull($logoPath);
        Storage::disk(config('filesystems.default'))->assertExists($logoPath);

        $this->getJson('/api/stores/tienda-alfa/settings')
            ->assertOk()
            ->assertJsonPath('brand_name', 'Alfa')
            ->assertJsonPath('primary_color', '#123456');

        $this->assertDatabaseMissing('site_settings', ['brand_name' => 'Alfa']);
        $this->assertDatabaseHas('store_settings', [
            'store_id' => $store->id,
            'brand_name' => 'Alfa',
            'primary_color' => '#123456',
        ]);
    }

    public function test_store_campaigns_are_private_to_owner_and_public_only_when_published(): void
    {
        [$owner, $store] = $this->createStore('tienda-beta');
        [, $otherStore] = $this->createStore('tienda-gamma');
        $token = $owner->createToken('owner')->plainTextToken;

        $category = ProductCategory::create([
            'name' => 'Gorras',
            'slug' => 'gorras-beta',
            'icon' => 'G',
            'position' => 1,
        ]);

        $this->withToken($token)
            ->post('/api/stores/mine/campaigns', [
                'internal_name' => 'Portada beta',
                'title' => 'Ofertas beta',
                'subtitle' => 'Solo en Beta',
                'button_text' => 'Ver más',
                'destination_type' => 'category',
                'product_category_id' => $category->id,
                'status' => 'published',
                'position' => 0,
            ])
            ->assertCreated()
            ->assertJsonPath('campaign.title', 'Ofertas beta');

        $campaign = StoreCampaign::query()->firstOrFail();
        $this->assertSame($store->id, $campaign->store_id);

        $foreign = StoreCampaign::query()->create([
            'store_id' => $otherStore->id,
            'internal_name' => 'Ajena',
            'title' => 'Campaña ajena',
            'button_text' => 'Ir',
            'destination_type' => 'url',
            'destination_url' => 'https://example.com',
            'status' => 'published',
            'position' => 0,
        ]);

        $this->app['auth']->forgetGuards();

        $this->withToken($token)
            ->getJson('/api/stores/mine/campaigns')
            ->assertOk()
            ->assertJsonCount(1, 'campaigns')
            ->assertJsonPath('campaigns.0.title', 'Ofertas beta');

        $this->withToken($token)
            ->putJson("/api/stores/mine/campaigns/{$foreign->id}", [
                'internal_name' => 'Hack',
                'title' => 'Hack',
                'button_text' => 'Ir',
                'destination_type' => 'url',
                'destination_url' => 'https://example.com',
                'status' => 'published',
                'position' => 0,
            ])
            ->assertNotFound();

        $this->getJson('/api/stores/tienda-beta/campaigns')
            ->assertOk()
            ->assertJsonCount(1, 'campaigns')
            ->assertJsonPath('campaigns.0.title', 'Ofertas beta');

        $this->getJson('/api/stores/tienda-gamma/campaigns')
            ->assertOk()
            ->assertJsonCount(1, 'campaigns')
            ->assertJsonPath('campaigns.0.title', 'Campaña ajena');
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
