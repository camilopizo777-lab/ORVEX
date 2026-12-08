<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Misma precisión que orders.total: unsignedBigInteger (unidades monetarias enteras). */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->unsignedBigInteger('credit_limit')->default(0)->after('approval_status');
            $table->unsignedBigInteger('current_debt')->default(0)->after('credit_limit');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn(['credit_limit', 'current_debt']);
        });
    }
};
