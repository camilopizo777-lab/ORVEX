<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Identidad visual aislada de cada tienda B2B (logo, colores y textos).
     * No afecta al branding global ORVEX (site_settings).
     */
    public function up(): void
    {
        Schema::create('store_settings', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('store_id')->unique()->constrained('stores')->cascadeOnDelete();
            $table->string('brand_name', 120)->nullable();
            $table->string('brand_suffix', 60)->nullable();
            $table->string('tagline', 180)->nullable();
            $table->string('logo_path')->nullable();
            $table->string('primary_color', 20)->default('#D4AF37');
            $table->string('accent_color', 20)->default('#16202E');
            $table->string('hero_title', 180)->nullable();
            $table->text('hero_subtitle')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('store_settings');
    }
};
