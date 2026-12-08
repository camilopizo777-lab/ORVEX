<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Asocia el pedido B2C de una tienda con el cliente ordinario logueado. */
    public function up(): void
    {
        Schema::table('store_orders', function (Blueprint $table): void {
            $table->foreignId('user_id')->nullable()->after('store_id')->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('store_orders', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('user_id');
        });
    }
};
