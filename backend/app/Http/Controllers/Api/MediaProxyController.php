<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;

class MediaProxyController extends Controller
{
    public function show(string $path): RedirectResponse
    {
        $path = urldecode($path);

        if (str_contains($path, '..') || str_starts_with($path, '/')) {
            abort(404);
        }

        $disk = Storage::disk('object');
        if (! $disk->exists($path)) {
            abort(404);
        }

        return redirect()->away(
            $disk->temporaryUrl($path, now()->addMinutes(15))
        );
    }
}
