<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Evita pedidos duplicados ante reintentos del cliente (Idempotency-Key). */
    public function up(): void
    {
        Schema::create('idempotency_keys', function (Blueprint $table): void {
            $table->id();
            $table->string('key', 120)->unique();
            $table->string('endpoint', 120);
            $table->unsignedBigInteger('user_id')->nullable();
            $table->json('response_body');
            $table->unsignedSmallInteger('response_status');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('idempotency_keys');
    }
};
