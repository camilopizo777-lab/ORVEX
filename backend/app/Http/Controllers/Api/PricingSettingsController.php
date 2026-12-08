<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use App\Models\ShippingRate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PricingSettingsController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'cupones' => Coupon::query()->latest()->get(),
            'tarifas' => ShippingRate::query()->orderBy('country')->orderBy('city')->get(),
        ]);
    }

    public function saveCoupon(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id' => ['nullable', 'integer', 'exists:coupons,id'],
            'code' => ['required', 'string', 'max:40'],
            'type' => ['required', 'in:percent,fixed'],
            'value' => ['required', 'integer', 'min:1'],
            'minimum_total' => ['nullable', 'integer', 'min:0'],
            'uses_limit' => ['nullable', 'integer', 'min:1'],
            'expires_at' => ['nullable', 'date'],
            'enabled' => ['nullable', 'boolean'],
        ]);

        $validated['code'] = strtoupper(trim($validated['code']));
        $validated['enabled'] = (bool) ($validated['enabled'] ?? true);

        $coupon = Coupon::updateOrCreate(
            ['id' => $validated['id'] ?? null],
            collect($validated)->except('id')->all()
        );

        return response()->json(['message' => 'Cupón guardado.', 'cupon' => $coupon]);
    }

    public function deleteCoupon(Coupon $coupon): JsonResponse
    {
        $coupon->delete();

        return response()->json(['message' => 'Cupón eliminado.']);
    }

    public function saveRate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id' => ['nullable', 'integer', 'exists:shipping_rates,id'],
            'country' => ['required', 'string', 'max:80'],
            'city' => ['nullable', 'string', 'max:120'],
            'shipping_cost' => ['required', 'integer', 'min:0'],
            'free_from' => ['nullable', 'integer', 'min:0'],
            'tax_rate' => ['required', 'numeric', 'min:0', 'max:100'],
            'enabled' => ['nullable', 'boolean'],
        ]);

        $validated['enabled'] = (bool) ($validated['enabled'] ?? true);

        $rate = ShippingRate::updateOrCreate(
            ['id' => $validated['id'] ?? null],
            collect($validated)->except('id')->all()
        );

        return response()->json(['message' => 'Tarifa guardada.', 'tarifa' => $rate]);
    }

    public function deleteRate(ShippingRate $rate): JsonResponse
    {
        $rate->delete();

        return response()->json(['message' => 'Tarifa eliminada.']);
    }
}
