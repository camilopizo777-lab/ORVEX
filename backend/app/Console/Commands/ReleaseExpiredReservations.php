<?php

namespace App\Console\Commands;

use App\Models\StockReservation;
use App\Models\StoreInventoryMovement;
use App\Models\StoreOrder;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/** Libera reservas vencidas y cierra limpiamente las órdenes que ya no se pagarán. */
class ReleaseExpiredReservations extends Command
{
    protected $signature = 'orders:release-expired-reservations {--alias=orders:release-expired : Alias interno de compatibilidad}';

    protected $description = 'Libera stock de reservas vencidas y marca las órdenes impagadas como canceladas/expiradas';

    public function handle(): int
    {
        $released = 0;
        $canceladas = 0;

        DB::transaction(function () use (&$released, &$canceladas): void {
            // 1) Reservas de carrito / Wompi abandonado (órdenes matriz).
            $expired = StockReservation::query()
                ->where('expires_at', '<=', now())
                ->with('order')
                ->get();

            foreach ($expired as $reservation) {
                $order = $reservation->order;
                $esSeguro = $order
                    && ! in_array($order->payment_status, ['approved', 'verified_manually'], true)
                    && $order->shipping_status === 'pendiente_despacho'
                    && $order->status === 'pending';

                if ($esSeguro) {
                    $order->update([
                        'status' => 'cancelled',
                        'payment_status' => 'expired',
                    ]);
                    $canceladas++;
                }

                $reservation->delete();
                $released++;
            }

            // 2) Pedidos de tienda B2B (store_orders) pendientes con reserva vencida.
            StoreOrder::query()
                ->where('status', 'pending')
                ->whereNotNull('reserved_until')
                ->where('reserved_until', '<=', now())
                ->with('items', 'store')
                ->get()
                ->each(function (StoreOrder $order) use (&$released, &$canceladas): void {
                    foreach ($order->items as $item) {
                        $inventory = $order->store->inventory()
                            ->where('product_id', $item->product_id)
                            ->first();

                        if (! $inventory) {
                            continue;
                        }

                        $before = (int) $inventory->stock;
                        $inventory->update(['stock' => $before + $item->quantity]);

                        StoreInventoryMovement::create([
                            'store_id' => $order->store_id,
                            'store_inventory_id' => $inventory->id,
                            'product_id' => $item->product_id,
                            'user_id' => $order->store->owner_user_id,
                            'store_order_id' => $order->id,
                            'type' => 'order_released',
                            'quantity_change' => $item->quantity,
                            'stock_before' => $before,
                            'stock_after' => $before + $item->quantity,
                        ]);
                    }

                    $order->update([
                        'status' => 'expired',
                        'payment_status' => 'not_received',
                        'reserved_until' => null,
                    ]);

                    $released++;
                    $canceladas++;
                });
        });

        $this->info("Reservas liberadas: {$released} · Órdenes cerradas: {$canceladas}");

        return self::SUCCESS;
    }
}
