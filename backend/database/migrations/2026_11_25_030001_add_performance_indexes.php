<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Índices para las consultas más frecuentes (P95 < 500 ms con 12 VUs). */
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table): void {
            $table->index(['is_published', 'id'], 'products_published_id_idx');
        });

        Schema::table('store_inventory', function (Blueprint $table): void {
            $table->index(['store_id', 'product_id'], 'store_inventory_store_product_idx');
        });

        Schema::table('stock_reservations', function (Blueprint $table): void {
            $table->index(['product_id', 'expires_at'], 'stock_reservations_product_expiry_idx');
        });

        Schema::table('orders', function (Blueprint $table): void {
            $table->index(['user_id', 'created_at'], 'orders_user_created_idx');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->dropIndex('orders_user_created_idx');
        });
        Schema::table('stock_reservations', function (Blueprint $table): void {
            $table->dropIndex('stock_reservations_product_expiry_idx');
        });
        Schema::table('store_inventory', function (Blueprint $table): void {
            $table->dropIndex('store_inventory_store_product_idx');
        });
        Schema::table('products', function (Blueprint $table): void {
            $table->dropIndex('products_published_id_idx');
        });
    }
};
