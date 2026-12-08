<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('data_deletion_requests', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->string('full_name', 180);
            $table->string('email', 254)->index();
            $table->string('request_type', 80);
            $table->text('details')->nullable();
            $table->boolean('identity_confirmed');
            $table->string('status', 30)->default('pendiente')->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('data_deletion_requests');
    }
};
