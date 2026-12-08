<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Campos de guía 99Envíos (idempotente: solo si faltan). */
    public function up(): void
    {
        $campos = [
            'destination_dane_code' => fn (Blueprint $t) => $t->string('destination_dane_code', 8)->nullable(),
            'shipping_carrier_code' => fn (Blueprint $t) => $t->string('shipping_carrier_code', 40)->nullable(),
            'shipping_carrier' => fn (Blueprint $t) => $t->string('shipping_carrier', 120)->nullable(),
            'shipping_cost_cents' => fn (Blueprint $t) => $t->unsignedBigInteger('shipping_cost_cents')->default(0),
            'n99_quote_id' => fn (Blueprint $t) => $t->string('n99_quote_id', 120)->nullable(),
            'n99_shipment_id' => fn (Blueprint $t) => $t->string('n99_shipment_id', 120)->nullable(),
            'tracking_number' => fn (Blueprint $t) => $t->string('tracking_number', 120)->nullable()->index(),
            'shipping_label_url' => fn (Blueprint $t) => $t->text('shipping_label_url')->nullable(),
            'shipping_provider_status' => fn (Blueprint $t) => $t->string('shipping_provider_status', 40)->nullable(),
        ];

        foreach (['orders', 'store_orders'] as $tabla) {
            foreach ($campos as $nombre => $definir) {
                if (Schema::hasColumn($tabla, $nombre)) {
                    continue;
                }
                Schema::table($tabla, function (Blueprint $table) use ($definir): void {
                    $definir($table);
                });
            }
        }
    }

    public function down(): void
    {
        foreach (['orders', 'store_orders'] as $tabla) {
            Schema::table($tabla, function (Blueprint $table): void {
                foreach ([
                    'destination_dane_code', 'shipping_carrier_code', 'shipping_carrier',
                    'shipping_cost_cents', 'n99_quote_id', 'n99_shipment_id',
                    'tracking_number', 'shipping_label_url', 'shipping_provider_status',
                ] as $campo) {
                    if (Schema::hasColumn($table->getTable(), $campo)) {
                        $table->dropColumn($campo);
                    }
                }
            });
        }
    }
};
