<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->string('payment_status', 20)->default('pending')->after('payment_method_label');
            $table->string('wompi_reference', 80)->nullable()->unique()->after('payment_status');
            $table->string('wompi_transaction_id', 100)->nullable()->index()->after('wompi_reference');
        });

        DB::table('store_payment_methods')->updateOrInsert(
            ['store_id' => null, 'country' => 'Colombia', 'method' => 'wompi'],
            [
                'label' => 'Wompi Colombia · Pago en Línea',
                'instructions' => 'Nequi, PSE, Bancolombia y tarjetas. Aprobación inmediata con firma SHA-256.',
                'enabled' => true,
                'updated_at' => now(),
                'created_at' => now(),
            ],
        );
    }

    public function down(): void
    {
        DB::table('store_payment_methods')->whereNull('store_id')->where('method', 'wompi')->delete();

        Schema::table('orders', function (Blueprint $table): void {
            $table->dropColumn(['payment_status', 'wompi_reference', 'wompi_transaction_id']);
        });
    }
};
