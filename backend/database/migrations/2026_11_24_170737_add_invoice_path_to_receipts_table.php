<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Ruta del PDF de la factura ORV-FAC guardada en Object Storage S3. */
    public function up(): void
    {
        Schema::table('receipts', function (Blueprint $table): void {
            $table->string('invoice_path')->nullable()->after('snapshot');
        });

        Schema::table('store_orders', function (Blueprint $table): void {
            $table->string('invoice_path')->nullable()->after('tracking_token');
        });
    }

    public function down(): void
    {
        Schema::table('store_orders', function (Blueprint $table): void {
            $table->dropColumn('invoice_path');
        });
        Schema::table('receipts', function (Blueprint $table): void {
            $table->dropColumn('invoice_path');
        });
    }
};
