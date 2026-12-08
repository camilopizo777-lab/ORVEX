<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Asocia cada referencia del inventario local a una categoría propia de la tienda. */
    public function up(): void
    {
        Schema::table('store_inventory', function (Blueprint $table): void {
            $table->foreignId('store_category_id')
                ->nullable()
                ->after('product_id')
                ->constrained('store_categories')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('store_inventory', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('store_category_id');
        });
    }
};
