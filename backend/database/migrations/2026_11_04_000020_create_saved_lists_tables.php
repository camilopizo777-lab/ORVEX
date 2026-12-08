<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('saved_lists', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 120);
            $table->timestamps();
            $table->unique(['user_id', 'name'], 'saved_lists_user_name_unique');
        });

        Schema::create('saved_list_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('saved_list_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('quantity')->default(1);
            $table->timestamps();
            $table->unique(['saved_list_id', 'product_id'], 'saved_list_items_product_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('saved_list_items');
        Schema::dropIfExists('saved_lists');
    }
};
