<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('store_orders', function (Blueprint $table): void {
            $table->timestamp('estimated_arrival')->nullable()->after('reserved_until');
            $table->string('destination_city', 120)->nullable()->after('estimated_arrival');
        });
    }

    public function down(): void
    {
        Schema::table('store_orders', function (Blueprint $table): void {
            $table->dropColumn(['estimated_arrival', 'destination_city']);
        });
    }
};
