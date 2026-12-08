<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Índices de filtrado frecuente (idempotentes: solo si no existen). */
    public function up(): void
    {
        $indices = [
            'stores' => [
                ['columns' => ['status', 'slug'], 'name' => 'stores_status_slug_idx'],
            ],
            'products' => [
                ['columns' => ['is_published', 'product_category_id'], 'name' => 'products_published_category_idx'],
            ],
            'orders' => [
                ['columns' => ['commissioner_user_id', 'status'], 'name' => 'orders_commissioner_status_idx'],
            ],
            'store_orders' => [
                ['columns' => ['store_id', 'status'], 'name' => 'store_orders_store_status_idx'],
            ],
        ];

        foreach ($indices as $tabla => $definiciones) {
            if (! Schema::hasTable($tabla)) {
                continue;
            }
            foreach ($definiciones as $indice) {
                if (Schema::hasIndex($tabla, $indice['columns'], $indice['name'])) {
                    continue;
                }
                Schema::table($tabla, function (Blueprint $table) use ($indice): void {
                    $table->index($indice['columns'], $indice['name']);
                });
            }
        }
    }

    public function down(): void
    {
        foreach ([
            'stores' => 'stores_status_slug_idx',
            'products' => 'products_published_category_idx',
            'orders' => 'orders_commissioner_status_idx',
            'store_orders' => 'store_orders_store_status_idx',
        ] as $tabla => $nombre) {
            if (Schema::hasTable($tabla) && Schema::hasIndex($tabla, [], $nombre)) {
                Schema::table($tabla, fn (Blueprint $table) => $table->dropIndex($nombre));
            }
        }
    }
};
