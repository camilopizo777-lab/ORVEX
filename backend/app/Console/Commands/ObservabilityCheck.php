<?php

namespace App\Console\Commands;

use App\Mail\SystemAlertMail;
use App\Models\ApiRequestLog;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

class ObservabilityCheck extends Command
{
    protected $signature = 'observability:check {--force : Envía una alerta de prueba aunque no haya incidencias}';

    protected $description = 'Revisa la salud del sistema y envía alertas por correo';

    public function handle(): int
    {
        $detalles = [];

        try {
            $ventana = now()->subMinutes(10);
            $totales = ApiRequestLog::where('created_at', '>=', $ventana)->count();
            $errores = ApiRequestLog::where('created_at', '>=', $ventana)
                ->where('status', '>=', 500)->count();
            $tasa = $totales ? round(($errores / $totales) * 100, 1) : 0;
            $umbral = (float) config('observability.error_rate', 5);

            if ($tasa >= $umbral && $totales >= 10) {
                $detalles[] = "Tasa de errores 5xx: {$tasa}% (umbral {$umbral}%) en los últimos 10 minutos.";
            }

            $fallidos = DB::table('failed_jobs')->count();
            if ($fallidos > 0) {
                $detalles[] = "Hay {$fallidos} trabajos fallidos pendientes de revisión.";
            }

            $ruta = storage_path('app');
            $libre = @disk_free_space($ruta);
            $total = @disk_total_space($ruta);
            if ($libre && $total && ($libre / $total) < 0.1) {
                $detalles[] = 'Espacio en disco inferior al 10%.';
            }
        } catch (\Throwable $e) {
            $detalles[] = 'No fue posible ejecutar las comprobaciones: '.substr($e->getMessage(), 0, 120);
        }

        if ($this->option('force')) {
            $detalles[] = 'Esta es una alerta de prueba solicitada manualmente.';
        }

        if (empty($detalles)) {
            $this->info('Sin incidencias.');

            return self::SUCCESS;
        }

        $destino = config('observability.alert_email') ?: config('mail.from.address');
        Mail::to($destino)->send(new SystemAlertMail(
            'ORVEX · Revisión de salud del sistema',
            $detalles
        ));

        $this->info('Alerta enviada a '.$destino);

        return self::SUCCESS;
    }
}
