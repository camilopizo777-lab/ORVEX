<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('product_volume_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->string('country', 80);
            $table->unsignedInteger('minimum_quantity');
            $table->unsignedBigInteger('unit_price');
            $table->timestamps();
            $table->unique(['product_id', 'country', 'minimum_quantity'], 'product_volume_prices_tier_unique');
            $table->index(['country', 'minimum_quantity']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('product_volume_prices');
    }
};
