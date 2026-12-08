<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shipping_rates', function (Blueprint $table) {
            $table->id();
            $table->string('country', 80);
            $table->string('city', 120)->nullable();
            $table->unsignedBigInteger('shipping_cost')->default(0);
            $table->unsignedBigInteger('free_from')->default(0);
            $table->decimal('tax_rate', 5, 2)->default(0);
            $table->boolean('enabled')->default(true);
            $table->timestamps();

            $table->index(['country', 'city', 'enabled']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shipping_rates');
    }
};
