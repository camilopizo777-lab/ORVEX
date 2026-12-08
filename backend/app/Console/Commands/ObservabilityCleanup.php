<?php

namespace App\Console\Commands;

use App\Models\ActivityLog;
use App\Models\ApiRequestLog;
use Illuminate\Console\Command;

class ObservabilityCleanup extends Command
{
    protected $signature = 'observability:cleanup';

    protected $description = 'Elimina trazas y auditorías antiguas';

    public function handle(): int
    {
        $dias = (int) config('observability.retention_days', 7);
        $limite = now()->subDays($dias);

        $trazas = ApiRequestLog::where('created_at', '<', $limite)->delete();
        $auditorias = ActivityLog::where('created_at', '<', $limite)->delete();

        $this->info("Trazas eliminadas: {$trazas}. Auditorías eliminadas: {$auditorias}.");

        return self::SUCCESS;
    }
}
