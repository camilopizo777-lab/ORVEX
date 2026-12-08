<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('shipping_status', 30)->default('pendiente_despacho')->after('status');
            $table->timestamp('paid_at')->nullable()->after('shipping_status');
            $table->timestamp('shipped_at')->nullable()->after('paid_at');
            $table->timestamp('delivered_at')->nullable()->after('shipped_at');
            $table->timestamp('estimated_arrival')->nullable()->after('delivered_at');
            $table->text('destination_address')->nullable()->after('estimated_arrival');
            $table->string('destination_city', 120)->nullable()->after('destination_address');
        });

        Schema::create('order_tracking_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->string('status', 40);
            $table->string('title', 160);
            $table->text('description')->nullable();
            $table->string('location', 160)->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->timestamp('occurred_at');
            $table->timestamps();

            $table->index(['order_id', 'occurred_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_tracking_events');
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn([
                'shipping_status', 'paid_at', 'shipped_at', 'delivered_at',
                'estimated_arrival', 'destination_address', 'destination_city',
            ]);
        });
    }
};
