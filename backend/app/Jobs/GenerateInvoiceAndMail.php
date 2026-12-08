<?php

namespace App\Jobs;

use App\Models\Receipt;
use App\Models\StoreOrder;
use App\Support\InvoiceService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

/** Genera la factura PDF en Object Storage y la envía por Resend en segundo plano. */
class GenerateInvoiceAndMail implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    /** @var array<int, int> */
    public array $backoff = [10, 60, 180];

    public int $timeout = 120;

    /**
     * @param  array<string, mixed>  $snapshot
     */
    public function __construct(
        public readonly int $orderId,
        public readonly string $numeroFactura,
        public readonly array $snapshot,
        public readonly string $correo,
        public readonly ?string $storeOrderId = null,
    ) {
        $this->afterCommit = true;
    }

    public function handle(InvoiceService $facturas): void
    {
        // Idempotencia: un reintento o webhook duplicado no emite dos facturas (matriz).
        if (Receipt::query()->where('number', $this->numeroFactura)->exists()) {
            return;
        }

        // Idempotencia storefront: si la orden de tienda ya tiene factura, no re-generar ni re-enviar.
        if ($this->storeOrderId !== null) {
            $yaFacturada = StoreOrder::query()
                ->whereKey($this->storeOrderId)
                ->whereNotNull('invoice_path')
                ->exists();
            if ($yaFacturada) {
                return;
            }
        }

        $ruta = $facturas->emitir($this->numeroFactura, $this->snapshot, $this->correo);

        if ($this->storeOrderId !== null) {
            StoreOrder::query()
                ->whereKey($this->storeOrderId)
                ->whereNull('invoice_path')
                ->update(['invoice_path' => $ruta]);

            return;
        }

        Receipt::query()->firstOrCreate(
            ['number' => $this->numeroFactura],
            [
                'order_id' => $this->orderId,
                'issued_at' => now(),
                'snapshot' => $this->snapshot,
                'invoice_path' => $ruta,
            ],
        );
    }
}
