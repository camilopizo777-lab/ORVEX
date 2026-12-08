<?php

namespace App\Services;

use App\Mail\AdminActivityAlertMail;
use Illuminate\Support\Facades\Mail;

/** Envío protegido de alertas al correo administrador principal de ORVEX. */
class AdminAlertService
{
    /**
     * @param  array<string, string>  $detalles
     */
    public function enviar(string $tipo, string $referencia, array $detalles = []): void
    {
        $destino = config('mail.admin_address');
        if (! $destino) {
            return;
        }

        try {
            Mail::to($destino)->send(new AdminActivityAlertMail($tipo, $referencia, $detalles));
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
