<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/** Perfil del cliente ordinario: datos personales y foto de perfil. */
class ProfileController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json($request->user()->profilePayload());
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:40'],
            'address' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:120'],
            'region' => ['nullable', 'string', 'max:120'],
            'postal_code' => ['nullable', 'string', 'max:30'],
        ]);

        $request->user()->update($validated);

        return response()->json([
            'message' => 'Perfil actualizado.',
            'profile' => $request->user()->profilePayload(),
        ]);
    }

    public function uploadPhoto(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'photo' => ['required', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $user = $request->user();
        $file = $request->file('photo');
        $extension = $file->getClientOriginalExtension();
        $path = $file->storeAs(
            'profiles',
            'user-'.$user->id.'-'.Str::random(8).'.'.$extension,
            config('filesystems.default')
        );

        if ($user->photo_path) {
            Storage::disk(config('filesystems.default'))->delete($user->photo_path);
        }

        $user->update(['photo_path' => $path]);

        return response()->json([
            'message' => 'Foto de perfil actualizada.',
            'profile' => $user->profilePayload(),
        ]);
    }
}
