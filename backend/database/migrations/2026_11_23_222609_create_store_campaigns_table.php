<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Carrusel propio de cada tienda B2B, con el mismo contrato que el
     * carrusel global (campaigns) pero aislado por store_id.
     */
    public function up(): void
    {
        Schema::create('store_campaigns', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('store_id')->constrained('stores')->cascadeOnDelete();
            $table->string('internal_name');
            $table->string('title');
            $table->string('subtitle')->nullable();
            $table->text('description')->nullable();
            $table->string('image_url')->nullable();
            $table->string('image_alt')->nullable();
            $table->string('button_text')->default('Explorar');
            $table->string('destination_type')->default('category');
            $table->string('destination_url')->nullable();
            $table->foreignId('product_category_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->string('status')->default('draft');
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();

            $table->index(['store_id', 'status', 'starts_at', 'ends_at', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('store_campaigns');
    }
};
