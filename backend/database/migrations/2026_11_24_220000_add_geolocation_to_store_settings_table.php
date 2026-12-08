<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Ubicación física y radio de cobertura de la tienda B2B en el mapa de envíos. */
    public function up(): void
    {
        Schema::table('store_settings', function (Blueprint $table): void {
            $table->decimal('latitude', 10, 7)->nullable()->after('hero_subtitle');
            $table->decimal('longitude', 10, 7)->nullable()->after('latitude');
            $table->unsignedSmallInteger('coverage_radius_km')->default(25)->after('longitude');
        });
    }

    public function down(): void
    {
        Schema::table('store_settings', function (Blueprint $table): void {
            $table->dropColumn(['latitude', 'longitude', 'coverage_radius_km']);
        });
    }
};
