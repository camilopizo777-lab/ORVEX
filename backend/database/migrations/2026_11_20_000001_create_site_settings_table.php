<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_settings', function (Blueprint $table) {
            $table->id();
            $table->string('brand_name', 120)->default('ORVEX');
            $table->string('brand_suffix', 60)->default('B2B');
            $table->string('tagline', 180)->nullable();
            $table->text('description')->nullable();
            $table->string('logo_path')->nullable();
            $table->string('primary_color', 20)->default('#fbbf24');
            $table->string('accent_color', 20)->default('#16202E');
            $table->string('product_label', 80)->default('Productos');
            $table->string('category_label', 80)->default('Categorías');
            $table->string('hero_title', 180)->default('Ofertas locas de este mes');
            $table->text('hero_subtitle')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_settings');
    }
};
