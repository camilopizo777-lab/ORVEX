<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * AI-QA-2.0: alcance por cliente (evita colisiones de visitantes anónimos),
     * expiración y unicidad compuesta para idempotencia atómica.
     */
    public function up(): void
    {
        Schema::table('idempotency_keys', function (Blueprint $table): void {
            $table->string('scope', 64)->default('auth')->after('endpoint');
            $table->timestamp('expires_at')->nullable()->after('response_status');
            $table->dropUnique(['key']);
            $table->unique(['key', 'endpoint', 'scope'], 'idem_key_endpoint_scope_unique');
            $table->index(['expires_at'], 'idem_expiry_idx');
        });
    }

    public function down(): void
    {
        Schema::table('idempotency_keys', function (Blueprint $table): void {
            $table->dropIndex('idem_expiry_idx');
            $table->dropUnique('idem_key_endpoint_scope_unique');
            $table->unique(['key']);
            $table->dropColumn(['scope', 'expires_at']);
        });
    }
};
