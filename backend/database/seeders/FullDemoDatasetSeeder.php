<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Dataset de laboratorio para estudio: llena TODAS las tablas del dominio ORVEX
 * con datos coherentes y relacionados. NUNCA se ejecuta fuera de local/testing.
 *
 * Uso:
 *   DB_CONNECTION=pgsql ... php artisan db:seed --class=FullDemoDatasetSeeder
 */
class FullDemoDatasetSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        $now = now();

        $admin = DB::table('users')->where('role', 'admin')->first();
        $customer = DB::table('users')->where('email', 'cliente@orvex.com')->first();
        $commissioner = DB::table('users')->where('role', 'commissioner')->first();
        $store = DB::table('stores')->first();
        $categories = DB::table('product_categories')->orderBy('id')->get();
        $products = DB::table('products')->where('is_published', true)->orderBy('id')->limit(12)->get();

        if (! $admin || ! $customer || ! $store || $products->isEmpty()) {
            $this->command?->warn('Faltan datos base. Ejecuta primero DatabaseSeeder.');

            return;
        }

        $this->resetDomainData($store->id);

        // --- Campañas (5, apuntando a categorías reales) ---
        foreach ($categories as $i => $category) {
            DB::table('campaigns')->insert([
                'internal_name' => 'lab-camp-'.($i + 1),
                'title' => strtoupper('Campaña '.$category->name),
                'subtitle' => 'Selección mayorista de laboratorio',
                'description' => 'Datos de demostración para estudio del proyecto ORVEX.',
                'image_url' => null,
                'image_alt' => $category->name,
                'button_text' => 'Explorar',
                'destination_type' => 'category',
                'destination_url' => null,
                'product_category_id' => $category->id,
                'starts_at' => $now->copy()->subDays(5),
                'ends_at' => $now->copy()->addDays(25),
                'status' => 'published',
                'position' => $i,
                'created_by' => $admin->id,
                'updated_by' => $admin->id,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        // --- Métodos de pago manuales de la tienda ---
        DB::table('store_payment_methods')->insert([
            'store_id' => $store->id,
            'country' => 'Colombia',
            'method' => 'bank_transfer',
            'label' => 'Transferencia Bancolombia (lab)',
            'instructions' => 'Transferir a la cuenta de demostración y enviar el comprobante al dueño.',
            'enabled' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
        DB::table('store_payment_methods')->insert([
            'store_id' => $store->id,
            'country' => 'Colombia',
            'method' => 'bank_deposit',
            'label' => 'Depósito bancario (lab)',
            'instructions' => 'Depositar en efectivo y reportar el número de consignación.',
            'enabled' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        // --- Inventario de la tienda + movimientos ---
        $inventoryIds = [];
        foreach ($products as $i => $product) {
            $stock = 18 + $i * 3;
            $retail = (int) ($product->base_price_cop * 1.25);
            $inventoryId = DB::table('store_inventory')->insertGetId([
                'store_id' => $store->id,
                'product_id' => $product->id,
                'stock' => $stock,
                'image_path' => null,
                'retail_prices' => json_encode([
                    'Colombia' => $retail,
                    'Venezuela' => null,
                    'Ecuador' => null,
                    'Panamá' => null,
                ]),
                'created_at' => $now,
                'updated_at' => $now,
            ]);
            $inventoryIds[$product->id] = $inventoryId;

            DB::table('store_inventory_movements')->insert([
                'store_id' => $store->id,
                'store_inventory_id' => $inventoryId,
                'product_id' => $product->id,
                'user_id' => $admin->id,
                'order_id' => null,
                'store_order_id' => null,
                'type' => 'purchase',
                'quantity_change' => $stock,
                'stock_before' => 0,
                'stock_after' => $stock,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        // --- Pedidos mayoristas B2B (confirmado / pendiente / rechazado) ---
        $confirmedOrderId = null;
        $statuses = [
            ['confirmed', 'approved', 'Transferencia Bancolombia (lab)'],
            ['pending', 'pending', 'Depósito bancario (lab)'],
            ['rejected', 'not_received', 'Transferencia Bancolombia (lab)'],
        ];

        foreach ($statuses as $index => [$status, $paymentStatus, $methodLabel]) {
            $items = $products->slice($index * 2, 2);
            $total = 0;
            foreach ($items as $product) {
                $total += (int) $product->base_price_cop * 2;
            }

            $orderId = DB::table('orders')->insertGetId([
                'number' => 'ORV-LAB-'.date('Ymd').'-'.str_pad((string) ($index + 1), 6, '0', STR_PAD_LEFT),
                'user_id' => $customer->id,
                'status' => $status,
                'country' => 'Colombia',
                'currency' => 'COP',
                'total' => $total,
                'payment_method_label' => $methodLabel,
                'payment_status' => $paymentStatus,
                'wompi_reference' => null,
                'wompi_transaction_id' => null,
                'reviewed_by' => $status === 'pending' ? null : $admin->id,
                'reviewed_at' => $status === 'pending' ? null : $now,
                'confirmed_at' => $status === 'confirmed' ? $now : null,
                'created_at' => $now->copy()->subDays(6 - $index),
                'updated_at' => $now,
            ]);

            foreach ($items as $product) {
                $unit = (int) $product->base_price_cop;
                DB::table('order_items')->insert([
                    'order_id' => $orderId,
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'product_reference' => $product->reference,
                    'quantity' => 2,
                    'unit_price' => $unit,
                    'subtotal' => $unit * 2,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

                if ($status === 'confirmed') {
                    $stockBefore = (int) $product->stock;
                    DB::table('product_stock_movements')->insert([
                        'product_id' => $product->id,
                        'user_id' => $admin->id,
                        'order_id' => $orderId,
                        'type' => 'sale',
                        'quantity_change' => -2,
                        'stock_before' => $stockBefore,
                        'stock_after' => $stockBefore - 2,
                        'reason' => 'Venta mayorista confirmada (lab)',
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                    DB::table('products')->where('id', $product->id)->update([
                        'stock' => $stockBefore - 2,
                        'updated_at' => $now,
                    ]);
                }
            }

            if ($status === 'confirmed') {
                $confirmedOrderId = $orderId;
                DB::table('receipts')->insert([
                    'order_id' => $orderId,
                    'number' => 'ORV-REC-LAB-'.str_pad((string) $orderId, 6, '0', STR_PAD_LEFT),
                    'snapshot' => json_encode([
                        'document_type' => 'Comprobante comercial de compra B2B',
                        'receipt_number' => 'ORV-REC-LAB-'.$orderId,
                        'order_number' => 'ORV-LAB-'.$orderId,
                        'issued_at' => $now->toIso8601String(),
                        'status' => 'confirmed',
                        'payment_status' => 'approved',
                        'payment_method' => $methodLabel,
                        'seller' => ['name' => 'ORVEX Marketplace B2B'],
                        'buyer' => ['name' => $customer->name, 'email' => $customer->email, 'country' => 'Colombia'],
                        'currency' => 'COP',
                        'subtotal' => $total,
                        'discount_total' => 0,
                        'tax_total' => null,
                        'total' => $total,
                        'items' => $items->map(fn ($p) => [
                            'name' => $p->name,
                            'reference' => $p->reference,
                            'quantity' => 2,
                            'unit_price' => (int) $p->base_price_cop,
                            'subtotal' => (int) $p->base_price_cop * 2,
                        ])->values()->all(),
                        'legal_notice' => 'Comprobante comercial. No es factura electrónica.',
                    ]),
                    'issued_at' => $now,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

                DB::table('product_price_history')->insert([
                    'product_id' => $items->first()->id,
                    'user_id' => $admin->id,
                    'country' => 'Colombia',
                    'currency' => 'COP',
                    'old_price' => null,
                    'new_price' => (int) $items->first()->base_price_cop,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }

        // --- Pedidos de la tienda del cliente (públicos) ---
        $storeStatuses = [
            ['confirmed', 'verified_manually'],
            ['pending', 'pending'],
            ['rejected', 'not_received'],
        ];
        foreach ($storeStatuses as $index => [$status, $paymentStatus]) {
            $pairs = $products->slice(6 + $index * 2, 2);
            $subtotal = 0;
            foreach ($pairs as $product) {
                $retail = json_decode($inventoryIds ? DB::table('store_inventory')->where('id', $inventoryIds[$product->id])->value('retail_prices') : '{}', true);
                $subtotal += (int) ($retail['Colombia'] ?? $product->base_price_cop);
            }

            $storeOrderId = DB::table('store_orders')->insertGetId([
                'store_id' => $store->id,
                'number' => 'ST-LAB-'.date('Ymd').'-'.str_pad((string) ($index + 1), 6, '0', STR_PAD_LEFT),
                'status' => $status,
                'payment_status' => $paymentStatus,
                'country' => 'Colombia',
                'currency' => 'COP',
                'payment_method' => 'bank_transfer',
                'payment_method_label' => 'Transferencia Bancolombia (lab)',
                'payment_instructions' => 'Transferir y enviar comprobante al dueño de la tienda.',
                'customer_name' => 'Cliente Final Lab '.($index + 1),
                'customer_email' => 'cliente'.($index + 1).'@ejemplo.com',
                'customer_phone' => '+57300000000'.$index,
                'shipping_address' => json_encode([
                    'line1' => 'Calle 10 # 20-30',
                    'line2' => null,
                    'city' => 'Bogotá',
                    'region' => 'Cundinamarca',
                    'postal_code' => '110010',
                ]),
                'subtotal' => $subtotal,
                'total' => $subtotal,
                'reviewed_by' => $status === 'pending' ? null : $customer->id,
                'reviewed_at' => $status === 'pending' ? null : $now,
                'confirmed_at' => $status === 'confirmed' ? $now : null,
                'created_at' => $now->copy()->subDays(3 - $index),
                'updated_at' => $now,
            ]);

            foreach ($pairs as $product) {
                $retail = json_decode(DB::table('store_inventory')->where('id', $inventoryIds[$product->id])->value('retail_prices'), true);
                $unit = (int) ($retail['Colombia'] ?? $product->base_price_cop);
                DB::table('store_order_items')->insert([
                    'store_order_id' => $storeOrderId,
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'product_reference' => $product->reference,
                    'quantity' => 1,
                    'unit_price' => $unit,
                    'subtotal' => $unit,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

                $inv = DB::table('store_inventory')->where('id', $inventoryIds[$product->id])->first();
                $type = $status === 'rejected' ? 'order_released' : 'order_reserved';
                $change = $status === 'rejected' ? 1 : -1;
                DB::table('store_inventory_movements')->insert([
                    'store_id' => $store->id,
                    'store_inventory_id' => $inv->id,
                    'product_id' => $product->id,
                    'user_id' => $customer->id,
                    'order_id' => null,
                    'store_order_id' => $storeOrderId,
                    'type' => $type,
                    'quantity_change' => $change,
                    'stock_before' => (int) $inv->stock,
                    'stock_after' => (int) $inv->stock + $change,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                DB::table('store_inventory')->where('id', $inv->id)->update([
                    'stock' => (int) $inv->stock + $change,
                    'updated_at' => $now,
                ]);
            }
        }

        // --- Cotizaciones ---
        foreach ([['quoted', 'Cotizada'], ['accepted', 'Aceptada']] as $index => [$status, $label]) {
            $quoteItems = $products->slice(9 + $index * 2, 2);
            $total = 0;
            foreach ($quoteItems as $product) {
                $total += (int) $product->base_price_cop * 5;
            }
            $quoteId = DB::table('quote_requests')->insertGetId([
                'number' => 'COT-LAB-'.date('Ymd').'-'.str_pad((string) ($index + 1), 6, '0', STR_PAD_LEFT),
                'user_id' => $customer->id,
                'status' => $status,
                'country' => 'Colombia',
                'currency' => 'COP',
                'customer_note' => 'Solicitud de laboratorio para estudio.',
                'admin_note' => $status === 'quoted' ? 'Cotización enviada.' : 'Cotización aceptada por el cliente.',
                'total' => $total,
                'valid_until' => $now->copy()->addDays(10)->toDateString(),
                'reviewed_by' => $admin->id,
                'reviewed_at' => $now,
                'created_at' => $now->copy()->subDays(4 - $index),
                'updated_at' => $now,
            ]);
            foreach ($quoteItems as $product) {
                $unit = (int) $product->base_price_cop;
                DB::table('quote_request_items')->insert([
                    'quote_request_id' => $quoteId,
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'product_reference' => $product->reference,
                    'quantity' => 5,
                    'unit_price' => $unit,
                    'subtotal' => $unit * 5,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }

        // --- Devolución sobre pedido confirmado ---
        if ($confirmedOrderId) {
            DB::table('return_requests')->insert([
                'order_id' => $confirmedOrderId,
                'user_id' => $customer->id,
                'status' => 'pending',
                'reason' => 'Producto defectuoso',
                'description' => 'Una unidad presenta falla de costura (laboratorio).',
                'admin_note' => null,
                'reviewed_by' => null,
                'reviewed_at' => null,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        // --- Lista guardada ---
        $listId = DB::table('saved_lists')->insertGetId([
            'user_id' => $customer->id,
            'name' => 'Reposición frecuente (lab)',
            'created_at' => $now,
            'updated_at' => $now,
        ]);
        foreach ($products->slice(0, 3) as $product) {
            DB::table('saved_list_items')->insert([
                'saved_list_id' => $listId,
                'product_id' => $product->id,
                'quantity' => 4,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        // --- Notificaciones ---
        foreach (['quote_created', 'quote_updated', 'return_created', 'order_confirmed', 'campaign_published'] as $i => $type) {
            DB::table('user_activity_notifications')->insert([
                'user_id' => $customer->id,
                'type' => $type,
                'title' => 'Actividad de laboratorio '.($i + 1),
                'body' => 'Registro generado para estudio del proyecto ORVEX.',
                'data' => json_encode(['source' => 'FullDemoDatasetSeeder']),
                'read_at' => $i === 4 ? null : $now,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        // --- Tokens de ejemplo (solo para ver la tabla con datos) ---
        foreach ([$admin->id, $customer->id, $commissioner->id] as $i => $userId) {
            DB::table('personal_access_tokens')->insert([
                'tokenable_type' => 'App\\Models\\User',
                'tokenable_id' => $userId,
                'name' => 'orvex-web',
                'token' => hash('sha256', 'lab-token-'.($i + 1).'-'.Str::random(40)),
                'abilities' => json_encode(['*']),
                'last_used_at' => $now,
                'expires_at' => $now->copy()->addDay(),
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        $this->command?->info('Dataset de laboratorio cargado correctamente.');
    }

    private function resetDomainData(int $storeId): void
    {
        $tables = [
            'receipts', 'order_items', 'orders', 'product_stock_movements',
            'product_price_history', 'store_order_items', 'store_orders',
            'store_inventory_movements', 'store_inventory',
            'quote_request_items', 'quote_requests', 'return_requests',
            'saved_list_items', 'saved_lists', 'user_activity_notifications',
            'campaigns', 'personal_access_tokens',
        ];

        foreach ($tables as $table) {
            DB::table($table)->delete();
        }

        DB::table('store_payment_methods')->where('store_id', $storeId)->delete();
    }
}
