<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\ReturnRequest;
use App\Models\UserActivityNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ReturnRequestController extends Controller
{
    private const REASONS = ['Producto defectuoso', 'Producto incorrecto', 'Faltante o daño en entrega', 'Otro'];

    public function mine(Request $request): JsonResponse
    {
        return response()->json([
            'returns' => ReturnRequest::query()
                ->where('user_id', $request->user()->id)
                ->with('order:id,number,currency,total')
                ->latest()
                ->get()
                ->map(fn (ReturnRequest $return): array => $this->payload($return)),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'order_id' => ['required', 'integer', 'exists:orders,id'],
            'reason' => ['required', 'string', Rule::in(self::REASONS)],
            'description' => ['nullable', 'string', 'max:3000'],
        ]);

        $order = Order::query()->whereKey($validated['order_id'])->where('user_id', $request->user()->id)->firstOrFail();
        if ($order->status !== 'confirmed') {
            return response()->json(['message' => 'Solo puedes solicitar una devolución para un pedido confirmado.'], 422);
        }
        if (ReturnRequest::query()->where('order_id', $order->id)->whereIn('status', ['pending', 'approved'])->exists()) {
            return response()->json(['message' => 'Este pedido ya tiene una solicitud de devolución activa.'], 422);
        }

        $return = DB::transaction(function () use ($request, $validated, $order): ReturnRequest {
            $return = ReturnRequest::create([
                'order_id' => $order->id,
                'user_id' => $request->user()->id,
                'status' => 'pending',
                'reason' => $validated['reason'],
                'description' => $validated['description'] ?? null,
            ]);
            UserActivityNotification::create([
                'user_id' => $request->user()->id,
                'type' => 'return_created',
                'title' => 'Solicitud de devolución recibida',
                'body' => "Tu solicitud para {$order->number} quedó pendiente de revisión.",
                'data' => ['return_id' => $return->id, 'order_id' => $order->id],
            ]);
            return $return;
        });

        return response()->json(['return' => $this->payload($return->load('order:id,number,currency,total'))], 201);
    }

    public function adminIndex(): JsonResponse
    {
        return response()->json([
            'returns' => ReturnRequest::query()
                ->with(['order:id,number,currency,total', 'customer:id,name,email'])
                ->latest()
                ->get()
                ->map(fn (ReturnRequest $return): array => $this->payload($return)),
        ]);
    }

    public function adminUpdate(Request $request, ReturnRequest $return): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(['approved', 'rejected', 'completed'])],
            'admin_note' => ['nullable', 'string', 'max:3000'],
        ]);

        DB::transaction(function () use ($request, $return, $validated): void {
            $return->update([
                'status' => $validated['status'],
                'admin_note' => $validated['admin_note'] ?? null,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]);
            UserActivityNotification::create([
                'user_id' => $return->user_id,
                'type' => 'return_updated',
                'title' => 'Actualización de devolución',
                'body' => "La solicitud {$return->id} ahora está {$validated['status']}.",
                'data' => ['return_id' => $return->id, 'status' => $validated['status']],
            ]);
        });

        return response()->json(['return' => $this->payload($return->fresh(['order:id,number,currency,total', 'customer:id,name,email']))]);
    }

    private function payload(ReturnRequest $return): array
    {
        return [
            'id' => $return->id,
            'order_id' => $return->order_id,
            'order_number' => $return->order?->number,
            'status' => $return->status,
            'reason' => $return->reason,
            'description' => $return->description,
            'admin_note' => $return->admin_note,
            'created_at' => $return->created_at,
            'reviewed_at' => $return->reviewed_at,
            'customer' => $return->customer ? ['name' => $return->customer->name, 'email' => $return->customer->email] : null,
        ];
    }
}
