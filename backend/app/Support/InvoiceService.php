<?php

namespace App\Support;

use App\Mail\OrderInvoiceMail;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

/** Emite la factura ORV-FAC en Object Storage S3 y la envía por Resend. */
class InvoiceService
{
    /**
     * @param  array<string, mixed>  $datos
     * @return string Ruta relativa del PDF en S3.
     */
    public function emitir(string $numeroFactura, array $datos, string $correo): string
    {
        $pdf = InvoicePdf::generate($datos);
        $ruta = 'invoices/'.$numeroFactura.'.pdf';

        // Usa el disco ya activo en producción (object/S3 según FILESYSTEM_DISK),
        // el mismo que resuelve MediaUrl::for. No duplicamos variables de entorno.
        Storage::disk(config('filesystems.default'))->put($ruta, $pdf, 'public');

        Mail::to($correo)->send(new OrderInvoiceMail($datos, $pdf));

        return $ruta;
    }
}
