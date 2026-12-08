<?php

namespace Tests\Feature;

use App\Models\CustomerAddress;
use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Libreta de direcciones multi-destino y cancelación de pedido pendiente. */
class B2cAccountEnhancementsTest extends TestCase
{
    use RefreshDatabase;

    private function datosDireccion(string $etiqueta = 'Casa', bool $default = false): array
    {
        return [
            'label' => $etiqueta, 'recipient' => 'Cliente Demo', 'phone' => '3001234567',
            'department' => 'Tolima', 'city' => 'Ibagué', 'dane_code' => '73001000',
            'address' => 'Calle 10 # 4-25', 'is_default' => $default,
        ];
    }

    public function test_cliente_puede_guardar_hasta_cinco_direcciones_y_marcar_predeterminada(): void
    {
        $usuario = User::factory()->create(['role' => 'customer']);

        $this->actingAs($usuario)->postJson('/api/addresses', $this->datosDireccion('Casa', true))
            ->assertCreated()->assertJsonPath('address.is_default', true);

        $segunda = $this->actingAs($usuario)->postJson('/api/addresses', $this->datosDireccion('Oficina', true))
            ->assertCreated()->assertJsonPath('address.is_default', true);
        $this->assertDatabaseHas('customer_addresses', [
            'id' => $segunda->json('address.id'), 'is_default' => 1,
            'user_id' => $usuario->id,
        ]);

        $lista = $this->actingAs($usuario)->getJson('/api/addresses')->assertOk();
        $this->assertSame(2, count($lista->json('addresses')));
        $this->assertTrue(collect($lista->json('addresses'))->filter(fn ($a) => $a['is_default'])->count() === 1);

        for ($i = 0; $i < 3; $i++) {
            $this->actingAs($usuario)->postJson('/api/addresses', $this->datosDireccion('Otro'.$i))->assertCreated();
        }
        $this->actingAs($usuario)->postJson('/api/addresses', $this->datosDireccion('Excede'))
            ->assertStatus(422);

        $id = $segunda->json('address.id');
        $this->actingAs($usuario)->patchJson("/api/addresses/{$id}/default")->assertOk()
            ->assertJsonPath('address.is_default', true);
        $this->actingAs($usuario)->putJson("/api/addresses/{$id}", $this->datosDireccion('Casa Editada'))
            ->assertOk()->assertJsonPath('address.label', 'Casa Editada');
        $this->actingAs($usuario)->deleteJson("/api/addresses/{$id}")->assertOk();
        $this->assertDatabaseMissing('customer_addresses', ['id' => $id]);
    }

    public function test_direccion_de_otro_usuario_no_es_editable_ni_borrable(): void
    {
        $uno = User::factory()->create(['role' => 'customer']);
        $dos = User::factory()->create(['role' => 'customer']);
        $direccion = CustomerAddress::create(['user_id' => $dos->id] + $this->datosDireccion());

        $this->actingAs($uno)->putJson("/api/addresses/{$direccion->id}", $this->datosDireccion())->assertNotFound();
        $this->actingAs($uno)->deleteJson("/api/addresses/{$direccion->id}")->assertNotFound();
        $this->assertDatabaseHas('customer_addresses', ['id' => $direccion->id]);
    }

    public function test_cliente_cancela_solo_su_pedido_pendiente_y_mine_expone_tracking(): void
    {
        $usuario = User::factory()->create(['role' => 'customer']);
        $otro = User::factory()->create(['role' => 'customer']);
        $orden = Order::create([
            'user_id' => $usuario->id, 'number' => 'ORV-CANCEL-1', 'country' => 'Colombia',
            'currency' => 'COP', 'total' => 85000, 'status' => 'pending_payment',
            'payment_status' => 'pending', 'tracking_number' => '99E-TEST-1',
            'shipping_carrier' => 'Éxito',
        ]);
        $ajena = Order::create([
            'user_id' => $otro->id, 'number' => 'ORV-CANCEL-2', 'country' => 'Colombia',
            'currency' => 'COP', 'total' => 1000, 'status' => 'pending_payment', 'payment_status' => 'pending',
        ]);

        $this->actingAs($usuario)->patchJson("/api/orders/{$orden->id}/cancel")
            ->assertOk()->assertJsonPath('order.status', 'cancelled');
        $this->actingAs($usuario)->patchJson("/api/orders/{$ajena->id}/cancel")->assertNotFound();

        $lista = $this->actingAs($usuario)->getJson('/api/orders/mine')->assertOk();
        $this->assertSame('99E-TEST-1', $lista->json('orders.0.tracking_number'));
        $this->assertSame('Éxito', $lista->json('orders.0.shipping_carrier'));
    }
}
