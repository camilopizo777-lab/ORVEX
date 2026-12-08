<?php

namespace App\Providers;

use App\Mail\ResendTransport;
use App\Models\Campaign;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Store;
use App\Models\StoreInventory;
use App\Models\StorePaymentMethod;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        RateLimiter::for('api', function (Request $request) {
            // Lecturas públicas y media: sin límite (sala de presentación con IP compartida).
            if ($request->is('api/media/*', 'api/shipping/*') || $request->is('api/products', 'api/public/*', 'api/public-stores', 'api/campaigns', 'api/stores/*')) {
                return Limit::none();
            }

            // 50 usuarios tras la misma IP necesitan margen holgado.
            return $request->user()?->id
                ? Limit::perMinute(600)->by($request->user()->id)
                : Limit::perMinute(1200)->by($request->ip());
        });

        Mail::extend('resend', fn () => new ResendTransport(
            (string) config('services.resend.key')
        ));

        $this->optimizarSqlite();
        $this->invalidarCatalogo();
    }

    /** Ajustes SQLite para 20-30 lectores/escritores concurrentes sin "database is locked". */
    private function optimizarSqlite(): void
    {
        if (config('database.default') !== 'sqlite') {
            return;
        }
        try {
            DB::statement('PRAGMA journal_mode = WAL');
            DB::statement('PRAGMA synchronous = NORMAL');
            DB::statement('PRAGMA busy_timeout = 5000');
            DB::statement('PRAGMA cache_size = -20000');
            DB::statement('PRAGMA foreign_keys = ON');
        } catch (\Throwable $e) {
            report($e);
        }
    }

    /** El catálogo público se lee desde caché: se invalida al cambiar productos/precios/inventario. */
    private function invalidarCatalogo(): void
    {
        $limpiar = function (): void {
            Cache::forget('catalogo:respuesta:publica');
            Cache::forget('public:stores:activas');
            Cache::forget('public:campaigns:activas');
            Cache::forget('public:categories:all');
        };

        foreach ([
            Product::class, ProductCategory::class, StoreInventory::class,
            Store::class, Campaign::class, StorePaymentMethod::class,
        ] as $modelo) {
            $modelo::saved($limpiar);
            $modelo::deleted($limpiar);
        }
    }
}
