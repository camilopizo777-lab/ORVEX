<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReceiptController extends Controller
{
    public function showBuyer(Request $request, Order $order): JsonResponse
    {
        abort_unless($order->user_id === $request->user()->id, 404);

        return $this->receiptResponse($order);
    }

    public function showAdmin(Order $order): JsonResponse
    {
        return $this->receiptResponse($order);
    }

    private function receiptResponse(Order $order): JsonResponse
    {
        $receipt = $order->receipt;
        abort_unless($receipt, 404, 'El comprobante estará disponible después de confirmar el pedido.');

        $snapshot = is_array($receipt->snapshot) ? $receipt->snapshot : [];
        $snapshot['pdf_url'] = $receipt->invoice_url;

        return response()->json([
            'receipt' => [
                'number' => $receipt->number,
                'issued_at' => $receipt->issued_at,
                'pdf_url' => $receipt->invoice_url,
                'snapshot' => $snapshot,
            ],
        ]);
    }
}
