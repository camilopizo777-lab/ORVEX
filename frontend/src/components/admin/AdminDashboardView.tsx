import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, ClipboardList, FileText, Package, PackagePlus, RefreshCw, RotateCcw, ShoppingBag, TrendingUp, Truck, UserCheck, Users } from 'lucide-react';
import { EmptyState } from '../common/EmptyState';
import { AdminCreditPanel } from './AdminCreditPanel';
import { StatusBadge } from '../common/StatusBadge';
import { CampaignProgress } from './CampaignProgress';
import { HelpTooltip } from '../common/HelpTooltip';
import { SkeletonCards } from '../common/Skeleton';
import { SmartDataTable, type ColumnaTabla } from '../common/SmartDataTable';
import { cardVariants } from '../../motion';
import type {
    AdminSection,
    CategoriaProducto,
    ComisionistaAdmin,
    CotizacionCliente,
    DashboardAdmin,
    DevolucionAdmin,
    MetodoPagoConfigurado,
    MetodoPagoDraft,
    SolicitudB2B,
    Usuario,
} from '../../types';
import type { Campaign } from '../OrvexCampaignCarousel';
import { formatearMontoMercado } from '../../utils/format';
import { apiFetch } from '../../services/api';

export type CampaignDraft = Partial<Campaign> & {
    internal_name?: string;
    status?: string;
    position?: number;
    destination_type?: 'category' | 'url';
    product_category_id?: number | null;
    starts_at?: string | null;
    ends_at?: string | null;
};

interface StockRotationItem {
    product_id: number | null;
    name: string;
    reference: string;
    category: string | null;
    stock: number;
    quantity_sold_30d: number;
    rotation: number;
    days_of_cover: number;
    risk_level: 'critical' | 'warning' | 'healthy' | string;
    recommended_restock_qty: number;
}

interface StockRotationResponse {
    source: 'ai-service' | 'fallback' | string;
    window_days: number;
    summary: { critical: number; warning: number; healthy: number };
    items: StockRotationItem[];
}

interface AdminDashboardViewProps {
    usuarioAutenticado: Usuario;
    reduceMotion: boolean;
    dashboardAdmin: DashboardAdmin | null;
    mensajeAdmin: string;
    seccionAdmin: string;
    onMensajeAdmin: (mensaje: string) => void;
    pedidoReciboAdminId: number | null;
    campaignAdminList: Campaign[];
    campaignDraft: CampaignDraft;
    onCampaignDraftChange: React.Dispatch<React.SetStateAction<CampaignDraft>>;
    campaignImageFile: File | null;
    onCampaignImageChange: (file: File | null) => void;
    campaignSaving: boolean;
    campaignMessage: string;
    campaignError: string;
    onSaveCampaign: (e: React.FormEvent<HTMLFormElement>) => void;
    onCreateCampaign: () => void;
    onDeleteCampaign: (campaign: Campaign) => void;
    categoriasProducto: CategoriaProducto[];
    metodosPagoOrvex: MetodoPagoConfigurado[];
    onMetodosPagoOrvexChange: React.Dispatch<React.SetStateAction<MetodoPagoConfigurado[]>>;
    mensajeMetodosPagoOrvex: string;
    nuevoMetodoPago: MetodoPagoDraft;
    onNuevoMetodoPagoChange: React.Dispatch<React.SetStateAction<MetodoPagoDraft>>;
    guardandoMetodosPago: boolean;
    onSavePaymentMethodsOrvex: () => void;
    cotizacionesAdmin: CotizacionCliente[];
    preciosCotizacionesAdmin: Record<number, Record<string, string>>;
    onPreciosCotizacionesChange: React.Dispatch<React.SetStateAction<Record<number, Record<string, string>>>>;
    guardandoCotizacionAdmin: number | null;
    onUpdateQuoteAdmin: (quote: CotizacionCliente, status: 'quoted' | 'rejected') => void;
    devolucionesAdmin: DevolucionAdmin[];
    devolucionActualizando: number | null;
    onUpdateReturnAdmin: (returnRequest: DevolucionAdmin, status: 'approved' | 'rejected' | 'completed') => void;
    commissionersAdmin: ComisionistaAdmin[];
    commissionerNameDraft: string;
    onCommissionerNameChange: (val: string) => void;
    commissionerEmailDraft: string;
    onCommissionerEmailChange: (val: string) => void;
    commissionerDocumentDraft: string;
    onCommissionerDocumentChange: (val: string) => void;
    commissionerCredential: { name: string; email: string; storeUrl: string } | null;
    commissionerAdminMessage: string;
    savingCommissioner: boolean;
    onCreateCommissioner: (e: React.FormEvent) => void;
    onRevokeCommissioner: (id: number) => void;
    filtroInventario: string;
    onFiltroInventarioChange: (val: string) => void;
    solicitudesB2B: SolicitudB2B[];
    ordenProcesandose: number | null;
    onProcessOrder: (orderId: number, action: 'confirm' | 'reject') => void;
    onProcessB2BRequest: (id: number, decision: 'approve' | 'reject', reason?: string) => void;
    onOpenReceipt: (orderId: number, admin?: boolean) => void;
    onOpenInventoryManagement: (product: DashboardAdmin['inventory'][number]) => void;
    onOpenAddProductModal: () => void;
    onNavigateSection: (section: AdminSection) => void;
}

export function AdminDashboardView({
    usuarioAutenticado,
    reduceMotion,
    dashboardAdmin,
    mensajeAdmin,
    seccionAdmin,
    onMensajeAdmin,
    pedidoReciboAdminId,
    campaignAdminList,
    campaignDraft,
    onCampaignDraftChange,
    campaignImageFile,
    onCampaignImageChange,
    campaignSaving,
    campaignMessage,
    campaignError,
    onSaveCampaign,
    onCreateCampaign,
    onDeleteCampaign,
    categoriasProducto,
    metodosPagoOrvex,
    onMetodosPagoOrvexChange,
    mensajeMetodosPagoOrvex,
    nuevoMetodoPago,
    onNuevoMetodoPagoChange,
    guardandoMetodosPago,
    onSavePaymentMethodsOrvex,
    cotizacionesAdmin,
    preciosCotizacionesAdmin,
    onPreciosCotizacionesChange,
    guardandoCotizacionAdmin,
    onUpdateQuoteAdmin,
    devolucionesAdmin,
    devolucionActualizando,
    onUpdateReturnAdmin,
    commissionersAdmin,
    commissionerNameDraft,
    onCommissionerNameChange,
    commissionerEmailDraft,
    onCommissionerEmailChange,
    commissionerDocumentDraft,
    onCommissionerDocumentChange,
    commissionerCredential,
    commissionerAdminMessage,
    savingCommissioner,
    onCreateCommissioner,
    onRevokeCommissioner,
    filtroInventario,
    onFiltroInventarioChange,
    solicitudesB2B,
    ordenProcesandose,
    onProcessOrder,
    onProcessB2BRequest,
    onOpenReceipt,
    onOpenInventoryManagement,
    onOpenAddProductModal,
    onNavigateSection,
}: AdminDashboardViewProps) {
    const [solicitudARechazar, setSolicitudARechazar] = useState<SolicitudB2B | null>(null);
    const [motivoRechazo, setMotivoRechazo] = useState('');
    const [paisGrafica, setPaisGrafica] = useState('Colombia');
    const [mesGraficaActivo, setMesGraficaActivo] = useState<string | null>(null);
    const tituloCampanaRef = useRef<HTMLInputElement>(null);
    // Defensa ante respuestas parciales: nunca mapear/filtrar un undefined.
    const campañasSeguras = campaignAdminList ?? [];
    const cotizacionesSeguras = cotizacionesAdmin ?? [];
    const devolucionesSeguras = devolucionesAdmin ?? [];
    const comisionistasSeguros = commissionersAdmin ?? [];
    const solicitudesSeguras = solicitudesB2B ?? [];
    const mercadosOficiales = ['Colombia', 'Venezuela', 'Ecuador', 'Panamá'];
    const ventasPais = useMemo(() => dashboardAdmin?.monthly_sales.find(market => market.country === paisGrafica), [dashboardAdmin?.monthly_sales, paisGrafica]);
    const inventarioAdminFiltrado = (dashboardAdmin?.inventory ?? []).filter(product => {
        const query = filtroInventario.trim().toLowerCase();
        return !query || `${product.name} ${product.reference} ${product.category}`.toLowerCase().includes(query);
    });

    const [stockRotation, setStockRotation] = useState<StockRotationResponse | null>(null);
    const [stockRotationLoading, setStockRotationLoading] = useState(false);
    const [stockRotationError, setStockRotationError] = useState('');

    const cargarRotacion = async (): Promise<void> => {
        setStockRotationLoading(true);
        setStockRotationError('');
        try {
            const res = await apiFetch('/api/admin/analytics/stock-rotation');
            const json = (await res.json().catch(() => ({}))) as Partial<StockRotationResponse> & { message?: string };
            if (!res.ok) {
                setStockRotationError(json.message ?? 'No fue posible cargar la predicci?n de inventario.');
                return;
            }
            setStockRotation(json as StockRotationResponse);
        } catch {
            setStockRotationError('No fue posible cargar la predicci?n de inventario.');
        } finally {
            setStockRotationLoading(false);
        }
    };

    useEffect(() => {
        void cargarRotacion();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const rotacionAccionable = (stockRotation?.items ?? []).filter((item) => item.risk_level === 'critical' || item.risk_level === 'warning').slice(0, 8);


    const columnasInventario: ColumnaTabla<DashboardAdmin['inventory'][number]>[] = [
        { clave: 'producto', encabezado: 'Producto', valor: product => product.name, render: product => <strong>{product.name}</strong> },
        { clave: 'referencia', encabezado: 'Referencia (SKU)', valor: product => product.reference, render: product => <code className="inventory-sku">{product.reference}</code> },
        { clave: 'categoria', encabezado: 'Categoría', valor: product => product.category, render: product => product.category },
        {
            clave: 'precio_b2c',
            encabezado: 'Precio B2C (Detal)',
            valor: product => product.country_prices?.Colombia ?? product.base_price_cop ?? 0,
            render: product => {
                const precio = product.country_prices?.Colombia ?? product.base_price_cop;
                return precio === null || precio === undefined ? 'Por confirmar' : formatearMontoMercado(precio, 'COP');
            },
            alineacion: 'right',
        },
        {
            clave: 'precio_b2b',
            encabezado: 'Precio B2B (Mayorista)',
            valor: product => product.base_price_cop ?? 0,
            render: product => product.base_price_cop === null ? 'Por confirmar' : formatearMontoMercado(product.base_price_cop, 'COP'),
            alineacion: 'right',
        },
        {
            clave: 'stock',
            encabezado: 'Stock',
            valor: product => product.stock,
            render: product => (
                <span className={`inventory-stock-badge ${product.is_demo ? 'demo' : product.stock <= 5 ? 'low' : 'available'}`}>
                    {product.is_demo ? '—' : product.stock}
                </span>
            ),
            alineacion: 'center',
        },
        {
            clave: 'acciones',
            encabezado: 'Acciones',
            render: product => <button type="button" className="admin-inventory-manage" onClick={() => onOpenInventoryManagement(product)}>Gestionar</button>,
        },
    ];

    const seccionActiva = seccionAdmin === 'dashboard' ? 'dashboard' : seccionAdmin;
    const idSeccionActiva = `admin-section-${seccionActiva}`;

    // Workspace enfocado: resalta y desplaza a la sección elegida justo arriba.
    useEffect(() => {
        document.querySelectorAll('[data-activa="true"]').forEach(nodo => nodo.removeAttribute('data-activa'));
        const nodo = document.getElementById(idSeccionActiva);
        if (nodo) {
            nodo.setAttribute('data-activa', 'true');
            nodo.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [idSeccionActiva, seccionActiva]);

    return (
        <div key={seccionActiva} className={`admin-dashboard admin-dashboard-enter${seccionActiva !== 'dashboard' ? ' workspace-focused' : ''}`} data-seccion={seccionActiva}>
            {seccionActiva !== 'dashboard' && (
                <button type="button" className="workspace-back" onClick={() => onNavigateSection('dashboard')}>
                    ← Volver al resumen
                </button>
            )}
            {seccionAdmin === 'cartera' && <AdminCreditPanel mensaje={onMensajeAdmin} />}
            <section id="admin-section-dashboard" className="admin-command-center">
                <div className="admin-command-copy">
                    <span className="admin-command-status">
                        <span className="admin-live-dot" aria-hidden="true" /> SISTEMA OPERATIVO
                        <span className="admin-status-divider">·</span>
                        {new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}
                    </span>
                    <span className="admin-eyebrow">CENTRO DE OPERACIONES</span>
                    <h1>Hola, {usuarioAutenticado.nombre.split(/\s+/)[0]}</h1>
                    <p>Tu resumen comercial está listo. Revisa los indicadores críticos y toma acción desde el menú lateral.</p>
                </div>
                <div className="admin-command-actions">
                    <button type="button" className="admin-primary-action" onClick={() => { onNavigateSection('catalog'); onOpenAddProductModal(); window.setTimeout(() => document.getElementById('admin-section-inventory')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0); }}>
                        <PackagePlus size={16} /> Publicar producto
                    </button>
                    <button type="button" className="admin-soft-action" onClick={() => onNavigateSection('customers')}>
                        <Users size={16} /> Revisar solicitudes B2B
                    </button>
                </div>
            </section>

            <section className="admin-kpi-grid" aria-label="Indicadores principales">
                {[
                    { label: 'Ingresos Confirmados COP', value: (() => {
                        const ingresos = dashboardAdmin?.stats?.confirmed_revenue;
                        return ingresos === undefined || ingresos === null ? '—' : formatearMontoMercado(ingresos, 'COP');
                    })(), hint: 'Ventas liquidadas', tone: 'gold', badge: 'En vivo', icono: TrendingUp, destino: 'orders' as AdminSection },
                    { label: 'Ventas confirmadas', value: dashboardAdmin?.stats?.confirmed_orders ?? '—', hint: 'Pedidos aprobados', tone: 'gold', badge: 'En vivo', icono: ShoppingBag, destino: 'orders' as AdminSection },
                    { label: 'Pedidos por despachar', value: dashboardAdmin?.stats?.to_dispatch ?? dashboardAdmin?.stats?.pending_orders ?? '—', hint: 'En bodega / en camino', tone: 'blue', badge: 'Atención', icono: Truck, destino: 'dispatch' as AdminSection },
                    { label: 'Productos activos', value: dashboardAdmin?.stats?.products ?? '—', hint: 'Catálogo publicado', tone: 'green', badge: 'Activo', icono: Package, destino: 'inventory' as AdminSection },
                    { label: 'Alertas de stock', value: dashboardAdmin?.stats?.low_stock ?? '—', hint: 'Cinco unidades o menos', tone: 'rose', badge: 'Revisar', icono: AlertTriangle, destino: 'inventory' as AdminSection },
                ].map(kpi => (
                    <button
                        type="button"
                        className={`admin-kpi-card ${kpi.tone} tone-${kpi.tone}`}
                        key={kpi.label}
                        onClick={() => onNavigateSection(kpi.destino)}
                        aria-label={`${kpi.label}: ${kpi.value}. Abrir sección`}
                    >
                        <div className="kpi-head">
                            <span className="kpi-icon"><kpi.icono size={17} aria-hidden="true" /></span>
                            <span className="kpi-badge">{kpi.badge}</span>
                        </div>
                        <span className="kpi-label">{kpi.label}</span>
                        <strong>{kpi.value}</strong>
                        <small>{kpi.hint}</small>
                    </button>
                ))}
            </section>

            <section id="admin-section-ai-rotation" className="admin-panel-section admin-ai-rotation-section" aria-labelledby="admin-ai-rotation-title">
                <div className="admin-section-heading">
                    <div>
                        <span className="admin-eyebrow">IA CONSULTIVA ? REPOSICI?N INTELIGENTE</span>
                        <h2 id="admin-ai-rotation-title">Riesgo de quiebre de stock</h2>
                        <p className="admin-section-description">Predicci?n basada en ventas/movimientos recientes (30 d?as). Sugerencia consultiva: no ejecuta cambios autom?ticos.</p>
                    </div>
                    <div className="campaign-admin-heading-actions">
                        <span className="admin-count-pill">{stockRotation?.source === 'ai-service' ? 'IA activa' : 'Fallback determin?stico'}</span>
                        <button type="button" className="admin-soft-action" onClick={() => void cargarRotacion()} disabled={stockRotationLoading}>
                            <RefreshCw size={15} className={stockRotationLoading ? 'orvex-spin' : ''} aria-hidden="true" /> Actualizar
                        </button>
                    </div>
                </div>

                {stockRotationError ? <p className="admin-form-error" role="alert">{stockRotationError}</p> : null}

                {stockRotationLoading && !stockRotation ? (
                    <SkeletonCards cantidad={3} />
                ) : (
                    <>
                        <div className="admin-kpi-grid admin-ai-rotation-kpis" aria-label="Resumen de riesgo de inventario">
                            {[
                                { label: 'Cr?tico (? 7 d?as)', value: stockRotation?.summary.critical ?? 0, tone: 'rose' },
                                { label: 'Alerta (? 21 d?as)', value: stockRotation?.summary.warning ?? 0, tone: 'gold' },
                                { label: 'Saludable', value: stockRotation?.summary.healthy ?? 0, tone: 'green' },
                            ].map((item, idx) => (
                                <motion.article
                                    key={item.label}
                                    className={`admin-kpi-card ${item.tone} tone-${item.tone}`}
                                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={reduceMotion ? { duration: 0 } : { duration: 0.2, delay: idx * 0.04 }}
                                >
                                    <span className="kpi-label">{item.label}</span>
                                    <strong>{item.value}</strong>
                                    <small>productos</small>
                                </motion.article>
                            ))}
                        </div>

                        {rotacionAccionable.length === 0 ? (
                            <EmptyState titulo="Sin riesgo cr?tico de quiebre" mensaje="No hay productos en riesgo cr?tico/alerta con la ventana actual. Revisa el inventario para ver el detalle completo." icono={Package} />
                        ) : (
                            <div className="admin-quote-list admin-ai-rotation-list">
                                <AnimatePresence initial={false}>
                                    {rotacionAccionable.map((item, index) => {
                                        const product = (dashboardAdmin?.inventory ?? []).find((p) => p.reference === item.reference || p.id === item.product_id);
                                        const tone = item.risk_level === 'critical' ? 'rojo' : 'dorado';
                                        const label = item.risk_level === 'critical' ? 'Cr?tico' : 'Alerta';
                                        return (
                                            <motion.article
                                                className="admin-quote-card admin-ai-rotation-card"
                                                key={`${item.reference}-${item.product_id ?? 'x'}`}
                                                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                                                transition={reduceMotion ? { duration: 0 } : { duration: 0.2, delay: Math.min(index, 6) * 0.03 }}
                                            >
                                                <div className="admin-order-header">
                                                    <div>
                                                        <strong>{item.name}</strong>
                                                        <span>Ref. {item.reference}{item.category ? ` ? ${item.category}` : ''}</span>
                                                    </div>
                                                    <StatusBadge texto={label} tono={tone} />
                                                </div>
                                                <div className="admin-ai-rotation-metrics">
                                                    <span><b>Stock actual:</b> {item.stock}</span>
                                                    <span><b>Vendidas (30d):</b> {item.quantity_sold_30d}</span>
                                                    <span><b>Cobertura:</b> {item.days_of_cover} d?as</span>
                                                    <span><b>Sugerido reponer:</b> {item.recommended_restock_qty} uds</span>
                                                </div>
                                                <div className="admin-order-actions">
                                                    <button
                                                        type="button"
                                                        className="admin-primary-action"
                                                        onClick={() => {
                                                            if (product) {
                                                                onOpenInventoryManagement(product);
                                                            } else {
                                                                onNavigateSection('inventory');
                                                            }
                                                        }}
                                                    >
                                                        Reabastecer
                                                    </button>
                                                    <button type="button" className="admin-soft-action" onClick={() => onNavigateSection('inventory')}>
                                                        Ver inventario
                                                    </button>
                                                </div>
                                            </motion.article>
                                        );
                                    })}
                                </AnimatePresence>
                            </div>
                        )}
                    </>
                )}
            </section>

            <section id="admin-section-campaigns" className="admin-panel-section campaign-admin-section">
                <div className="admin-section-heading">
                    <div>
                        <span className="admin-eyebrow">CONTENIDO COMERCIAL</span>
                        <h2>Carrusel y campañas destacadas</h2>
                        <p className="admin-section-description">Controla las cinco posiciones del carrusel, sus destinos, vigencia e imágenes 16:9.</p>
                    </div>
                    <div className="campaign-admin-heading-actions">
                        <span className="admin-count-pill">{campañasSeguras.length} campañas</span>
                        <button
                            type="button"
                            className="admin-soft-action"
                            onClick={onCreateCampaign}
                        >
                            Nueva campaña
                        </button>
                    </div>
                </div>
                <CampaignProgress
                    campañas={campaignAdminList}
                    onSeleccionar={campaign => {
                        onCampaignDraftChange({ ...campaign, product_category_id: categoriasProducto.find(cat => cat.name === campaign.category?.name)?.id });
                        onCampaignImageChange(null);
                    }}
                />
                {campañasSeguras.length < 5 && (
                    <p className="admin-guidance" role="alert">Faltan {5 - campañasSeguras.length} campañas publicadas y vigentes para ocupar las cinco posiciones recomendadas.</p>
                )}
                {campaignError ? <p className="admin-form-error" role="alert">{campaignError}</p> : null}
                {campaignMessage ? <p className="admin-form-success" role="status">{campaignMessage}</p> : null}
                <form className="campaign-admin-form" onSubmit={onSaveCampaign}>
                    <label>Nombre interno<input required placeholder="Ej. ofertas-noviembre" value={campaignDraft.internal_name ?? ''} onChange={e => onCampaignDraftChange((c: CampaignDraft) => ({ ...c, internal_name: e.target.value }))} /></label>
                    <label>Título visible<input ref={tituloCampanaRef} autoFocus={seccionAdmin === 'campaigns' && !campaignDraft.id} required placeholder="Título del banner" value={campaignDraft.title ?? ''} onChange={e => onCampaignDraftChange((c: CampaignDraft) => ({ ...c, title: e.target.value }))} /></label>
                    <label>Subtítulo<input placeholder="Mensaje corto de apoyo" value={campaignDraft.subtitle ?? ''} onChange={e => onCampaignDraftChange((c: CampaignDraft) => ({ ...c, subtitle: e.target.value }))} /></label>
                    <label>Texto del botón<input required placeholder="Ver colección" value={campaignDraft.button_text ?? ''} onChange={e => onCampaignDraftChange((c: CampaignDraft) => ({ ...c, button_text: e.target.value }))} /></label>
                    <label className="campaign-file-field">
                        Imagen 16:9
                        <span className="campaign-file-drop">
                            <span className="campaign-file-drop-icon" aria-hidden="true">＋</span>
                            <span className="campaign-file-drop-text">{campaignImageFile?.name ?? (campaignDraft.image_url ? 'Imagen actual conservada' : 'Selecciona una imagen')}</span>
                            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => onCampaignImageChange(e.target.files?.[0] ?? null)} />
                        </span>
                        <small>JPG, PNG o WebP · mínimo 800×450</small>
                    </label>
                    <label><span className="orvex-field-label">Texto alternativo<HelpTooltip texto="Descripción de la imagen para lectores de pantalla." /></span><input placeholder="Descripción accesible de la imagen" value={campaignDraft.image_alt ?? ''} onChange={e => onCampaignDraftChange((c: CampaignDraft) => ({ ...c, image_alt: e.target.value }))} /></label>
                    <label className="campaign-field-wide">Descripción<textarea rows={2} placeholder="Mensaje comercial ampliado" value={campaignDraft.description ?? ''} onChange={e => onCampaignDraftChange((c: CampaignDraft) => ({ ...c, description: e.target.value }))} /></label>
                    <label>Destino<select value={campaignDraft.destination_type ?? 'category'} onChange={e => onCampaignDraftChange((c: CampaignDraft) => ({ ...c, destination_type: e.target.value as 'category' | 'url' }))}><option value="category">Categoría</option><option value="url">URL externa</option></select></label>
                    {campaignDraft.destination_type === 'category' ? (
                        <label>Categoría<select required value={campaignDraft.product_category_id ?? ''} onChange={e => onCampaignDraftChange((c: CampaignDraft) => ({ ...c, product_category_id: Number(e.target.value) }))}><option value="">Selecciona categoría</option>{categoriasProducto.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
                    ) : (
                        <label className="campaign-field-wide">URL de destino<input required placeholder="https://..." value={campaignDraft.destination_url ?? ''} onChange={e => onCampaignDraftChange((c: CampaignDraft) => ({ ...c, destination_url: e.target.value }))} /></label>
                    )}
                    <label><span className="orvex-field-label">Posición<HelpTooltip texto="Orden de 0 a 4 en el carrusel. La posición 0 es la primera." /></span><input type="number" min="0" max="999" placeholder="0" value={campaignDraft.position ?? 0} onChange={e => onCampaignDraftChange((c: CampaignDraft) => ({ ...c, position: Number(e.target.value) }))} /></label>
                    <label>Estado<select value={campaignDraft.status ?? 'draft'} onChange={e => onCampaignDraftChange((c: CampaignDraft) => ({ ...c, status: e.target.value }))}><option value="draft">Borrador</option><option value="published">Publicada</option><option value="paused">Pausada</option></select></label>
                    <label><span className="orvex-field-label">Inicio<HelpTooltip texto="Si lo dejas vacío, la campaña está vigente desde ahora." /></span><input type="datetime-local" value={campaignDraft.starts_at ?? ''} onChange={e => onCampaignDraftChange((c: CampaignDraft) => ({ ...c, starts_at: e.target.value || null }))} /></label>
                    <label><span className="orvex-field-label">Fin<HelpTooltip texto="Si lo dejas vacío, la campaña no tiene fecha de vencimiento." /></span><input type="datetime-local" value={campaignDraft.ends_at ?? ''} onChange={e => onCampaignDraftChange((c: CampaignDraft) => ({ ...c, ends_at: e.target.value || null }))} /></label>
                    <div className="campaign-form-actions">
                        <button type="submit" className="admin-primary-action" disabled={campaignSaving}>
                            {campaignSaving ? 'Guardando…' : campaignDraft.id ? 'Guardar cambios' : 'Crear campaña'}
                        </button>
                        {campaignDraft.id ? (
                            <button
                                type="button"
                                className="admin-soft-action"
                                onClick={() => {
                                    onCampaignDraftChange({ status: 'draft', destination_type: 'category', position: campañasSeguras.length, button_text: 'Explorar' });
                                    onCampaignImageChange(null);
                                }}
                            >
                                Cancelar edición
                            </button>
                        ) : null}
                    </div>
                </form>
                <div className="campaign-admin-list">
                    {campañasSeguras.map(campaign => (
                        <article key={campaign.id} className="campaign-admin-row">
                            <div className="campaign-admin-preview">{campaign.image_url ? <img src={campaign.image_url} alt="" /> : <span>Sin imagen</span>}</div>
                            <div className="campaign-admin-info">
                                <strong>{campaign.title}</strong>
                                <span>{campaign.internal_name ?? 'Sin nombre interno'} · Posición {campaign.position ?? 0}</span>
                                <small>{campaign.category?.name ?? campaign.destination_url ?? 'Sin destino'} · <StatusBadge texto={campaign.status === 'published' ? 'Publicada' : campaign.status === 'paused' ? 'Pausada' : 'Borrador'} tono={campaign.status === 'published' ? 'verde' : campaign.status === 'paused' ? 'dorado' : 'gris'} /></small>
                            </div>
                            <div className="campaign-admin-actions">
                                <button
                                    type="button"
                                    className="admin-soft-action"
                                    onClick={() => {
                                        onCampaignDraftChange({ ...campaign, product_category_id: categoriasProducto.find(cat => cat.name === campaign.category?.name)?.id });
                                        onCampaignImageChange(null);
                                    }}
                                >
                                    Editar
                                </button>
                                <button type="button" className="admin-danger-action" onClick={() => onDeleteCampaign(campaign)}>
                                    Eliminar
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            <section id="admin-section-summary-details" className="admin-page-heading">
                <div>
                    <span className="admin-eyebrow">ORVEX · OPERACIONES</span>
                    <h1>Panel de administración</h1>
                    <p>Inventario, solicitudes B2B y ventas confirmadas · {usuarioAutenticado.idCorporativo}</p>
                </div>
                <button type="button" className="admin-primary-action" onClick={onOpenAddProductModal}>＋ Publicar producto</button>
            </section>

            {mensajeAdmin && (
                <div className="admin-status-message" role="status">
                    <span>{mensajeAdmin}</span>
                    {pedidoReciboAdminId !== null && (
                        <button type="button" onClick={() => onOpenReceipt(pedidoReciboAdminId, true)}>
                            Ver comprobante comercial
                        </button>
                    )}
                </div>
            )}

            <section id="admin-section-payments" className="admin-panel-section store-payment-admin-section">
                <div className="admin-panel-heading">
                    <div><span className="admin-eyebrow">COBROS DE ORVEX</span><h2>Métodos de pago mayorista</h2></div>
                </div>
                <p>Configura instrucciones manuales que se muestran en pedidos al catálogo principal de ORVEX. Las cuentas bancarias son públicas para compradores; nunca guardes contraseñas o claves aquí.</p>
                {mensajeMetodosPagoOrvex && <p className="admin-status-message" role="status">{mensajeMetodosPagoOrvex}</p>}
                <div className="admin-wompi-active" role="status">
                    <span className="admin-wompi-icon"><CheckCircle2 size={18} /></span>
                    <div>
                        <strong>Pasarela Activa · Wompi Bancolombia</strong>
                        <small>Nequi, PSE, Tarjetas · Firma SHA-256 verificada</small>
                    </div>
                </div>
                <div className="store-payment-config-list">
                    {metodosPagoOrvex.map(method => (
                        <article className="store-payment-config-card" key={method.id}>
                            <div>
                                <strong>{method.method === 'wompi' ? 'Wompi Colombia · Pago en Línea' : `${method.label} · ${method.country}`}</strong>
                                <p>{method.method === 'wompi' ? 'Nequi, PSE, tarjetas de crédito y débito · confirmación inmediata.' : method.instructions}</p>
                            </div>
                            <button type="button" className="admin-secondary-action" onClick={() => onMetodosPagoOrvexChange(c => c.filter(item => item.id !== method.id))}>Quitar</button>
                        </article>
                    ))}
                </div>
                <div className="store-payment-config-form">
                    <label>País<select value={nuevoMetodoPago.country} onChange={e => onNuevoMetodoPagoChange(c => ({ ...c, country: e.target.value as MetodoPagoDraft['country'] }))}>
                        <option>Colombia</option><option>Venezuela</option><option>Ecuador</option><option>Panamá</option>
                    </select></label>
                    <label>Tipo<select value={nuevoMetodoPago.method} onChange={e => onNuevoMetodoPagoChange(c => ({ ...c, method: e.target.value as MetodoPagoDraft['method'] }))}>
                        <option value="bank_transfer">Transferencia / cuenta bancaria</option><option value="bank_deposit">Depósito bancario</option>
                    </select></label>
                    <label>Nombre visible<input maxLength={100} value={nuevoMetodoPago.label} onChange={e => onNuevoMetodoPagoChange(c => ({ ...c, label: e.target.value }))} placeholder="Ej. Transferencia bancaria" /></label>
                    <label>Instrucciones<textarea maxLength={2000} rows={3} value={nuevoMetodoPago.instructions} onChange={e => onNuevoMetodoPagoChange(c => ({ ...c, instructions: e.target.value }))} placeholder="Datos confirmados para que el cliente B2B pague a ORVEX" /></label>
                    <button type="button" className="receipt-action-button" disabled={guardandoMetodosPago} onClick={onSavePaymentMethodsOrvex}>{guardandoMetodosPago ? 'Guardando…' : 'Guardar métodos de ORVEX'}</button>
                </div>
            </section>

            <section id="admin-section-quotes" className="admin-panel-section admin-quotes-section">
                <div className="admin-section-heading">
                    <div><span className="admin-eyebrow">NEGOCIACIÓN B2B</span><h2>Solicitudes de cotización</h2></div>
                    <span className="admin-count-pill">{cotizacionesSeguras.filter(quote => quote.status === 'pending').length}</span>
                </div>
                <p className="admin-guidance">Cotiza por línea sin reservar inventario. Solo una orden confirmada actualiza stock y genera comprobante.</p>
                {cotizacionesSeguras.length === 0 ? (
                    <EmptyState titulo="Sin cotizaciones" mensaje="No hay solicitudes de cotización pendientes." icono={FileText} />
                ) : (
                    <div className="admin-quote-list">
                        {cotizacionesSeguras.map(quote => (
                            <article className="admin-quote-card" key={quote.id}>
                                <div className="admin-order-header">
                                    <div><strong>{quote.number}</strong><span>{quote.customer?.name ?? 'Cliente'} · {quote.customer?.email ?? ''}</span></div>
                                    <StatusBadge texto={quote.status === 'quoted' ? 'Cotizada' : quote.status === 'accepted' ? 'Aceptada' : quote.status === 'rejected' ? 'Rechazada' : 'En revisión'} tono={quote.status === 'accepted' ? 'verde' : quote.status === 'rejected' ? 'rojo' : quote.status === 'quoted' ? 'azul' : 'dorado'} />
                                </div>
                                <p className="admin-order-meta">{quote.country} · {new Date(quote.created_at).toLocaleString('es')}</p>
                                <div className="admin-quote-items">
                                    {quote.items.map(item => (
                                        <label key={item.id}>
                                            <span>{item.quantity} × {item.name}<small>Ref. {item.reference}</small></span>
                                            <input
                                                type="number"
                                                min="0"
                                                aria-label={`Precio de ${item.name}`}
                                                value={preciosCotizacionesAdmin[quote.id]?.[item.id] ?? ''}
                                                onChange={e => onPreciosCotizacionesChange(c => ({
                                                    ...c,
                                                    [quote.id]: { ...c[quote.id], [item.id]: e.target.value },
                                                }))}
                                            />
                                        </label>
                                    ))}
                                </div>
                                <div className="admin-order-actions">
                                    <button type="button" className="admin-primary-action" disabled={guardandoCotizacionAdmin === quote.id || quote.status === 'accepted' || quote.status === 'rejected'} onClick={() => onUpdateQuoteAdmin(quote, 'quoted')}>Enviar cotización</button>
                                    <button type="button" className="admin-secondary-action" disabled={guardandoCotizacionAdmin === quote.id || quote.status === 'accepted' || quote.status === 'rejected'} onClick={() => onUpdateQuoteAdmin(quote, 'rejected')}>Rechazar solicitud</button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            <section id="admin-section-returns" className="admin-panel-section admin-returns-section">
                <div className="admin-section-heading">
                    <div><span className="admin-eyebrow">POSVENTA</span><h2>Solicitudes de devolución</h2></div>
                    <span className="admin-count-pill">{devolucionesSeguras.filter(item => item.status === 'pending').length}</span>
                </div>
                <p className="admin-guidance">Revisa pedidos confirmados y actualiza el estado de la solicitud. La aprobación no reembolsa automáticamente ni modifica inventario sin una operación posterior autorizada.</p>
                {devolucionesSeguras.length === 0 ? <EmptyState titulo="Sin devoluciones" mensaje="No hay solicitudes de devolución pendientes." icono={RotateCcw} /> : (
                    <div className="admin-returns-list">
                        {devolucionesSeguras.map(returnRequest => (
                            <article className="admin-return-card" key={returnRequest.id}>
                                <div className="admin-order-header">
                                    <div><strong>Solicitud #{returnRequest.id} · {returnRequest.order_number}</strong><span>{returnRequest.customer?.name ?? 'Cliente'} · {returnRequest.customer?.email ?? ''}</span></div>
                                    <StatusBadge texto={returnRequest.status === 'approved' ? 'Aprobada' : returnRequest.status === 'rejected' ? 'Rechazada' : returnRequest.status === 'completed' ? 'Completada' : 'Pendiente'} tono={returnRequest.status === 'approved' || returnRequest.status === 'completed' ? 'verde' : returnRequest.status === 'rejected' ? 'rojo' : 'dorado'} />
                                </div>
                                <p className="admin-order-meta">{returnRequest.reason} · {new Date(returnRequest.created_at).toLocaleString('es')}</p>
                                {returnRequest.description && <p className="quote-note">{returnRequest.description}</p>}
                                <div className="admin-order-actions">
                                    <button type="button" className="admin-primary-action" disabled={devolucionActualizando === returnRequest.id || returnRequest.status !== 'pending'} onClick={() => onUpdateReturnAdmin(returnRequest, 'approved')}>Aprobar</button>
                                    <button type="button" className="admin-secondary-action" disabled={devolucionActualizando === returnRequest.id || returnRequest.status !== 'pending'} onClick={() => onUpdateReturnAdmin(returnRequest, 'rejected')}>Rechazar</button>
                                    {returnRequest.status === 'approved' && <button type="button" className="admin-secondary-action" disabled={devolucionActualizando === returnRequest.id} onClick={() => onUpdateReturnAdmin(returnRequest, 'completed')}>Marcar completada</button>}
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            <section id="admin-section-commissioners" className="admin-panel-section commissioner-admin-section">
                <div className="admin-section-heading">
                    <div><span className="admin-eyebrow">ORVEX PRINCIPAL · COMISIÓN 5%</span><h2>Comisionista de la Tienda Principal ORVEX</h2></div>
                    <span className="admin-count-pill">{comisionistasSeguros.length ? '1 activo' : '0 activos'}</span>
                </div>
                <p className="admin-guidance">Solo puede existir un comisionista activo para ORVEX Principal. Las tiendas B2B administran su propio comisionista desde “Gestionar mi tienda”.</p>
                {commissionerAdminMessage && <p className="admin-status-message" role="status">{commissionerAdminMessage}</p>}
                {commissionerCredential && (
                    <aside className="commissioner-credential-notice" role="status">
                        <strong>Acceso de {commissionerCredential.name}</strong>
                        <span>Enviamos las credenciales temporales de {commissionerCredential.email} por correo.</span>
                        <span>Tienda asignada: <a href={commissionerCredential.storeUrl}>{commissionerCredential.storeUrl}</a></span>
                    </aside>
                )}
                {comisionistasSeguros[0] ? (
                    <article className="commissioner-admin-card">
                        <div className="commissioner-admin-identity">
                            <strong>{comisionistasSeguros[0].name}</strong>
                            <span>{comisionistasSeguros[0].email}</span>
                            <span>Asignado exclusivamente a ORVEX Principal · comisión 5%</span>
                            {comisionistasSeguros[0].must_change_password && <small>Debe cambiar la clave temporal al iniciar sesión.</small>}
                        </div>
                        <button type="button" className="admin-secondary-action" disabled={savingCommissioner} onClick={() => onRevokeCommissioner(comisionistasSeguros[0].id)}>Revocar asignación</button>
                    </article>
                ) : (
                    <>
                        <EmptyState titulo="Sin comisionista activo" mensaje="Asigna una sola persona a ORVEX Principal. Su acceso y credenciales se enviarán al correo indicado." icono={Users} />
                        <form className="commissioner-admin-form" onSubmit={onCreateCommissioner}>
                            <label>Nombres y apellidos<input required maxLength={255} value={commissionerNameDraft} onChange={e => onCommissionerNameChange(e.target.value)} /></label>
                            <label>Correo electrónico real<input required type="email" maxLength={255} value={commissionerEmailDraft} onChange={e => onCommissionerEmailChange(e.target.value)} /></label>
                            <label>Cédula de ciudadanía<input required maxLength={80} value={commissionerDocumentDraft} onChange={e => onCommissionerDocumentChange(e.target.value)} /></label>
                            <button className="admin-primary-action" type="submit" disabled={savingCommissioner}>{savingCommissioner ? 'Asignando…' : '＋ Asignar comisionista a ORVEX Principal'}</button>
                        </form>
                    </>
                )}
            </section>

            <section id="admin-section-orders" className="admin-panel-section">
                <div className="admin-section-heading">
                    <div><span className="admin-eyebrow">REVISIÓN COMERCIAL</span><h2>Pedidos pendientes</h2></div>
                    <span className="admin-count-pill">{dashboardAdmin?.pending_orders.length ?? 0}</span>
                </div>
                <p className="admin-guidance">Confirma una venta solo después de verificar el pago por tu canal real. Al confirmarla, el sistema descuenta el stock de forma segura.</p>
                {!dashboardAdmin ? (
                    <SkeletonCards cantidad={3} />
                ) : dashboardAdmin.pending_orders.length === 0 ? (
                    <EmptyState titulo="Sin pedidos por revisar" mensaje="No hay pedidos esperando revisión." icono={ClipboardList} />
                ) : (
                    <div className="admin-order-list">
                        <AnimatePresence initial={false}>
                            {dashboardAdmin.pending_orders.map((order, index) => (
                                <motion.article
                                    className="admin-order-card"
                                    key={order.id}
                                    variants={reduceMotion ? undefined : cardVariants}
                                    custom={index}
                                    initial={reduceMotion ? false : 'hidden'}
                                    animate={reduceMotion ? undefined : 'visible'}
                                    exit={reduceMotion ? undefined : 'exit'}
                                >
                                    <div className="admin-order-header">
                                        <div><strong>{order.number}</strong><span>{order.customer?.name ?? 'Cliente'} · {order.customer?.email ?? ''}</span></div>
                                        <strong className="admin-order-total">{formatearMontoMercado(order.total, order.currency)}</strong>
                                    </div>
                                    <p className="admin-order-meta">{order.country} · {new Date(order.created_at).toLocaleString('es')}</p>
                                    <ul className="admin-order-items">
                                        {order.items.map(item => <li key={`${order.id}-${item.product_id}`}>{item.quantity} × {item.name} <span>Ref. {item.reference}</span></li>)}
                                    </ul>
                                    <div className="admin-order-actions">
                                        <button disabled={ordenProcesandose !== null} onClick={() => onProcessOrder(order.id, 'confirm')}>Confirmar venta (pago verificado)</button>
                                        <button disabled={ordenProcesandose !== null} onClick={() => onProcessOrder(order.id, 'reject')}>Rechazar pedido</button>
                                    </div>
                                </motion.article>
                            ))}
                        </AnimatePresence>
                    </div>
                )}
            </section>

            <section id="admin-section-sales" className="admin-panel-section admin-executive-chart">
                <div className="admin-section-heading">
                    <div><span className="admin-eyebrow">TENDENCIA · ÚLTIMOS 12 MESES</span><h2>Ventas por mes y mercado</h2><p>Ventas confirmadas exclusivas de ORVEX por país (no incluye tiendas B2B externas).</p></div>
                    <span className="admin-count-pill">Solo datos ORVEX</span>
                </div>
                <div className="admin-market-tabs" role="tablist" aria-label="Mercados oficiales ORVEX">
                    {mercadosOficiales.map(country => <button type="button" role="tab" aria-selected={paisGrafica === country} className={paisGrafica === country ? 'is-active' : ''} key={country} onClick={() => setPaisGrafica(country)}>{country}{country === 'Colombia' && ventasPais ? ` · ${ventasPais.currency}` : ''}</button>)}
                </div>
                {!dashboardAdmin ? (
                    <SkeletonCards cantidad={2} />
                ) : !ventasPais ? (
                    <EmptyState titulo={`Sin ventas en ${paisGrafica}`} mensaje="No hay ventas confirmadas en este mercado durante el periodo." icono={TrendingUp} />
                ) : (
                    <div className="admin-market-grid">
                        {[ventasPais].map(market => {
                            const maxRevenue = Math.max(1, ...market.months.map(m => m.revenue));
                            return (
                                <article className="admin-market-card" key={`${market.country}-${market.currency}`}>
                                    <div className="admin-market-heading">
                                        <div><strong>{market.country}</strong><span>{market.currency} · {market.total_orders} ventas · {market.total_units} unidades</span></div>
                                        <strong>{formatearMontoMercado(market.total_revenue, market.currency)}</strong>
                                    </div>
                                    <div className="admin-chart-scroll">
                                        <svg className="admin-sales-chart" viewBox="0 0 840 190" role="img" aria-label={`Ingresos mensuales en ${market.currency} para ${market.country}`}>
                                            <line x1="20" y1="142" x2="820" y2="142" className="admin-chart-axis" />
                                            {market.months.map((month, index) => {
                                                const barHeight = month.revenue > 0 ? Math.max(4, month.revenue / maxRevenue * 106) : 0;
                                                const x = 28 + index * 65;
                                                const y = 142 - barHeight;
                                                return (
                                                    <g key={month.key} tabIndex={0} role="button" aria-label={`${month.label}: ${formatearMontoMercado(month.revenue, market.currency)}, ${month.orders} ventas, ${month.units} unidades`} onMouseEnter={() => setMesGraficaActivo(month.key)} onMouseLeave={() => setMesGraficaActivo(null)} onFocus={() => setMesGraficaActivo(month.key)} onBlur={() => setMesGraficaActivo(null)} onTouchStart={() => setMesGraficaActivo(month.key)}>
                                                        <title>{month.label}: {formatearMontoMercado(month.revenue, market.currency)} · {month.orders} ventas · {month.units} unidades</title>
                                                        <rect x={x} y={y} width="36" height={barHeight} rx="6" className={month.revenue > 0 ? 'admin-chart-bar' : 'admin-chart-bar-empty'} />
                                                        {mesGraficaActivo === month.key && <g className="admin-executive-tooltip"><rect x={Math.min(640, Math.max(0, x - 65))} y={Math.max(4, y - 58)} width="190" height="48" rx="8"/><text x={Math.min(650, Math.max(10, x - 55))} y={Math.max(23, y - 37)}>{month.label} · {formatearMontoMercado(month.revenue, market.currency)}</text><text x={Math.min(650, Math.max(10, x - 55))} y={Math.max(40, y - 17)}>{month.orders} ventas · {month.units} unidades</text></g>}
                                                        <text x={x + 18} y="164" textAnchor="middle" className="admin-chart-label">{month.label}</text>
                                                    </g>
                                                );
                                            })}
                                        </svg>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            <section id="admin-section-inventory" className="admin-panel-section">
                <div className="admin-section-heading">
                    <div><span className="admin-eyebrow">CATÁLOGO</span><h2>Inventario y niveles de stock</h2></div>
                    <div className="admin-inventory-heading-actions">
                        <span className="admin-count-pill">{dashboardAdmin?.inventory.length ?? 0} productos</span>
                        <button type="button" className="admin-soft-action" onClick={() => onOpenAddProductModal()}>+ Nueva categoría</button>
                        <button type="button" className="admin-primary-action" onClick={onOpenAddProductModal}>
                            <PackagePlus size={15} /> Publicar producto
                        </button>
                    </div>
                </div>
                <label className="admin-inventory-search">
                    <span aria-hidden="true">⌕</span>
                    <input type="search" value={filtroInventario} onChange={e => onFiltroInventarioChange(e.target.value)} placeholder="Buscar por producto, referencia o categoría" />
                </label>
                <SmartDataTable
                    datos={inventarioAdminFiltrado}
                    columnas={columnasInventario}
                    claveFila={product => product.id}
                    searchKeys={product => [product.name, product.reference, product.category]}
                    minWidth={880}
                    pageSize={10}
                    ocultarBuscador
                    tituloVacio="Sin productos"
                    mensajeVacio="No hay productos que coincidan con la búsqueda."
                    iconoVacio={Package}
                />
            </section>

            <section id="admin-section-customers" className="admin-panel-section">
                <div className="admin-section-heading">
                    <div><span className="admin-eyebrow">KYB · DEBIDA DILIGENCIA</span><h2>Solicitudes mayoristas</h2></div>
                    <span className="admin-count-pill">{solicitudesSeguras.length}</span>
                </div>
                <div className="admin-customer-status-tabs" aria-label="Estado de clientes B2B">
                    <span className="is-active"><UserCheck size={15} /> Pendientes verificados <b>{solicitudesSeguras.length}</b></span>
                </div>
                {solicitudesSeguras.length === 0 ? (
                    <EmptyState titulo="Sin solicitudes" mensaje="No hay solicitudes pendientes de revisión." icono={UserCheck} />
                ) : (
                    <div className="admin-order-list">
                        {solicitudesSeguras.map(solicitud => (
                            <article className="admin-order-card" key={solicitud.id}>
                                <div className="admin-order-header">
                                    <div><strong>{solicitud.store?.name ?? solicitud.name}</strong><span>{solicitud.store?.slug ? `/${solicitud.store.slug} · ` : ''}{solicitud.name} · {solicitud.email} · Correo verificado</span></div>
                                    <div className="admin-customer-card-meta"><StatusBadge texto="En revisión" tono="dorado" /><span className="admin-order-meta">{new Date(solicitud.created_at).toLocaleDateString('es')}</span></div>
                                </div>
                                {solicitud.store ? (
                                    <div className="kyb-dossier-grid">
                                        <p><b>NIT / Documento</b><span>{solicitud.store.tax_id || 'No indicado'}</span></p>
                                        <p><b>Etapa</b><span>{({ company_established: 'Empresa constituida', active_store: 'Tienda activa', launching: 'Emprendimiento en lanzamiento' } as Record<string, string>)[solicitud.store.business_stage ?? ''] ?? 'No indicada'}</span></p>
                                        <p><b>Volumen estimado</b><span>{solicitud.store.monthly_volume || 'No indicado'} uds/mes</span></p>
                                        <p><b>Ubicación</b><span>{[solicitud.store.city, solicitud.store.country].filter(Boolean).join(', ') || 'No indicada'}</span></p>
                                        <p className="kyb-dossier-channels"><b>Canales de venta</b><span>{solicitud.store.sales_channels?.length ? solicitud.store.sales_channels.map(channel => <em key={channel}>{channel}</em>) : 'No indicados'}</span></p>
                                        {solicitud.store.business_description && <p className="kyb-dossier-channels"><b>Descripción</b><span>{solicitud.store.business_description}</span></p>}
                                    </div>
                                ) : <p>La ficha comercial no está disponible.</p>}
                                <div className="admin-order-actions">
                                    {solicitud.store?.whatsapp && <a href={`https://wa.me/${solicitud.store.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">WhatsApp</a>}
                                    {solicitud.store?.social_url && <a href={solicitud.store.social_url} target="_blank" rel="noreferrer">Red social / Web</a>}
                                </div>
                                <div className="admin-order-actions">
                                    <button onClick={() => onProcessB2BRequest(solicitud.id, 'approve')}>Aprobar y Activar Tienda</button>
                                    <button onClick={() => { setSolicitudARechazar(solicitud); setMotivoRechazo(''); }}>Rechazar Solicitud</button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
                {solicitudARechazar && (
                    <div className="admin-modal-backdrop" role="presentation" onClick={() => setSolicitudARechazar(null)}>
                        <form className="admin-modal-card kyb-reject-modal" role="dialog" aria-modal="true" aria-labelledby="kyb-reject-title" onClick={event => event.stopPropagation()} onSubmit={event => {
                            event.preventDefault();
                            onProcessB2BRequest(solicitudARechazar.id, 'reject', motivoRechazo);
                            setSolicitudARechazar(null);
                        }}>
                            <h3 id="kyb-reject-title">Rechazar solicitud KYB</h3>
                            <p>El motivo se enviará al correo del titular para que conozca la decisión.</p>
                            <label>Motivo (opcional)<textarea value={motivoRechazo} onChange={event => setMotivoRechazo(event.target.value)} maxLength={1000} rows={4} /></label>
                            <div className="admin-order-actions">
                                <button type="button" onClick={() => setSolicitudARechazar(null)}>Cancelar</button>
                                <button type="submit">Confirmar rechazo</button>
                            </div>
                        </form>
                    </div>
                )}
            </section>
        </div>
    );
}
