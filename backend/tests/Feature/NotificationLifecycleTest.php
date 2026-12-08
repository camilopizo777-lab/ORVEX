<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserActivityNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Ciclo de vida: marcar leída nunca borra; purga manual borra solo leídas propias. */
class NotificationLifecycleTest extends TestCase
{
    use RefreshDatabase;

    public function test_marcar_leida_no_elimina_la_notificacion(): void
    {
        $usuario = User::factory()->create();
        $notificacion = UserActivityNotification::create([
            'user_id' => $usuario->id, 'type' => 'order_confirmed',
            'title' => 'Pedido confirmado', 'body' => 'Tu pedido ORV-TEST-1 fue confirmado.',
        ]);

        $respuesta = $this->actingAs($usuario)
            ->patchJson("/api/notifications/{$notificacion->id}/read")
            ->assertOk();

        $respuesta->assertJsonPath('notification.is_read', true);
        $respuesta->assertJsonPath('notification.id', $notificacion->id);
        $this->assertDatabaseHas('user_activity_notifications', [
            'id' => $notificacion->id,
            'user_id' => $usuario->id,
        ]);
        $this->assertNotNull($notificacion->fresh()->read_at);
    }

    public function test_read_all_marca_todas_sin_borrarlas(): void
    {
        $usuario = User::factory()->create();
        foreach (['order_confirmed', 'payment_approved', 'order_shipped'] as $i => $tipo) {
            UserActivityNotification::create([
                'user_id' => $usuario->id, 'type' => $tipo,
                'title' => "Aviso {$i}", 'body' => 'Resumen corto.',
            ]);
        }

        $this->actingAs($usuario)->patchJson('/api/notifications/read-all')
            ->assertOk()
            ->assertJsonPath('updated', 3)
            ->assertJsonPath('unread_count', 0);

        $this->assertSame(3, UserActivityNotification::query()->where('user_id', $usuario->id)->count());
        $this->assertSame(0, UserActivityNotification::query()->whereNull('read_at')->count());
    }

    public function test_purge_read_borra_solo_leidas_del_usuario_y_no_afecta_a_otros(): void
    {
        $usuario = User::factory()->create();
        $otro = User::factory()->create();
        $leida = UserActivityNotification::create([
            'user_id' => $usuario->id, 'type' => 'order_confirmed',
            'title' => 'Leída', 'body' => 'Resumen.', 'read_at' => now(),
        ]);
        $noLeida = UserActivityNotification::create([
            'user_id' => $usuario->id, 'type' => 'order_shipped',
            'title' => 'No leída', 'body' => 'Resumen.',
        ]);
        $ajena = UserActivityNotification::create([
            'user_id' => $otro->id, 'type' => 'order_confirmed',
            'title' => 'Otro usuario', 'body' => 'Resumen.', 'read_at' => now(),
        ]);

        $this->actingAs($usuario)->deleteJson('/api/notifications/purge-read')
            ->assertOk()
            ->assertJsonPath('deleted', 1)
            ->assertJsonPath('unread_count', 1)
            ->assertJsonPath('read_count', 0);

        $this->assertDatabaseMissing('user_activity_notifications', ['id' => $leida->id]);
        $this->assertDatabaseHas('user_activity_notifications', ['id' => $noLeida->id, 'read_at' => null]);
        $this->assertDatabaseHas('user_activity_notifications', ['id' => $ajena->id]);
    }

    public function test_index_expone_campos_ejecutivos_y_contadores(): void
    {
        $usuario = User::factory()->create();
        UserActivityNotification::create([
            'user_id' => $usuario->id, 'type' => 'wompi_payment_approved',
            'title' => 'Pago aprobado', 'body' => 'Pago confirmado por Wompi.',
            'data' => ['reference' => 'ORVEX-B2C-123'],
        ]);

        $this->actingAs($usuario)->getJson('/api/notifications')
            ->assertOk()
            ->assertJsonPath('unread_count', 1)
            ->assertJsonPath('notifications.0.category', 'payment')
            ->assertJsonPath('notifications.0.reference_code', 'ORVEX-B2C-123')
            ->assertJsonPath('notifications.0.is_read', false)
            ->assertJsonStructure(['notifications' => [['id', 'category', 'icon', 'title', 'summary', 'reference_code', 'action_url', 'target_module', 'is_read', 'read_at', 'time_ago']]]);
    }
}
