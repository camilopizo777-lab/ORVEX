<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Datos completos de entrega para generar la guía de la transportadora. */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->string('shipping_recipient', 120)->nullable()->after('destination_city');
            $table->string('shipping_phone', 40)->nullable()->after('shipping_recipient');
            $table->string('shipping_department', 120)->nullable()->after('shipping_phone');
            $table->text('shipping_notes')->nullable()->after('shipping_department');
        });

        Schema::table('store_orders', function (Blueprint $table): void {
            $table->string('shipping_recipient', 120)->nullable()->after('shipping_address');
            $table->string('shipping_phone', 40)->nullable()->after('shipping_recipient');
            $table->string('shipping_department', 120)->nullable()->after('shipping_phone');
            $table->string('shipping_city', 120)->nullable()->after('shipping_department');
            $table->text('shipping_address_text')->nullable()->after('shipping_city');
            $table->text('shipping_notes')->nullable()->after('shipping_address_text');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->dropColumn([
                'shipping_recipient', 'shipping_phone', 'shipping_department', 'shipping_notes',
            ]);
        });

        Schema::table('store_orders', function (Blueprint $table): void {
            $table->dropColumn([
                'shipping_recipient', 'shipping_phone', 'shipping_department',
                'shipping_city', 'shipping_address_text', 'shipping_notes',
            ]);
        });
    }
};
