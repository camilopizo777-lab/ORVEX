<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** OTP de verificación de correo y 2FA (hash, expiración y contador de intentos). */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('email_otp_hash', 255)->nullable()->after('email_verified_at');
            $table->timestamp('email_otp_expires_at')->nullable()->after('email_otp_hash');
            $table->unsignedTinyInteger('email_otp_attempts')->default(0)->after('email_otp_expires_at');
            $table->timestamp('email_otp_sent_at')->nullable()->after('email_otp_attempts');
            $table->boolean('two_factor_forced')->default(false)->after('email_otp_sent_at');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn([
                'email_otp_hash', 'email_otp_expires_at', 'email_otp_attempts',
                'email_otp_sent_at', 'two_factor_forced',
            ]);
        });
    }
};
