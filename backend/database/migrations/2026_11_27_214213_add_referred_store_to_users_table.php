<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Atribución persistente del cliente B2C al aliado B2B que lo refirió. */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->foreignId('referred_store_id')->nullable()->after('store_id')
                ->constrained('stores')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('referred_store_id');
        });
    }
};
