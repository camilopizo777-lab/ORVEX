<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_category_id')->constrained()->restrictOnDelete();
            $table->string('name');
            $table->string('reference')->unique();
            $table->text('description');
            $table->unsignedBigInteger('base_price_cop')->nullable();
            $table->json('country_prices')->nullable();
            $table->string('image_url')->nullable();
            $table->json('technical_specs')->nullable();
            $table->json('features')->nullable();
            $table->unsignedInteger('stock')->default(0);
            $table->boolean('is_demo')->default(false);
            $table->boolean('is_published')->default(false);
            $table->timestamps();
            $table->index(['is_published', 'product_category_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};
