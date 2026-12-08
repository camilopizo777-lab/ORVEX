<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;
use ZipArchive;

class CreateBackup extends Command
{
    protected $signature = 'orvex:backup';

    protected $description = 'Crea un backup cifrado-local de la base de datos y la clave de la app';

    public function handle(): int
    {
        $directorio = storage_path('app/backups');
        if (! is_dir($directorio)) {
            mkdir($directorio, 0775, true);
        }

        $nombre = 'orvex-'.now()->format('Y-m-d-His').'.zip';
        $ruta = $directorio.'/'.$nombre;
        $zip = new ZipArchive();

        if ($zip->open($ruta, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            $this->error('No fue posible crear el archivo de backup.');

            return self::FAILURE;
        }

        $base = database_path('database.sqlite');
        if (is_file($base)) {
            $zip->addFile($base, 'database.sqlite');
        }

        $clave = storage_path('app/db/app.key');
        if (is_file($clave)) {
            $zip->addFile($clave, 'app.key');
        }

        $zip->addFromString('README.txt', "Backup ORVEX generado el ".now()->toIso8601String()."\n");
        $zip->close();

        $this->info('Backup creado: '.$nombre);

        $this->call('orvex:backup:prune');

        return self::SUCCESS;
    }
}
