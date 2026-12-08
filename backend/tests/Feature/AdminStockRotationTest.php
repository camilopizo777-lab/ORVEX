<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\ProductStockMovement;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AdminStockRotationTest extends TestCase
{
    use RefreshDatabase;

    public function test_non_admin_cannot_access_stock_rotation_analytics(): void
    {
        $customer = User::factory()->create(['role' => 'customer']);

        $this->actingAs($customer, 'sanctum')
            ->getJson('/api/admin/analytics/stock-rotation')
            ->assertStatus(403);
    }

    public function test_admin_gets_stock_rotation_with_deterministic_fallback_when_ai_service_unavailable(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $category = ProductCategory::create(['name' => 'Gorras', 'slug' => 'gorras-rot', 'icon' => 'G', 'position' => 1]);

        $critical = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Gorra Cr?tica',
            'reference' => 'ROT-CRIT-001',
            'description' => 'Stock bajo',
            'base_price_cop' => 50000,
            'country_prices' => ['Colombia' => 50000],
            'stock' => 2,
            'is_demo' => false,
            'is_published' => true,
        ]);

        $healthy = Product::create([
            'product_category_id' => $category->id,
            'name' => 'Gorra Sana',
            'reference' => 'ROT-OK-001',
            'description' => 'Stock sano',
            'base_price_cop' => 50000,
            'country_prices' => ['Colombia' => 50000],
            'stock' => 50,
            'is_demo' => false,
            'is_published' => true,
        ]);

        $actor = User::factory()->create(['role' => 'admin']);
        ProductStockMovement::create([
            'product_id' => $critical->id,
            'user_id' => $actor->id,
            'order_id' => null,
            'type' => 'out',
            'quantity_change' => -20,
            'stock_before' => 22,
            'stock_after' => 2,
            'reason' => 'Venta',
        ]);

        // Force fallback path (ai-service unavailable).
        Http::fake(['*' => Http::response(['detail' => 'down'], 503)]);

        $response = $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/analytics/stock-rotation')
            ->assertOk()
            ->assertJsonStructure([
                'source',
                'window_days',
                'summary' => ['critical', 'warning', 'healthy'],
                'items' => [['product_id', 'name', 'reference', 'stock', 'quantity_sold_30d', 'rotation', 'days_of_cover', 'risk_level', 'recommended_restock_qty']],
            ]);

        $this->assertSame('fallback', $response->json('source'));
        $items = collect($response->json('items'));
        $crit = $items->firstWhere('reference', 'ROT-CRIT-001');
        $ok = $items->firstWhere('reference', 'ROT-OK-001');

        $this->assertNotNull($crit);
        $this->assertSame('critical', $crit['risk_level']);
        $this->assertGreaterThan(0, (int) $crit['recommended_restock_qty']);
        $this->assertNotNull($ok);
        $this->assertSame('healthy', $ok['risk_level']);
        $this->assertSame(0, (int) $ok['recommended_restock_qty']);
    }
}
