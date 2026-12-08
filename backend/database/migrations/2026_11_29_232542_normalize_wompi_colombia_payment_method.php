<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /** Estandariza el nombre de Wompi Colombia en todas las tiendas. */
    public function up(): void
    {
        DB::table('store_payment_methods')
            ->where('country', 'Colombia')
            ->where('method', 'wompi')
            ->update([
                'label' => 'Wompi Colombia · Pago en Línea',
                'instructions' => 'Nequi, PSE, Bancolombia y tarjetas. Aprobación inmediata con firma SHA-256.',
            ]);
    }

    public function down(): void
    {
        // Los nombres anteriores no se restauran: la normalización es permanente.
    }
};
