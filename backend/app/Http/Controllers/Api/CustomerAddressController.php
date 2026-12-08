<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CustomerAddress;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Libreta de direcciones: hasta 5 por usuario, una predeterminada. */
class CustomerAddressController extends Controller
{
    private const MAXIMO = 5;

    public function index(Request $request): JsonResponse
    {
        if (! $request->user()) {
            return response()->json(['addresses' => []], 200);
        }

        $direcciones = CustomerAddress::query()
            ->where('user_id', $request->user()->id)
            ->orderByDesc('is_default')
            ->orderBy('id')
            ->get()
            ->map(fn (CustomerAddress $direccion): array => $direccion->payload());

        return response()->json(['addresses' => $direcciones]);
    }

    public function store(Request $request): JsonResponse
    {
        $validado = $this->validar($request);
        $usuario = $request->user();

        if (CustomerAddress::query()->where('user_id', $usuario->id)->count() >= self::MAXIMO) {
            return response()->json([
                'message' => 'Puedes guardar hasta 5 direcciones de entrega.',
            ], 422);
        }

        $direccion = $this->guardar($usuario->id, $validado);

        return response()->json([
            'message' => 'Dirección guardada.',
            'address' => $direccion->payload(),
        ], 201);
    }

    public function update(Request $request, CustomerAddress $address): JsonResponse
    {
        abort_unless($address->user_id === $request->user()->id, 404);
        $validado = $this->validar($request);
        $direccion = $this->guardar($address->user_id, $validado, $address);

        return response()->json([
            'message' => 'Dirección actualizada.',
            'address' => $direccion->payload(),
        ]);
    }

    public function destroy(Request $request, CustomerAddress $address): JsonResponse
    {
        abort_unless($address->user_id === $request->user()->id, 404);
        $address->delete();

        return response()->json(['message' => 'Dirección eliminada.']);
    }

    public function setDefault(Request $request, CustomerAddress $address): JsonResponse
    {
        abort_unless($address->user_id === $request->user()->id, 404);
        CustomerAddress::query()
            ->where('user_id', $request->user()->id)
            ->update(['is_default' => false]);
        $address->forceFill(['is_default' => true])->save();

        return response()->json([
            'message' => 'Dirección predeterminada actualizada.',
            'address' => $address->payload(),
        ]);
    }

    /** @return array<string, mixed> */
    private function validar(Request $request): array
    {
        return $request->validate([
            'label' => ['required', 'string', 'max:40'],
            'recipient' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:40'],
            'department' => ['required', 'string', 'max:120'],
            'city' => ['required', 'string', 'max:120'],
            'dane_code' => ['required', 'string', 'size:8', 'regex:/^\d{8}$/'],
            'address' => ['required', 'string', 'max:500'],
            'is_default' => ['nullable', 'boolean'],
        ]);
    }

    /** @param array<string, mixed> $validado */
    private function guardar(int $userId, array $validado, ?CustomerAddress $direccion = null): CustomerAddress
    {
        if (! empty($validado['is_default'])) {
            CustomerAddress::query()->where('user_id', $userId)->update(['is_default' => false]);
        }

        $direccion ??= new CustomerAddress;
        $direccion->fill(array_merge($validado, ['user_id' => $userId]))->save();

        if (! CustomerAddress::query()->where('user_id', $userId)->where('is_default', true)->exists()) {
            $direccion->forceFill(['is_default' => true])->save();
        }

        return $direccion->fresh();
    }
}
