<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\QuoteRequest;
use App\Models\UserActivityNotification;
use App\Services\AdminAlertService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class QuoteRequestController extends Controller
{
    private const COUNTRIES = ['Colombia', 'Venezuela', 'Ecuador', 'Panamá'];

    public function store(Request $request): JsonResponse
    {
        if ($request->user()->approval_status !== 'approved') {
            abort(403, 'Solo los clientes B2B aprobados pueden solicitar cotizaciones.');
        }

        $validated = $request->validate([
            'country' => ['required', 'string', Rule::in(self::COUNTRIES)],
            'customer_note' => ['nullable', 'string', 'max:2000'],
            'items' => ['sometimes', 'nullable', 'array', 'min:1', 'max:100'],
            'items.*.product_id' => ['required_with:items', 'integer', 'distinct', Rule::exists('products', 'id')],
            'items.*.quantity' => ['required_with:items', 'integer', 'min:1', 'max:10000'],
            'custom_design' => ['nullable', 'array'],
            'custom_design.code' => ['required_with:custom_design', 'string', 'max:40'],
            'custom_design.tipo' => ['required_with:custom_design', 'string', 'max:40'],
            'custom_design.corona' => ['required_with:custom_design', 'string', 'max:40'],
            'custom_design.visera' => ['required_with:custom_design', 'string', 'max:40'],
            'custom_design.detalle' => ['required_with:custom_design', 'string', 'max:40'],
            'custom_design.cantidad' => ['required_with:custom_design', 'integer', 'min:1', 'max:10000'],
        ]);

        if (empty($validated['items']) && empty($validated['custom_design'])) {
            throw ValidationException::withMessages([
                'items' => ['Agrega productos o un diseño personalizado para solicitar la cotización.'],
            ]);
        }
        $validated['items'] ??= [];

        $currency = match ($validated['country']) {
            'Venezuela' => 'VES',
            'Ecuador', 'Panamá' => 'USD',
            default => 'COP',
        };

        $quote = DB::transaction(function () use ($request, $validated, $currency): QuoteRequest {
            $products = Product::query()
                ->whereIn('id', array_column($validated['items'], 'product_id'))
                ->where('is_published', true)
                ->get()
                ->keyBy('id');

            $items = [];
            foreach ($validated['items'] as $requestedItem) {
                $product = $products->get($requestedItem['product_id']);
                if (! $product || $product->is_demo) {
                    throw ValidationException::withMessages([
                        'items' => ['Uno o más productos no están disponibles para cotización.'],
                    ]);
                }

                $unitPrice = $product->priceForCountryAndQuantity($validated['country'], $requestedItem['quantity']);
                $quantity = $requestedItem['quantity'];
                $items[] = [
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'product_reference' => $product->reference,
                    'quantity' => $quantity,
                    'unit_price' => $unitPrice,
                    'subtotal' => $unitPrice === null ? null : $unitPrice * $quantity,
                ];
            }

            $total = collect($items)->contains(fn (array $item): bool => $item['subtotal'] === null)
                ? null
                : collect($items)->sum('subtotal');

            if (! empty($validated['custom_design']) && $items === []) {
                $total = null;
            }

            $quote = QuoteRequest::create([
                'number' => 'COT-'.now()->format('ymd').'-'.Str::upper(Str::random(6)),
                'user_id' => $request->user()->id,
                'status' => 'pending',
                'country' => $validated['country'],
                'currency' => $currency,
                'customer_note' => $validated['customer_note'] ?? (
                    isset($validated['custom_design'])
                        ? 'Diseño personalizado '.$validated['custom_design']['code'].' · '.$validated['custom_design']['tipo'].' · corona '.$validated['custom_design']['corona'].' · visera '.$validated['custom_design']['visera'].' · '.$validated['custom_design']['cantidad'].' unidades.'
                        : null
                ),
                'custom_design' => $validated['custom_design'] ?? null,
                'total' => $total,
            ]);
            $quote->items()->createMany($items);
            UserActivityNotification::create([
                'user_id' => $request->user()->id,
                'type' => 'quote_created',
                'title' => 'Solicitud de cotización recibida',
                'body' => "Tu solicitud {$quote->number} quedó pendiente de revisión.",
                'data' => ['quote_id' => $quote->id],
            ]);

            return $quote->load(['customer:id,name,email', 'items']);
        });

        app(AdminAlertService::class)->enviar('cotizacion_3d', $quote->number, [
            'Cliente' => $quote->customer?->name ?? 'N/D',
            'Correo' => $quote->customer?->email ?? 'N/D',
            'País' => $quote->country,
            ' Diseño' => isset($validated['custom_design']) ? 'Personalizado 3D' : 'Catálogo',
        ]);

        return response()->json([
            'message' => 'Solicitud de cotización recibida. ORVEX la revisará sin reservar inventario.',
            'quote' => $this->payload($quote),
        ], 201);
    }

    public function mine(Request $request): JsonResponse
    {
        return response()->json([
            'quotes' => QuoteRequest::query()
                ->where('user_id', $request->user()->id)
                ->with('items')
                ->latest()
                ->limit(100)
                ->get()
                ->map(fn (QuoteRequest $quote): array => $this->payload($quote)),
        ]);
    }

    public function updateMine(Request $request, QuoteRequest $quote): JsonResponse
    {
        abort_unless($quote->user_id === $request->user()->id, 404);
        if ($quote->status !== 'quoted') {
            throw ValidationException::withMessages(['status' => ['Solo puedes responder cotizaciones vigentes.']]);
        }

        $validated = $request->validate(['status' => ['required', Rule::in(['accepted', 'rejected'])]]);
        $quote->update(['status' => $validated['status']]);

        return response()->json(['quote' => $this->payload($quote->load('items'))]);
    }

    public function adminIndex(): JsonResponse
    {
        return response()->json([
            'quotes' => QuoteRequest::query()
                ->with(['customer:id,name,email', 'items'])
                ->latest()
                ->limit(200)
                ->get()
                ->map(fn (QuoteRequest $quote): array => $this->payload($quote)),
        ]);
    }

    public function adminUpdate(Request $request, QuoteRequest $quote): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(['quoted', 'rejected'])],
            'admin_note' => ['nullable', 'string', 'max:4000'],
            'valid_until' => ['nullable', 'date', 'after_or_equal:today'],
            'total' => ['nullable', 'integer', 'min:0'],
            'items' => ['nullable', 'array', 'max:100'],
            'items.*.id' => ['required_with:items', 'integer', Rule::exists('quote_request_items', 'id')],
            'items.*.unit_price' => ['required_with:items', 'integer', 'min:0'],
        ]);

        DB::transaction(function () use ($request, $quote, $validated): void {
            $quote->load('items');
            $prices = collect($validated['items'] ?? [])->keyBy('id');
            $total = 0;

            if ($validated['status'] === 'quoted') {
                if ($quote->items->isEmpty() && $quote->custom_design) {
                    if (! isset($validated['total'])) {
                        throw ValidationException::withMessages(['total' => ['Indica el total de la cotización del diseño personalizado.']]);
                    }
                    $total = (int) $validated['total'];
                } else {
                    foreach ($quote->items as $item) {
                        $price = $prices->get($item->id)['unit_price'] ?? null;
                        if ($price === null) {
                            throw ValidationException::withMessages(['items' => ['Debes cotizar todos los productos solicitados.']]);
                        }
                        $subtotal = $price * $item->quantity;
                        $item->update(['unit_price' => $price, 'subtotal' => $subtotal]);
                        $total += $subtotal;
                    }
                }
            }

            $quote->update([
                'status' => $validated['status'],
                'admin_note' => $validated['admin_note'] ?? null,
                'valid_until' => $validated['valid_until'] ?? null,
                'total' => $validated['status'] === 'quoted' ? $total : null,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]);
            UserActivityNotification::create([
                'user_id' => $quote->user_id,
                'type' => 'quote_updated',
                'title' => 'Cotización actualizada',
                'body' => "La solicitud {$quote->number} ahora está {$validated['status']}.",
                'data' => ['quote_id' => $quote->id, 'status' => $validated['status']],
            ]);
        });

        return response()->json(['quote' => $this->payload($quote->fresh(['customer:id,name,email', 'items']))]);
    }

    public static function payload(QuoteRequest $quote): array
    {
        return [
            'id' => $quote->id,
            'number' => $quote->number,
            'status' => $quote->status,
            'country' => $quote->country,
            'currency' => $quote->currency,
            'customer_note' => $quote->customer_note,
            'custom_design' => $quote->custom_design,
            'admin_note' => $quote->admin_note,
            'total' => $quote->total,
            'valid_until' => $quote->valid_until,
            'created_at' => $quote->created_at,
            'reviewed_at' => $quote->reviewed_at,
            'customer' => $quote->relationLoaded('customer') && $quote->customer ? [
                'name' => $quote->customer->name,
                'email' => $quote->customer->email,
            ] : null,
            'items' => $quote->items->map(fn ($item): array => [
                'id' => $item->id,
                'product_id' => $item->product_id,
                'name' => $item->product_name,
                'reference' => $item->product_reference,
                'quantity' => $item->quantity,
                'unit_price' => $item->unit_price,
                'subtotal' => $item->subtotal,
            ])->all(),
        ];
    }
}
