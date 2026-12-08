<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\ApiRequestLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

class ObservabilityController extends Controller
{
    public function show(): JsonResponse
    {
        $desde = now()->subHour();

        $logs = ApiRequestLog::where('created_at', '>=', $desde)->get();
        $total = $logs->count();
        $errores = $logs->where('status', '>=', 500)->count();
        $duraciones = $logs->pluck('duration_ms')->sort()->values();
        $promedio = $total ? (int) round($duraciones->avg()) : 0;
        $p95 = $total ? (int) $duraciones->get((int) floor($duraciones->count() * 0.95) - 1, 0) : 0;

        $porEstado = $logs->groupBy('status')->map(fn ($group, $status) => [
            'status' => (int) $status,
            'cantidad' => $group->count(),
        ])->values();

        $masLentas = $logs->sortByDesc('duration_ms')->take(10)->map(fn ($log) => [
            'metodo' => $log->method,
            'ruta' => $log->route,
            'estado' => $log->status,
            'duracion_ms' => $log->duration_ms,
            'request_id' => $log->request_id,
        ])->values();

        $backups = [];
        $directorio = storage_path('app/backups');
        if (File::isDirectory($directorio)) {
            foreach (File::files($directorio) as $archivo) {
                $backups[] = [
                    'archivo' => $archivo->getFilename(),
                    'tamano_kb' => (int) round($archivo->getSize() / 1024),
                    'fecha' => date('Y-m-d H:i:s', $archivo->getMTime()),
                ];
            }
        }

        return response()->json([
            'periodo' => 'ultima_hora',
            'peticiones' => $total,
            'errores_5xx' => $errores,
            'tasa_error_pct' => $total ? round(($errores / $total) * 100, 2) : 0,
            'duracion_promedio_ms' => $promedio,
            'duracion_p95_ms' => $p95,
            'por_estado' => $porEstado,
            'rutas_mas_lentas' => $masLentas,
            'trabajos_fallidos' => DB::table('failed_jobs')->count(),
            'acciones_admin_recientes' => ActivityLog::with('user:id,name')->latest()->limit(10)
                ->get()
                ->map(fn ($log) => [
                    'usuario' => $log->user?->name,
                    'accion' => $log->action,
                    'ruta' => $log->route,
                    'fecha' => $log->created_at?->toISOString(),
                ]),
            'backups' => $backups,
        ]);
    }
}
