<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\StoreOrder;
use App\Services\Shipping\N99EnviosClient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

/** Catálogo DANE, cotizaciones y emisión de guías con 99Envíos v2. */
class ShippingController extends Controller
{
    /** Códigos DANE oficiales de Colombia (8 dígitos: 2 departamento + 3 municipio + 3 zona). */
    private const MUNICIPIOS = [
        ['code' => '11001000', 'name' => 'Bogotá', 'department' => 'Bogotá D.C.'],
        ['code' => '73001000', 'name' => 'Ibagué', 'department' => 'Tolima'],
        ['code' => '05001000', 'name' => 'Medellín', 'department' => 'Antioquia'],
        ['code' => '76001000', 'name' => 'Cali', 'department' => 'Valle del Cauca'],
        ['code' => '08001000', 'name' => 'Barranquilla', 'department' => 'Atlántico'],
        ['code' => '05042000', 'name' => 'Bello', 'department' => 'Antioquia'],
        ['code' => '05088000', 'name' => 'Envigado', 'department' => 'Antioquia'],
        ['code' => '76131000', 'name' => 'Palmira', 'department' => 'Valle del Cauca'],
        ['code' => '66001000', 'name' => 'Neiva', 'department' => 'Huila'],
        ['code' => '68001000', 'name' => 'Popayán', 'department' => 'Cauca'],
        ['code' => '54001000', 'name' => 'Cúcuta', 'department' => 'Norte de Santander'],
        ['code' => '68081000', 'name' => 'Cartago', 'department' => 'Valle del Cauca'],
        ['code' => '14001000', 'name' => 'Cartagena', 'department' => 'Bolívar'],
        ['code' => '19001000', 'name' => 'Sincelejo', 'department' => 'Sucre'],
        ['code' => '20001000', 'name' => 'Montería', 'department' => 'Córdoba'],
        ['code' => '23001000', 'name' => 'Florencia', 'department' => 'Caquetá'],
        ['code' => '25001000', 'name' => 'Villavicencio', 'department' => 'Meta'],
        ['code' => '27001000', 'name' => 'Pasto', 'department' => 'Nariño'],
        ['code' => '30001000', 'name' => 'Bucaramanga', 'department' => 'Santander'],
        ['code' => '34001000', 'name' => 'Pereira', 'department' => 'Risaralda'],
        ['code' => '35001000', 'name' => 'Manizales', 'department' => 'Caldas'],
        ['code' => '38001000', 'name' => 'Armenia', 'department' => 'Quindío'],
        ['code' => '44001000', 'name' => 'Valledupar', 'department' => 'Cesar'],
        ['code' => '47001000', 'name' => 'Santa Marta', 'department' => 'Magdalena'],
        ['code' => '50001000', 'name' => 'Arauca', 'department' => 'Arauca'],
        ['code' => '52001000', 'name' => 'Leticia', 'department' => 'Amazonas'],
        ['code' => '63001000', 'name' => 'Yopal', 'department' => 'Casanare'],
        ['code' => '70001000', 'name' => 'Mocoa', 'department' => 'Putumayo'],
        ['code' => '81001000', 'name' => 'San Andrés', 'department' => 'San Andrés y Providencia'],
        ['code' => '85001000', 'name' => 'Mitú', 'department' => 'Vaupés'],
        ['code' => '86001000', 'name' => 'Puerto Carreño', 'department' => 'Vichada'],
    ];

    public function __construct(private readonly N99EnviosClient $cliente) {}

    /** GET /api/shipping/municipalities */
    public function municipalities(): JsonResponse
    {
        return response()->json(['municipalities' => self::MUNICIPIOS]);
    }

    /** POST /api/shipping/quote — tarifas reales de 99Envíos para Colombia. */
    public function quote(Request $request): JsonResponse
    {
        $validado = $request->validate([
            'destination_city_code' => ['required', 'string', 'size:8', 'regex:/^\d{8}$/'],
            'weight_kg' => ['required', 'numeric', 'min:0.1', 'max:1000'],
            'length_cm' => ['required', 'numeric', 'min:1', 'max:300'],
            'width_cm' => ['required', 'numeric', 'min:1', 'max:300'],
            'height_cm' => ['required', 'numeric', 'min:1', 'max:300'],
            'declared_value' => ['required', 'numeric', 'min:0'],
            'recipient' => ['required', 'array'],
            'recipient.name' => ['required', 'string', 'max:120'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.name' => ['required', 'string', 'max:120'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.unit_price' => ['required', 'numeric', 'min:0'],
        ]);

        try {
            $carriers = $this->cliente->quoteAll($validado);
        } catch (RuntimeException $error) {
            return $this->errorProveedor($error);
        }

        return response()->json([
            'carriers' => $carriers,
            'destination_city_code' => $validado['destination_city_code'],
        ]);
    }

    /**
     * Emite la guía real. Acepta `kind=order|store_order` e `id`.
     * Requiere quote_id y carrier_code obtenidos de la cotización.
     */
    public function generateGuide(Request $request): JsonResponse
    {
        $validado = $request->validate([
            'kind' => ['required', 'string', 'in:order,store_order'],
            'id' => ['required', 'integer'],
            'quote_id' => ['required', 'string', 'max:120'],
            'carrier_code' => ['required', 'string', 'max:40'],
        ]);

        $orden = $validado['kind'] === 'order'
            ? Order::query()->findOrFail($validado['id'])
            : StoreOrder::query()->findOrFail($validado['id']);

        try {
            $shipment = $this->cliente->createShipment($validado['quote_id']);
        } catch (RuntimeException $error) {
            return $this->errorProveedor($error);
        }

        $orden->forceFill([
            'shipping_carrier_code' => $validado['carrier_code'],
            'n99_quote_id' => $validado['quote_id'],
            'n99_shipment_id' => (string) ($shipment['shipment_id'] ?? ''),
            'tracking_number' => (string) ($shipment['tracking_number'] ?? ''),
            'shipping_label_url' => $shipment['label_url'] ?? null,
            'shipping_provider_status' => 'GUIA_GENERADA',
        ])->save();

        return response()->json([
            'message' => 'Guía 99Envíos generada.',
            'tracking_number' => $orden->tracking_number,
            'shipping_label_url' => $orden->shipping_label_url,
            'label_base64' => $shipment['label_base64'] ?? null,
        ]);
    }

    private function errorProveedor(RuntimeException $error): JsonResponse
    {
        $detalle = json_decode($error->getMessage(), true);
        if (! is_array($detalle)) {
            $detalle = ['error' => '99envios_error', 'status' => 502, 'message' => $error->getMessage()];
        }
        $estado = is_numeric($detalle['status'] ?? null) ? (int) $detalle['status'] : 502;

        return response()->json($detalle, $estado >= 400 && $estado <= 599 ? $estado : 502);
    }
}
