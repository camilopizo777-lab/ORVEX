<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ApiRequestLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class HealthController extends Controller
{
    public function show(): JsonResponse
    {
        $checks = [];
        $estado = 'ok';

        try {
            DB::select('select 1');
            $checks['base_de_datos'] = 'ok';
        } catch (\Throwable $e) {
            $checks['base_de_datos'] = 'error';
            $estado = 'caido';
        }

        try {
            $clave = 'health:'.bin2hex(random_bytes(4));
            Cache::put($clave, 'ok', 10);
            $checks['cache'] = Cache::get($clave) === 'ok' ? 'ok' : 'error';
            Cache::forget($clave);
        } catch (\Throwable) {
            $checks['cache'] = 'error';
            $estado = $estado === 'caido' ? 'caido' : 'degradado';
        }

        $ruta = storage_path('app');
        $checks['almacenamiento'] = is_writable($ruta) ? 'ok' : 'error';

        try {
            Storage::disk('public')->put('health/.tmp', 'ok');
            Storage::disk('public')->delete('health/.tmp');
        } catch (\Throwable) {
            $checks['almacenamiento'] = 'error';
        }

        try {
            $disk = (string) config('filesystems.default', 'public');
            if ($disk !== 'public') {
                Storage::disk($disk)->put('health/.tmp', 'ok');
                Storage::disk($disk)->delete('health/.tmp');
                $checks['almacenamiento_objeto'] = 'ok';
            }
        } catch (\Throwable) {
            $checks['almacenamiento_objeto'] = 'error';
            $estado = $estado === 'caido' ? 'caido' : 'degradado';
        }

        $libre = @disk_free_space($ruta);
        $total = @disk_total_space($ruta);
        $porcentajeLibre = ($libre && $total) ? round(($libre / $total) * 100, 1) : null;
        $checks['disco_libre_pct'] = $porcentajeLibre;
        if ($porcentajeLibre !== null && $porcentajeLibre < 10) {
            $estado = $estado === 'caido' ? 'caido' : 'degradado';
        }

        $fallidos = 0;
        try {
            $fallidos = DB::table('failed_jobs')->count();
        } catch (\Throwable) {
        }
        $checks['trabajos_fallidos'] = $fallidos;
        if ($fallidos > 0) {
            $estado = $estado === 'caido' ? 'caido' : 'degradado';
        }

        // Trabajos en cola: permite detectar acumulación antes de que falle un job.
        $pendientes = 0;
        try {
            $pendientes = DB::table('jobs')->count();
        } catch (\Throwable) {
        }
        $checks['trabajos_pendientes'] = $pendientes;
        if ($pendientes > 100) {
            $estado = $estado === 'caido' ? 'caido' : 'degradado';
        }

        $erroresRecientes = 0;
        try {
            $erroresRecientes = ApiRequestLog::where('created_at', '>=', now()->subMinutes(5))
                ->where('status', '>=', 500)->count();
        } catch (\Throwable) {
        }
        $checks['errores_5xx_5min'] = $erroresRecientes;
        if ($erroresRecientes > 0) {
            $estado = $estado === 'caido' ? 'caido' : 'degradado';
        }

        $respuesta = [
            'estado' => $estado,
            'checks' => $checks,
            'version' => '1.0',
            'verificado_en' => now()->toIso8601String(),
        ];

        return response()->json($respuesta, $estado === 'caido' ? 503 : 200);
    }
}
