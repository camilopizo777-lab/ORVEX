<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Wompi real para compras B2C en subtiendas + trazabilidad de pago y comisión. */
    public function up(): void
    {
        Schema::table('store_orders', function (Blueprint $table): void {
            $table->string('wompi_reference', 120)->nullable()->unique()->after('total');
            $table->string('wompi_transaction_id', 120)->nullable()->after('wompi_reference');
            $table->string('payment_method_type', 40)->nullable()->after('payment_method');
            $table->timestamp('paid_at')->nullable()->after('payment_status');
            $table->unsignedBigInteger('commission_cents')->default(0)->after('total');
        });
    }

    public function down(): void
    {
        Schema::table('store_orders', function (Blueprint $table): void {
            $table->dropColumn(['wompi_reference', 'wompi_transaction_id', 'payment_method_type', 'paid_at', 'commission_cents']);
        });
    }
};
