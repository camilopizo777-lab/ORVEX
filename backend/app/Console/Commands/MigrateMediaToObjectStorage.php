<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;

class MigrateMediaToObjectStorage extends Command
{
    protected $signature = 'media:migrate {--disk=object : Disk destino} {--dry-run : Solo listar archivos sin subirlos}';

    protected $description = 'Migra archivos multimedia locales al Object Storage sin borrar los originales';

    public function handle(): int
    {
        $disk = (string) $this->option('disk');
        $dryRun = (bool) $this->option('dry-run');

        $sources = [
            base_path('../frontend/public/media') => '',
            storage_path('app/public') => '',
        ];

        $report = ['disk' => $disk, 'dry_run' => $dryRun, 'uploaded' => [], 'skipped' => [], 'failed' => []];
        $total = 0;

        foreach ($sources as $source => $prefix) {
            if (! File::isDirectory($source)) {
                $this->warn("Directorio no encontrado: {$source}");
                continue;
            }

            foreach (File::allFiles($source) as $file) {
                $total++;
                $relative = str_replace('\\', '/', $file->getRelativePathname());
                if (str_starts_with($relative, '.')) {
                    continue;
                }

                $key = ltrim($prefix.'/'.$relative, '/');

                if ($dryRun) {
                    $report['skipped'][] = ['key' => $key, 'reason' => 'dry-run'];
                    continue;
                }

                try {
                    $target = Storage::disk($disk);
                    if ($target->exists($key) && $target->size($key) === $file->getSize()) {
                        $report['skipped'][] = ['key' => $key, 'reason' => 'ya existe'];
                        continue;
                    }

                    $stream = fopen($file->getRealPath(), 'rb');
                    $target->put($key, $stream, 'public');
                    if (is_resource($stream)) {
                        fclose($stream);
                    }

                    if (! $target->exists($key)) {
                        throw new \RuntimeException('El objeto no existe tras la carga');
                    }

                    $report['uploaded'][] = ['key' => $key, 'bytes' => $file->getSize()];
                    $this->line("OK  {$key}");
                } catch (\Throwable $e) {
                    $report['failed'][] = ['key' => $key, 'error' => $e->getMessage()];
                    $this->error("ERR {$key}: ".$e->getMessage());
                }
            }
        }

        $path = storage_path('app/media-migration-report.json');
        File::put($path, json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));

        $this->info(sprintf(
            'Total=%d Subidos=%d Omitidos=%d Fallidos=%d Reporte=%s',
            $total,
            count($report['uploaded']),
            count($report['skipped']),
            count($report['failed']),
            $path,
        ));

        return count($report['failed']) > 0 ? self::FAILURE : self::SUCCESS;
    }
}
