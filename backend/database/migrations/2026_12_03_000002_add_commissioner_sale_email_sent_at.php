<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['orders', 'store_orders'] as $tableName) {
            Schema::table($tableName, function (Blueprint $table): void {
                $table->timestamp('commissioner_sale_email_sent_at')->nullable();
            });
        }
    }

    public function down(): void
    {
        foreach (['orders', 'store_orders'] as $tableName) {
            Schema::table($tableName, function (Blueprint $table): void {
                $table->dropColumn('commissioner_sale_email_sent_at');
            });
        }
    }
};
