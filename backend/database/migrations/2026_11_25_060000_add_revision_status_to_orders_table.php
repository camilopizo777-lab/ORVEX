<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Estado de revisión ORVEX, paralelo a status/shipping_status (no rompe flujos existentes). */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->string('revision_status', 32)->default('pendiente_revision')->after('status');
            $table->index(['revision_status', 'status'], 'orders_revision_status_idx');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->dropIndex('orders_revision_status_idx');
            $table->dropColumn('revision_status');
        });
    }
};
