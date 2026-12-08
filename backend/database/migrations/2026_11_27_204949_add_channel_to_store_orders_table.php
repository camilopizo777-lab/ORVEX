<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Origen del pedido storefront: web o app móvil B2C. */
    public function up(): void
    {
        Schema::table('store_orders', function (Blueprint $table): void {
            $table->string('channel', 20)->default('web')->after('currency');
        });
    }

    public function down(): void
    {
        Schema::table('store_orders', function (Blueprint $table): void {
            $table->dropColumn('channel');
        });
    }
};
