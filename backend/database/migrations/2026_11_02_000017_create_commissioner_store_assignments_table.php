<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('must_change_password')->default(false);
        });

        Schema::create('commissioner_store_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('commissioner_user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->foreignId('store_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->index('store_id');
        });

        DB::table('commissioner_store_assignments')->insertUsing(
            ['commissioner_user_id', 'store_id', 'created_at', 'updated_at'],
            DB::table('users')
                ->where('role', 'commissioner')
                ->whereNotNull('store_id')
                ->selectRaw('id, store_id, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP'),
        );
        DB::table('users')
            ->where('role', 'commissioner')
            ->update(['must_change_password' => true]);
    }

    public function down(): void
    {
        Schema::dropIfExists('commissioner_store_assignments');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('must_change_password');
        });
    }
};
