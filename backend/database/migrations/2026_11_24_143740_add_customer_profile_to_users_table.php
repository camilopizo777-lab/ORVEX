<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Datos de perfil del cliente ordinario, diligenciados después del login. */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('photo_path')->nullable()->after('phone');
            $table->string('address')->nullable()->after('photo_path');
            $table->string('city')->nullable()->after('address');
            $table->string('region')->nullable()->after('city');
            $table->string('postal_code')->nullable()->after('region');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn(['photo_path', 'address', 'city', 'region', 'postal_code']);
        });
    }
};
