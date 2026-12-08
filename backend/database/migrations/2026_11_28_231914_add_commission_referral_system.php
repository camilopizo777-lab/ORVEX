<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Atribución de ventas por comisionista (dropshipping / afiliado). */
    public function up(): void
    {
        // ORVEX Principal también puede tener comisionista asignado (store_id = null).
        Schema::table('commissioner_store_assignments', function (Blueprint $table): void {
            $table->dropForeign(['store_id']);
            $table->foreignId('store_id')->nullable()->change()->constrained()->nullOnDelete();
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->string('ref_code', 24)->nullable()->unique()->after('role');
        });

        Schema::table('orders', function (Blueprint $table): void {
            $table->foreignId('commissioner_user_id')->nullable()->after('user_id')->constrained('users')->nullOnDelete();
            $table->string('ref_code', 24)->nullable()->after('commissioner_user_id');
            $table->unsignedBigInteger('commission_cents')->default(0)->after('total');
        });

        Schema::table('store_orders', function (Blueprint $table): void {
            $table->foreignId('commissioner_user_id')->nullable()->after('user_id')->constrained('users')->nullOnDelete();
            $table->string('ref_code', 24)->nullable()->after('commissioner_user_id');
            // store_orders.commission_cents ya existe (migration 2026_11_28_172202).
        });

        Schema::create('commissions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('commissioner_user_id')->constrained('users')->cascadeOnDelete();
            $table->morphs('order');
            $table->unsignedBigInteger('sale_cents');
            $table->unsignedBigInteger('commission_cents');
            $table->unsignedSmallInteger('rate_percent')->default(5);
            $table->string('status', 20)->default('pending');
            $table->timestamps();
            $table->unique(['commissioner_user_id', 'order_type', 'order_id']);
        });

        DB::table('users')->where('role', 'commissioner')->whereNull('ref_code')->orderBy('id')->each(function ($user): void {
            DB::table('users')->where('id', $user->id)->update([
                'ref_code' => 'ORV-'.strtoupper(substr(bin2hex(random_bytes(3)), 0, 6)),
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('commissions');
        foreach (['orders', 'store_orders'] as $tabla) {
            Schema::table($tabla, function (Blueprint $table): void {
                $table->dropColumn(['commissioner_user_id', 'ref_code', 'commission_cents']);
            });
        }
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('ref_code');
        });
        Schema::table('commissioner_store_assignments', function (Blueprint $table): void {
            $table->dropForeign(['store_id']);
            $table->foreignId('store_id')->nullable(false)->change()->constrained();
        });
    }
};
