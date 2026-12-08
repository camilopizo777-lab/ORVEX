<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('store_payment_methods', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('country', 80);
            $table->string('method', 40);
            $table->string('label', 100);
            $table->text('instructions');
            $table->boolean('enabled')->default(true);
            $table->timestamps();
            $table->index(['store_id', 'country', 'enabled']);
        });

        Schema::create('store_orders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained()->restrictOnDelete();
            $table->string('number', 40)->unique();
            $table->string('status', 20)->default('pending')->index();
            $table->string('payment_status', 20)->default('pending')->index();
            $table->string('country', 80);
            $table->string('currency', 3);
            $table->string('payment_method', 40);
            $table->string('payment_method_label', 100);
            $table->text('payment_instructions');
            $table->string('customer_name');
            $table->string('customer_email');
            $table->string('customer_phone', 40);
            $table->json('shipping_address');
            $table->unsignedBigInteger('subtotal');
            $table->unsignedBigInteger('total');
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamps();
            $table->index(['store_id', 'created_at']);
        });

        Schema::create('store_order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_order_id')->constrained('store_orders')->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->string('product_name');
            $table->string('product_reference', 80);
            $table->unsignedInteger('quantity');
            $table->unsignedBigInteger('unit_price');
            $table->unsignedBigInteger('subtotal');
            $table->timestamps();
            $table->index(['store_order_id', 'product_id']);
        });

        Schema::table('store_inventory_movements', function (Blueprint $table) {
            $table->foreignId('store_order_id')
                ->nullable()
                ->after('order_id')
                ->constrained('store_orders')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('store_inventory_movements', function (Blueprint $table) {
            $table->dropConstrainedForeignId('store_order_id');
        });

        Schema::dropIfExists('store_order_items');
        Schema::dropIfExists('store_orders');
        Schema::dropIfExists('store_payment_methods');
    }
};
