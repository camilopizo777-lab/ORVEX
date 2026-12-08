<?php

namespace App\Support;

use App\Models\Store;
use Illuminate\Http\Request;

/** Resuelve la tienda activa propiedad del cliente B2B autenticado. */
trait OwnsStore
{
    protected function ownedStore(Request $request): Store
    {
        $store = Store::query()
            ->where('owner_user_id', $request->user()->id)
            ->where('status', 'active')
            ->first();

        abort_unless($store, 404, 'La cuenta todavía no tiene una tienda activa.');

        return $store;
    }
}
