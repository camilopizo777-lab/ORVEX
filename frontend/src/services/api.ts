/**
 * ORVEX B2B Marketplace - API Service Client
 * Clean REST Client for Laravel backend with bearer token management.
 */

const API_BASE = '/api';

function getCsrfToken(): string | null {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : null;
}

async function ensureCsrfCookie(): Promise<void> {
    if (! getCsrfToken()) {
        await fetch('/sanctum/csrf-cookie', { credentials: 'include', headers: { Accept: 'application/json' } });
    }
}

/** Timeout global (AI-QA-2.0): evita spinners infinitos si el backend cuelga. */
const API_TIMEOUT_MS = 15_000;
const SESSION_EXPIRED_MESSAGE = 'Tu sesión ha expirado. Inicia sesión nuevamente.';
const INTERNAL_ERROR_MESSAGE = 'Ocurrió un error interno al procesar tu solicitud. Inténtalo nuevamente en unos segundos.';
let sesionExpiradaNotificada = false;

function esRutaAuthSinSesion(pathname: string): boolean {
    return /\/api\/auth\/(?:register|verify-2fa|2fa\/(?:challenge|resend)|login|forgot-password|reset-password|me|logout)$/.test(pathname)
        || /\/api\/invitations\/[^/]+\/accept$/.test(pathname);
}

function esObjetoRegistro(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function normalizarRespuesta401(response: Response): Promise<Response> {
    const payload: unknown = await response.clone().json().catch(() => null);
    const body = esObjetoRegistro(payload)
        ? { ...payload, message: SESSION_EXPIRED_MESSAGE }
        : { message: SESSION_EXPIRED_MESSAGE };
    return new Response(JSON.stringify(body), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
    });
}

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
    await ensureCsrfCookie();
    const method = (init.method || 'GET').toUpperCase();
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    if (! ['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        const csrf = getCsrfToken();
        if (csrf) headers.set('X-XSRF-TOKEN', csrf);
        headers.set('X-Requested-With', 'XMLHttpRequest');
    }
    const control = new AbortController();
    const temporizador = window.setTimeout(() => control.abort(), API_TIMEOUT_MS);
    const externo = init.signal;
    if (externo) {
        externo.addEventListener('abort', () => control.abort(), { once: true });
    }
    try {
        const response = await fetch(input, { ...init, headers, credentials: 'include', signal: control.signal });
        if (response.status !== 401) return response;

        const requestPath = new URL(input, window.location.origin).pathname;
        if (!requestPath.startsWith('/api/') || esRutaAuthSinSesion(requestPath)) return response;

        // Solo invalidar sesión cuando /api/auth/me confirma token inválido/expirado.
        // Un 401 de endpoints auxiliares (notifications/addresses/saved-lists/profile/etc.)
        // NO debe cerrar la sesión activa durante el checkout.
        const confirmaSesion = /\/api\/auth\/me$/.test(requestPath);
        if (!confirmaSesion) return response;

        try {
            localStorage.removeItem('orvex_token');
            localStorage.removeItem('orvex_tienda_id');
            localStorage.removeItem('orvex_user');
        } catch {
            // La cookie HttpOnly sigue siendo revocada por el backend.
        }

        if (!sesionExpiradaNotificada) {
            sesionExpiradaNotificada = true;
            window.dispatchEvent(new CustomEvent('orvex:session-expired', {
                detail: { message: SESSION_EXPIRED_MESSAGE },
            }));
        }
        return normalizarRespuesta401(response);
    } finally {
        window.clearTimeout(temporizador);
    }
}

export function getAuthToken(): string | null {
    return 'cookie';
}

export function setAuthToken(_token: string): void {
    // La sesión se guarda en una cookie HttpOnly gestionada por Laravel.
    sesionExpiradaNotificada = false;
}

export function removeAuthToken(): void {
    localStorage.removeItem('orvex_token');
    localStorage.removeItem('orvex_tienda_id');
    void apiFetch(`${API_BASE}/auth/logout`, { method: 'POST' }).catch(() => {});
}

function getHeaders(extraHeaders: HeadersInit = {}): HeadersInit {
    return {
        Accept: 'application/json',
        ...extraHeaders,
    };
}

export class ApiError extends Error {
    constructor(
        message: string,
        public readonly status: number,
        public readonly payload: unknown,
    ) {
        super(message);
        this.name = 'ApiError';
    }
}

/**
 * Lee una respuesta JSON y lanza ApiError cuando el servidor responde con error.
 * Evita que un 401/422/500 se trate como si fuera un objeto de datos válido.
 */
/** Forma común de las respuestas JSON de ORVEX (sin recurrir a `any`). */
export interface RespuestaApi {
    message?: string;
    token?: string;
    workspace?: 'admin' | 'b2b' | 'commissioner' | 'b2c';
    redirect_to?: string;
    user?: {
        id?: number;
        name?: string;
        role?: string;
        referred_store_slug?: string | null;
        commissioner_store?: { url?: string; name?: string; slug?: string } | null;
        [clave: string]: unknown;
    };
    store_url?: string;
    requires_review?: boolean;
    errors?: Record<string, string[]>;
    [clave: string]: unknown;
}

/**
 * Respuesta canónica de login / verify-2fa.
 * El backend devuelve `token`, `session`, `workspace`, `redirect_to`, `message` y el usuario completo.
 */
export interface RespuestaVerificacion {
    message?: string;
    token?: string;
    session?: string;
    workspace?: 'admin' | 'b2b' | 'commissioner' | 'b2c';
    redirect_to?: string;
    user: {
        id: number;
        name: string;
        email: string;
        role: string;
        approval_status?: 'pending' | 'approved' | 'rejected';
        must_change_password?: boolean;
        referred_store_slug?: string | null;
        workspace?: 'admin' | 'b2b' | 'commissioner' | 'b2c';
        redirect_to?: string;
        store?: { id: number; name: string; slug: string; url: string } | null;
        commissioner_store?: { id: number; name: string; slug: string; url: string } | null;
    };
}

async function readJson<T = RespuestaApi>(response: Response): Promise<T> {
    const payload = await response.json().catch(() => null);

    if (!response.ok) {
        const message = response.status >= 500
            ? INTERNAL_ERROR_MESSAGE
            : response.status === 429
                ? 'Demasiadas solicitudes. Espera un momento e inténtalo nuevamente.'
                : response.status === 401
            ? SESSION_EXPIRED_MESSAGE
            : (payload && typeof payload === 'object' && 'message' in payload && typeof payload.message === 'string')
                ? payload.message
                : `La solicitud falló con estado ${response.status}.`;
        // Reporting estructurado central: un solo punto para 401/403/5xx.
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('orvex:api-error', {
                detail: { status: response.status, message, url: response.url },
            }));
        }
        throw new ApiError(message, response.status, payload);
    }

    return payload as T;
}

/**
 * Extrae la URL de tienda devuelta por el backend en errores de sesión por tienda.
 * Solo acepta rutas internas para no abrir redirections externas.
 */
export function storeUrlDeError(error: unknown): string | undefined {
    if (!(error instanceof ApiError)) return undefined;
    const payload = error.payload as { store_url?: unknown } | null;
    const url = payload?.store_url;
    return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')
        ? url
        : undefined;
}

/**
 * Extrae un mensaje legible de un error de la API (incluye errores de validación 422).
 */
export function mensajeDeError(error: unknown, fallback: string): string {
    const mensajeInesperado = 'Ocurrió un error interno al procesar tu solicitud. Inténtalo nuevamente en unos segundos.';
    const esMensajeTecnico = (message: string): boolean =>
        /(?:^|\b)(?:TypeError|ReferenceError|SyntaxError|RangeError)\b|Cannot read propert(?:y|ies) of|is not a function|Failed to fetch|NetworkError|Network request failed|Load failed|Unexpected token|JSON\.parse|The network connection was lost|The operation was aborted|Script error/i.test(message);

    if (error instanceof ApiError) {
        const payload = error.payload as { message?: string; errors?: Record<string, string[]> } | null;
        const detalles = Object.values(payload?.errors ?? {}).flat().join(' ');
        const mensajeOriginal = detalles || payload?.message || error.message || fallback;
        const mensaje = /Server Error|Internal Server Error/i.test(mensajeOriginal)
            ? mensajeInesperado
            : /Network Error|Failed to fetch|NetworkError/i.test(mensajeOriginal)
                ? 'No pudimos conectar con ORVEX. Revisa tu conexión e inténtalo nuevamente.'
                : /Too Many Requests/i.test(mensajeOriginal)
                    ? 'Demasiadas solicitudes. Espera un momento e inténtalo nuevamente.'
                    : /Unauthorized/i.test(mensajeOriginal)
                        ? SESSION_EXPIRED_MESSAGE
                        : mensajeOriginal;
        if (error instanceof TypeError || esMensajeTecnico(mensaje)) return mensajeInesperado;
        const storeUrl = storeUrlDeError(error);
        return storeUrl ? `${mensaje} Abre ${storeUrl} e inicia sesión allí.` : mensaje;
    }

    if (error instanceof TypeError || (error instanceof Error && esMensajeTecnico(error.message))) {
        return mensajeInesperado;
    }

    if (error instanceof Error && error.message.trim()) return error.message;
    return fallback;
}

export const api = {
    // Auth
    auth: {
        async login(body: {
            identifier?: string;
            email?: string;
            password: string;
            store_slug?: string | null;
            login_context?: 'main_web' | 'storefront' | 'mobile_app';
            code?: string;
        }) {
            const res = await apiFetch(`${API_BASE}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(body),
            });
            return readJson(res);
        },
        async verify2fa(body: { challenge_token: string; code: string }): Promise<RespuestaVerificacion> {
            const res = await apiFetch(`${API_BASE}/auth/verify-2fa`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(body),
            });
            return readJson<RespuestaVerificacion>(res);
        },
        async resend2fa(body: { challenge_token: string }) {
            const res = await apiFetch(`${API_BASE}/auth/2fa/resend`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(body),
            });
            return readJson(res);
        },
        async register(body: {
            name: string;
            email: string;
            password: string;
            password_confirmation: string;
            country: string;
            phone?: string;
            dial_code?: string;
            account_type?: 'b2b' | 'customer' | 'commissioner';
            invite_token?: string;
            website_url?: string;
            store_name?: string;
            business_stage?: string;
            tax_id?: string;
            city?: string;
            sales_channels?: string[];
            monthly_volume?: string;
            social_url?: string;
            business_description?: string;
        }): Promise<RespuestaApi> {
            const res = await apiFetch(`${API_BASE}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(body),
            });
            return readJson(res);
        },
        async acceptInvitation(token: string, body: { name: string; password: string }): Promise<RespuestaVerificacion> {
            const res = await apiFetch(`${API_BASE}/invitations/${encodeURIComponent(token)}/accept`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(body),
            });
            return readJson<RespuestaVerificacion>(res);
        },
        async invitation(token: string) {
            const res = await apiFetch(`${API_BASE}/invitations/${encodeURIComponent(token)}`, {
                headers: { Accept: 'application/json' },
            });
            return readJson<{ invitation: import('../components/auth/RegisterView').RegisterInvitation }>(res);
        },
        async forgotPassword(email: string) {
            const res = await apiFetch(`${API_BASE}/auth/forgot-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ email }),
            });
            return readJson(res);
        },
        async resetPassword(body: { token: string; email: string; password: string; password_confirmation: string }) {
            const res = await apiFetch(`${API_BASE}/auth/reset-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(body),
            });
            return readJson(res);
        },
        async me() {
            const res = await apiFetch(`${API_BASE}/auth/me`, { headers: getHeaders() });
            return res;
        },
        async logout() {
            return apiFetch(`${API_BASE}/auth/logout`, {
                method: 'POST',
                headers: getHeaders(),
            });
        },
        async changePassword(body: { current_password: string; password: string; password_confirmation: string }) {
            const res = await apiFetch(`${API_BASE}/auth/change-password`, {
                method: 'POST',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify(body),
            });
            return readJson(res);
        },
    },

    // Products & Stores
    products: {
        async getCatalog() {
            const res = await apiFetch(`${API_BASE}/products`);
            return readJson(res);
        },
        async getStoreCatalog(slug: string) {
            const res = await apiFetch(`${API_BASE}/stores/${encodeURIComponent(slug)}`);
            return readJson(res);
        },
        async getCampaigns() {
            const res = await apiFetch(`${API_BASE}/campaigns`, { headers: { Accept: 'application/json' } });
            return readJson(res);
        },
    },

    // B2B Customer Operations
    customer: {
        async getMyOrders() {
            const res = await apiFetch(`${API_BASE}/orders/mine`, { headers: getHeaders() });
            return readJson(res);
        },
        async createOrder(body: { country: string; payment_method_id?: number; items: { product_id: number; quantity: number }[] }) {
            const res = await apiFetch(`${API_BASE}/orders`, {
                method: 'POST',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify(body),
            });
            return readJson(res);
        },
        async wompiCheckout(orderId: number) {
            const res = await apiFetch(`${API_BASE}/orders/${orderId}/wompi/checkout`, {
                method: 'POST',
                headers: getHeaders(),
            });
            return readJson(res);
        },
        async getMyQuotes() {
            const res = await apiFetch(`${API_BASE}/quotes/mine`, { headers: getHeaders() });
            return readJson(res);
        },
        async createQuote(body: { country: string; items: { product_id: number; quantity: number }[] }) {
            const res = await apiFetch(`${API_BASE}/quotes`, {
                method: 'POST',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify(body),
            });
            return readJson(res);
        },
        async respondQuote(quoteId: number, status: 'accepted' | 'rejected') {
            const res = await apiFetch(`${API_BASE}/quotes/${quoteId}/response`, {
                method: 'PATCH',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ status }),
            });
            return readJson(res);
        },
        async getSavedLists() {
            const res = await apiFetch(`${API_BASE}/saved-lists`, { headers: getHeaders() });
            return readJson(res);
        },
        async saveList(body: { name: string; items: { product_id: number; quantity: number }[] }) {
            const res = await apiFetch(`${API_BASE}/saved-lists`, {
                method: 'POST',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify(body),
            });
            return readJson(res);
        },
        async getNotifications() {
            const res = await apiFetch(`${API_BASE}/notifications`, { headers: getHeaders() });
            return readJson(res);
        },
        async markNotificationRead(id: number) {
            return apiFetch(`${API_BASE}/notifications/${id}/read`, {
                method: 'PATCH',
                headers: getHeaders(),
            });
        },
        async getReceipt(orderId: number) {
            const res = await apiFetch(`${API_BASE}/orders/${orderId}/receipt`, { headers: getHeaders() });
            return readJson(res);
        },
    },

    // Store Owner Management
    storeOwner: {
        async getManagementData() {
            const res = await apiFetch(`${API_BASE}/stores/mine/orders`, { headers: getHeaders() });
            return readJson(res);
        },
        async updatePrices(productId: number, retailPrices: Record<string, number | null>) {
            const res = await apiFetch(`${API_BASE}/stores/mine/inventory/${productId}/prices`, {
                method: 'PUT',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ retail_prices: retailPrices }),
            });
            return readJson(res);
        },
        async updatePaymentMethods(methods: unknown[]) {
            const res = await apiFetch(`${API_BASE}/stores/mine/payment-methods`, {
                method: 'PUT',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ payment_methods: methods }),
            });
            return readJson(res);
        },
        async updateOrderStatus(orderId: number, action: 'confirm' | 'reject') {
            const res = await apiFetch(`${API_BASE}/stores/mine/orders/${orderId}`, {
                method: 'PATCH',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ action }),
            });
            return readJson(res);
        },
        async uploadProductImage(productId: number, file: File) {
            const formData = new FormData();
            formData.append('image', file);
            const res = await apiFetch(`${API_BASE}/stores/mine/inventory/${productId}/image`, {
                method: 'POST',
                headers: getHeaders(),
                body: formData,
            });
            return readJson(res);
        },
    },

    // Storefront Customer Checkout (Public)
    storefront: {
        async placeOrder(slug: string, body: Record<string, unknown>) {
            const res = await apiFetch(`${API_BASE}/stores/${encodeURIComponent(slug)}/orders`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(body),
            });
            return readJson(res);
        },
    },

    // Commissioner
    commissioner: {
        async getDashboard(slug: string) {
            const res = await apiFetch(`${API_BASE}/commissioner/stores/${encodeURIComponent(slug)}/dashboard`, {
                headers: getHeaders(),
            });
            return readJson(res);
        },
    },

    /** Libreta de direcciones multi-destino del cliente. */
    addresses: {
        async list() {
            const res = await apiFetch(`${API_BASE}/addresses`, { headers: getHeaders() });
            return readJson<{ addresses: import('../types').DireccionCliente[] }>(res);
        },
        async save(body: Record<string, unknown>, id?: number) {
            const res = await apiFetch(`${API_BASE}/addresses${id ? `/${id}` : ''}`, {
                method: id ? 'PUT' : 'POST',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify(body),
            });
            return readJson<{ address: import('../types').DireccionCliente }>(res);
        },
        async setDefault(id: number) {
            const res = await apiFetch(`${API_BASE}/addresses/${id}/default`, {
                method: 'PATCH', headers: getHeaders(),
            });
            return readJson(res);
        },
        async remove(id: number) {
            return apiFetch(`${API_BASE}/addresses/${id}`, { method: 'DELETE', headers: getHeaders() });
        },
    },

    /** Envíos 99: catálogo DANE y cotizaciones reales (sin tarifas simuladas). */
    shipping: {
        async municipalities() {
            const res = await apiFetch(`${API_BASE}/shipping/municipalities`, { headers: getHeaders() });
            return readJson<{ municipalities: import('../types').MunicipioDane[] }>(res);
        },
        async quote(body: Record<string, unknown>) {
            const res = await apiFetch(`${API_BASE}/shipping/quote`, {
                method: 'POST',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify(body),
            });
            return readJson<{ carriers: import('../types').Carrier99[] }>(res);
        },
    },

    // Admin Panel
    admin: {
        async getDashboard() {
            const res = await apiFetch(`${API_BASE}/admin/dashboard`, { headers: getHeaders() });
            return readJson(res);
        },
        async getPaymentMethods() {
            const res = await apiFetch(`${API_BASE}/admin/payment-methods`, { headers: getHeaders() });
            return readJson(res);
        },
        async updatePaymentMethods(methods: unknown[]) {
            const res = await apiFetch(`${API_BASE}/admin/payment-methods`, {
                method: 'PUT',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ payment_methods: methods }),
            });
            return readJson(res);
        },
        async getRequests() {
            const res = await apiFetch(`${API_BASE}/admin/requests`, { headers: getHeaders() });
            return readJson(res);
        },
        async processRequest(id: number, decision: 'approve' | 'reject') {
            const res = await apiFetch(`${API_BASE}/admin/requests/${id}/${decision}`, {
                method: 'PATCH',
                headers: getHeaders(),
            });
            return readJson(res);
        },
        async getCommissioners() {
            const res = await apiFetch(`${API_BASE}/admin/commissioners`, { headers: getHeaders() });
            return readJson(res);
        },
        async createCommissioner(body: { name: string; email: string; store_id: number }) {
            const res = await apiFetch(`${API_BASE}/admin/commissioners`, {
                method: 'POST',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify(body),
            });
            return readJson(res);
        },
        async updateCommissionerAssignment(commissionerId: number, storeId: number) {
            const res = await apiFetch(`${API_BASE}/admin/commissioners/${commissionerId}/assignment`, {
                method: 'PUT',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ store_id: storeId }),
            });
            return readJson(res);
        },
        async getQuotes() {
            const res = await apiFetch(`${API_BASE}/admin/quotes`, { headers: getHeaders() });
            return readJson(res);
        },
        async updateQuote(quoteId: number, body: { status: string; items?: { id: number; unit_price: number }[] }) {
            const res = await apiFetch(`${API_BASE}/admin/quotes/${quoteId}`, {
                method: 'PATCH',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify(body),
            });
            return readJson(res);
        },
        async getReturns() {
            const res = await apiFetch(`${API_BASE}/admin/returns`, { headers: getHeaders() });
            return readJson(res);
        },
        async updateReturn(returnId: number, status: 'approved' | 'rejected' | 'completed') {
            const res = await apiFetch(`${API_BASE}/admin/returns/${returnId}`, {
                method: 'PATCH',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ status }),
            });
            return readJson(res);
        },
        async getCampaigns() {
            const res = await apiFetch(`${API_BASE}/admin/campaigns`, { headers: getHeaders() });
            return readJson(res);
        },
        async saveCampaign(formData: FormData, editingId?: number) {
            const endpoint = editingId ? `${API_BASE}/admin/campaigns/${editingId}` : `${API_BASE}/admin/campaigns`;
            const res = await apiFetch(endpoint, {
                method: 'POST',
                headers: getHeaders(),
                body: formData,
            });
            return readJson(res);
        },
        async deleteCampaign(campaignId: number) {
            const res = await apiFetch(`${API_BASE}/admin/campaigns/${campaignId}`, {
                method: 'DELETE',
                headers: getHeaders(),
            });
            return readJson(res);
        },
        async processOrder(orderId: number, action: 'confirm' | 'reject') {
            const res = await apiFetch(`${API_BASE}/admin/orders/${orderId}/${action}`, {
                method: 'PATCH',
                headers: getHeaders(),
            });
            return readJson(res);
        },
        async getReceipt(orderId: number) {
            const res = await apiFetch(`${API_BASE}/admin/orders/${orderId}/receipt`, { headers: getHeaders() });
            return readJson(res);
        },
        async restock(productId: number, quantity: number, reason: string) {
            const res = await apiFetch(`${API_BASE}/admin/products/${productId}/restock`, {
                method: 'POST',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ quantity, reason }),
            });
            return readJson(res);
        },
        async updatePrices(productId: number, basePriceCOP: number, countryPrices: Record<string, number | null>, confirmAsReal: boolean) {
            const res = await apiFetch(`${API_BASE}/admin/products/${productId}/prices`, {
                method: 'PUT',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({
                    base_price_cop: basePriceCOP,
                    country_prices: countryPrices,
                    confirm_as_real: confirmAsReal,
                }),
            });
            return readJson(res);
        },
        async getProductHistory(productId: number) {
            const res = await apiFetch(`${API_BASE}/admin/products/${productId}/history`, { headers: getHeaders() });
            return readJson(res);
        },
        async uploadProductImage(productId: number, file: File) {
            const formData = new FormData();
            formData.append('image', file);
            const res = await apiFetch(`${API_BASE}/admin/products/${productId}/image`, {
                method: 'POST',
                headers: getHeaders(),
                body: formData,
            });
            return readJson(res);
        },
        async createProduct(formData: FormData) {
            const res = await apiFetch(`${API_BASE}/admin/products`, {
                method: 'POST',
                headers: getHeaders(),
                body: formData,
            });
            return readJson(res);
        },
    },
};
