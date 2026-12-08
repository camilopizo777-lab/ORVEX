<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

class PruneBackups extends Command
{
    protected $signature = 'orvex:backup:prune';

    protected $description = 'Elimina backups antiguos según la política de retención';

    public function handle(): int
    {
        $dias = (int) config('observability.backup_retention_days', 7);
        $directorio = storage_path('app/backups');

        if (! File::isDirectory($directorio)) {
            $this->info('No hay directorio de backups.');

            return self::SUCCESS;
        }

        $eliminados = 0;
        foreach (File::files($directorio) as $archivo) {
            if ($archivo->getMTime() < now()->subDays($dias)->getTimestamp()) {
                File::delete($archivo->getPathname());
                $eliminados++;
            }
        }

        $this->info("Backups eliminados: {$eliminados}.");

        return self::SUCCESS;
    }
}
