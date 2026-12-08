<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('document_id', 80)->nullable()->unique();
        });

        foreach (['orders', 'store_orders'] as $tableName) {
            Schema::table($tableName, function (Blueprint $table): void {
                $table->timestamp('payment_confirmation_sent_at')->nullable();
            });
        }

        Schema::table('commissioner_store_assignments', function (Blueprint $table): void {
            $table->string('assignment_scope_key', 100)->nullable();
        });

        $scopes = [];
        foreach (DB::table('commissioner_store_assignments')->orderBy('id')->get() as $assignment) {
            $scope = $assignment->store_id === null ? 'orvex:principal' : 'store:'.$assignment->store_id;
            if (isset($scopes[$scope])) {
                DB::table('commissioner_store_assignments')->where('id', $assignment->id)->delete();
                continue;
            }
            $scopes[$scope] = true;
            DB::table('commissioner_store_assignments')
                ->where('id', $assignment->id)
                ->update(['assignment_scope_key' => $scope]);
        }

        Schema::table('commissioner_store_assignments', function (Blueprint $table): void {
            $table->unique('assignment_scope_key');
        });

        Schema::table('store_comisionistas', function (Blueprint $table): void {
            $table->unsignedBigInteger('active_store_id')->nullable()->unique();
        });
        DB::table('store_comisionistas')->update(['commission_rate' => 5]);

        $activeStores = [];
        foreach (DB::table('store_comisionistas')->where('status', 'active')->orderBy('id')->get() as $assignment) {
            if (isset($activeStores[$assignment->store_id])) {
                DB::table('store_comisionistas')->where('id', $assignment->id)->update([
                    'status' => 'revoked',
                    'active_store_id' => null,
                ]);
                continue;
            }
            $activeStores[$assignment->store_id] = true;
            DB::table('store_comisionistas')->where('id', $assignment->id)->update([
                'active_store_id' => $assignment->store_id,
            ]);
        }
    }

    public function down(): void
    {
        Schema::table('store_comisionistas', function (Blueprint $table): void {
            $table->dropUnique(['active_store_id']);
            $table->dropColumn('active_store_id');
        });

        Schema::table('commissioner_store_assignments', function (Blueprint $table): void {
            $table->dropUnique(['assignment_scope_key']);
            $table->dropColumn('assignment_scope_key');
        });

        foreach (['orders', 'store_orders'] as $tableName) {
            Schema::table($tableName, function (Blueprint $table): void {
                $table->dropColumn('payment_confirmation_sent_at');
            });
        }

        Schema::table('users', function (Blueprint $table): void {
            $table->dropUnique(['document_id']);
            $table->dropColumn('document_id');
        });
    }
};
