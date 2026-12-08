<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('brand')->nullable()->after('name');
            $table->string('style')->nullable()->after('brand');
            $table->unsignedSmallInteger('lot_size')->nullable()->after('style');
            $table->index(['brand', 'style']);
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropIndex(['brand', 'style']);
            $table->dropColumn(['brand', 'style', 'lot_size']);
        });
    }
};
