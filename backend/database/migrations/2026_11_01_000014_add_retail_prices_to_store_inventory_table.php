<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('store_inventory', function (Blueprint $table) {
            $table->json('retail_prices')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('store_inventory', function (Blueprint $table) {
            $table->dropColumn('retail_prices');
        });
    }
};
