<?php

namespace App\Support;

use Illuminate\Support\Facades\Storage;

class MediaUrl
{
    /**
     * Resuelve la URL pública de un archivo según el disco activo.
     * Con Object Storage privado se usa el proxy firmado del backend.
     */
    public static function for(string $path): string
    {
        $disk = config('filesystems.default', 'public');

        if ($disk === 'object') {
            return '/api/media/'.ltrim($path, '/');
        }

        return Storage::disk($disk)->url($path);
    }
}
