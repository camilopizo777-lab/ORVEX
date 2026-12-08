/**
 * ORVEX B2B Marketplace - TypeScript Definitions
 * Centralized domain types for Catalog, Orders, Multi-store, Auth & Administration.
 */

export type CountryCode = 'Colombia' | 'Venezuela' | 'Ecuador' | 'Panamá';

export interface Producto {
    id: number;
    nombre: string;
    referencia: string;
    categoria: string;
    precioBaseCOP: number | null;
    preciosPorPais: Partial<Record<CountryCode, number | null>>;
    stock: number;
    imagen: string;
    descripcion: string;
    marca: string;
    esDemo: boolean;
    enPromocion: boolean;
    porcentajeDescuento: number;
    estado: 'Nuevo' | 'Reacondicionado' | 'Usado';
    especificaciones: { [key: string]: string };
    caracteristicas: string[];
}

export interface CategoriaProducto {
    id: number;
    name: string;
    slug: string;
    icon: string;
}

export interface ProductoApi {
    id: number;
    name: string;
    reference: string;
    category: string;
    brand?: string | null;
    style?: string | null;
    lot_size?: number | null;
    description: string;
    base_price_cop: number | null;
    country_prices: Producto['preciosPorPais'] | null;
    image_url: string | null;
    technical_specs: { name: string; value: string }[];
    features: string[];
    stock: number;
    is_demo: boolean;
}

export interface ItemCarrito {
    producto: Producto;
    cantidad: number;
    precioFinal: number;
}

export interface Factura {
    id: string;
    fecha: string;
    paisDestino: string;
    moneda: string;
    comprador: string;
    subtienda: string;
    asesor: string;
    formaPago: string;
    items: ItemCarrito[];
    subtotal: number;
    comisionAsesor: number;
    total: number;
}

export type UserRole = 'Administrador' | 'Proveedor' | 'Vendedor' | 'Comisionista' | 'Cliente' | 'Cliente Ordinario';

export interface Usuario {
    nombre: string;
    rol: UserRole;
    idCorporativo: string;
    email: string;
    tienda?: TiendaB2B | null;
    tiendaComisionista?: TiendaB2B | null;
    referred_store_slug?: string | null;
    ref_code?: string | null;
    debeCambiarPassword?: boolean;
    approval_status?: 'pending' | 'approved' | 'rejected';
}

export interface TiendaB2B {
    name: string;
    slug: string;
    url?: string;
}

export interface MetodoPagoConfigurado {
    id: number;
    country: CountryCode;
    method: 'bank_transfer' | 'bank_deposit' | 'wompi';
    label: string;
    instructions: string;
    enabled: boolean;
}

/** Datos de entrega capturados en el carrito y enviados en la orden. */
export interface DireccionCliente {
    id: number;
    label: string;
    recipient: string;
    phone: string;
    department: string;
    city: string;
    dane_code: string;
    address: string;
    is_default: boolean;
}

export interface DatosEntrega {
    recipient: string;
    phone: string;
    department: string;
    city: string;
    address: string;
    notes: string;
    /** Código DANE de 8 dígitos de 99Envíos. */
    dane_code?: string;
}

export interface MunicipioDane {
    code: string;
    name: string;
    department: string;
}

export interface Carrier99 {
    carrier: string;
    carrier_code: string;
    total_value: number;
    estimated_days: number;
    service_type: string;
    quote_id?: string;
}

export const DEPARTAMENTOS_COLOMBIA = [
    'Amazonas', 'Antioquia', 'Arauca', 'Atlántico', 'Bogotá D.C.', 'Bolívar', 'Boyacá',
    'Caldas', 'Caquetá', 'Casanare', 'Cauca', 'Cesar', 'Chocó', 'Córdoba', 'Cundinamarca',
    'Guainía', 'Guaviare', 'Huila', 'La Guajira', 'Magdalena', 'Meta', 'Nariño',
    'Norte de Santander', 'Putumayo', 'Quindío', 'Risaralda', 'San Andrés y Providencia',
    'Santander', 'Sucre', 'Tolima', 'Valle del Cauca', 'Vaupés', 'Vichada',
] as const;

export interface MetodoPagoDraft {
    country: MetodoPagoConfigurado['country'];
    method: MetodoPagoConfigurado['method'];
    label: string;
    instructions: string;
    enabled: boolean;
}

export interface PedidoTienda {
    id: number;
    number: string;
    status: 'pending' | 'confirmed' | 'rejected';
    payment_status: string;
    country: string;
    currency: string;
    payment_method: string;
    customer: { name: string; email: string; phone: string };
    shipping_address: { line1: string; line2?: string; city: string; region?: string; postal_code?: string };
    subtotal: number;
    total: number;
    created_at: string;
    items: { product_id: number; name: string; reference: string; quantity: number; unit_price: number; subtotal: number }[];
}

export interface InventarioTiendaAdmin {
    product_id: number;
    name: string;
    reference: string;
    stock: number;
    retail_prices: Partial<Record<CountryCode, number>>;
}

export interface GestionTienda {
    store: { id: number; name: string; slug: string; country?: string };
    inventory: InventarioTiendaAdmin[];
    payment_methods: MetodoPagoConfigurado[];
    orders: PedidoTienda[];
}

export interface SolicitudB2B {
    id: number;
    name: string;
    email: string;
    country: string | null;
    phone: string | null;
    created_at: string;
    email_verified_at?: string | null;
    store?: {
        id: number;
        name: string;
        slug: string;
        business_stage: string | null;
        tax_id: string | null;
        whatsapp: string | null;
        city: string | null;
        country: string | null;
        sales_channels: string[];
        monthly_volume: string | null;
        social_url: string | null;
        business_description: string | null;
        approval_status: string;
    } | null;
}

export interface PedidoAdmin {
    id: number;
    number: string;
    status: 'pending' | 'confirmed' | 'rejected';
    shipping_status?: 'pendiente_despacho' | 'en_bodega' | 'en_transito' | 'entregado';
    tracking_number?: string | null;
    shipping_carrier?: string | null;
    shipping_provider_status?: string | null;
    country: string;
    destination_city?: string | null;
    estimated_arrival?: string | null;
    payment_status?: string | null;
    payment_method?: string | null;
    payment_method_type?: string | null;
    wompi_transaction_id?: string | null;
    confirmed_at?: string | null;
    currency: string;
    total: number;
    created_at: string;
    customer: { name: string; email: string } | null;
    receipt: { number: string; issued_at: string } | null;
    items: {
        product_id: number;
        name: string;
        reference: string;
        quantity: number;
        unit_price: number;
        subtotal: number;
        image_url?: string | null;
        product?: { id: number; image_url?: string | null } | null;
        technical_specs?: { name: string; value: string }[];
        features?: string[];
    }[];
}

export interface CotizacionCliente {
    id: number;
    number: string;
    status: 'pending' | 'quoted' | 'accepted' | 'rejected';
    country: string;
    currency: string;
    customer_note: string | null;
    custom_design?: {
        code: string;
        tipo: string;
        corona: string;
        visera: string;
        detalle: string;
        cantidad: number;
    } | null;
    admin_note: string | null;
    total: number | null;
    valid_until: string | null;
    created_at: string;
    customer?: { name: string; email: string } | null;
    items: { id: number; product_id: number; name: string; reference: string; quantity: number; unit_price: number | null; subtotal: number | null }[];
}

export interface ListaGuardada {
    id: number;
    name: string;
    items: { product_id: number; quantity: number; product: { id: number; name: string; reference: string; image_url: string | null; is_published: boolean } | null }[];
}

export interface NotificacionActividad {
    id: number;
    type: string;
    title: string;
    body: string;
    read_at: string | null;
    created_at: string;
}

export interface DevolucionAdmin {
    id: number;
    order_id: number;
    order_number: string | null;
    status: 'pending' | 'approved' | 'rejected' | 'completed';
    reason: string;
    description: string | null;
    admin_note: string | null;
    created_at: string;
    customer: { name: string; email: string } | null;
}

export interface ReceiptSnapshot {
    document_type: string;
    receipt_number: string;
    order_number: string;
    issued_at: string;
    status: string;
    payment_status: string;
    payment_method: string | null;
    payment_verified?: boolean;
    wompi_transaction_id?: string | null;
    payment_reference?: string | null;
    seller: { name: string; nit?: string | null; email?: string | null };
    buyer: { name: string; email: string; country: string; phone?: string | null; address?: string | null; city?: string | null };
    delivery?: { address?: string | null; city?: string | null; country?: string | null; notes?: string | null };
    shipping_total?: number;
    currency: string;
    subtotal: number;
    discount_total: number;
    tax_total: number | null;
    total: number;
    items: { name: string; reference: string; quantity: number; unit_price: number; subtotal: number }[];
    legal_notice: string;
    pdf_url?: string | null;
    email_sent_to?: string | null;
}

export interface MercadoVentas {
    country: string;
    currency: string;
    total_revenue: number;
    total_orders: number;
    total_units: number;
    months: { key: string; label: string; revenue: number; orders: number; units: number }[];
}

export interface DashboardAdmin {
    stats: {
        products: number;
        units_in_stock: number;
        low_stock: number;
        pending_orders: number;
        confirmed_orders: number;
        confirmed_revenue?: number;
        to_dispatch?: number;
    };
    monthly_sales: MercadoVentas[];
    inventory: {
        id: number;
        name: string;
        reference: string;
        category: string;
        stock: number;
        is_demo: boolean;
        base_price_cop: number | null;
        country_prices: Record<string, number | null>;
    }[];
    pending_orders: PedidoAdmin[];
}

export interface ComisionistaAdmin {
    id: number;
    name: string;
    email: string;
    must_change_password: boolean;
    store: { id: number; name: string; slug: string; url: string } | null;
}

export interface TiendaAdmin {
    id: number;
    name: string;
    slug: string;
}

export interface DashboardComisionista {
    store: { name: string; slug: string; url: string } | null;
    is_global?: boolean;
    country?: string;
    currency?: string;
    ref_code?: string;
    referral_url?: string;
    commission_rate_percent: number;
    metrics: {
        confirmed_orders: number;
        units_sold: number;
        sales_cents?: number;
        commission_cents?: number;
    };
    sales?: {
        reference: string;
        fecha: string | null;
        estado_pago: string;
        monto_centavos: number;
        comision_centavos: number;
        moneda: string;
    }[];
    sales_by_currency: {
        currency: string;
        confirmed_orders: number;
        units_sold: number;
        sales_total: number;
        commission_rate_percent: number;
        commission_total: number;
    }[];
    notice: string;
}

export interface HistorialInventarioAdmin {
    stock_movements: {
        id: number;
        type: string;
        quantity_change: number;
        stock_before: number;
        stock_after: number;
        reason: string | null;
        order_number: string | null;
        user: string;
        created_at: string;
    }[];
    price_history: {
        id: number;
        country: string;
        currency: string;
        old_price: number | null;
        new_price: number | null;
        user: string;
        created_at: string;
    }[];
}

export type AdminSection = 'dashboard' | 'catalog' | 'campaigns' | 'payments' | 'orders' | 'commissioners' | 'quotes' | 'returns' | 'inventory' | 'customers' | 'settings' | 'dispatch' | '2fa' | 'pricing' | 'cartera';
export type CustomerSection = 'overview' | 'orders' | 'quotes' | 'saved' | 'store' | 'cartera';

export interface MovimientoCredito {
    id: number;
    type: 'sale' | 'payment' | 'reversal';
    amount: number;
    note: string | null;
    order_id: number | null;
    created_at: string;
}

export interface ClienteCartera {
    id: number;
    name: string;
    email: string;
    store: { name: string; slug: string } | null;
    credit_limit: number;
    current_debt: number;
    available_credit: number;
    movements: MovimientoCredito[];
}

export interface ResumenCredito {
    credit_limit: number;
    current_debt: number;
    available_credit: number;
    movements: MovimientoCredito[];
}
export type AppView = 'tienda' | 'admin' | 'proveedor' | 'vendedor' | 'comisionista' | 'commissioner-password' | 'cliente' | 'factura' | 'recibo' | 'store-checkout' | 'store-confirmation' | 'store-owner' | 'login';
