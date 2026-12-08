<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stores', function (Blueprint $table): void {
            $table->string('business_stage')->nullable();
            $table->string('tax_id', 80)->nullable();
            $table->string('whatsapp', 40)->nullable();
            $table->string('city', 120)->nullable();
            $table->string('country', 80)->nullable();
            $table->json('sales_channels')->nullable();
            $table->string('monthly_volume', 40)->nullable();
            $table->string('social_url', 2048)->nullable();
            $table->text('business_description')->nullable();
            $table->string('approval_status', 20)->default('approved');
            $table->text('rejection_reason')->nullable();
        });

        Schema::create('store_comisionistas', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('store_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('email')->index();
            $table->decimal('commission_rate', 5, 2);
            $table->string('referral_code', 32);
            $table->string('invite_token', 96)->unique();
            $table->string('status', 20)->default('pending');
            $table->timestamp('invited_at')->nullable();
            $table->timestamp('accepted_at')->nullable();
            $table->timestamps();
            $table->unique(['store_id', 'referral_code']);
            $table->unique(['store_id', 'user_id']);
            $table->index(['store_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('store_comisionistas');

        Schema::table('stores', function (Blueprint $table): void {
            $table->dropColumn([
                'business_stage', 'tax_id', 'whatsapp', 'city', 'country',
                'sales_channels', 'monthly_volume', 'social_url', 'business_description',
                'approval_status', 'rejection_reason',
            ]);
        });
    }
};
