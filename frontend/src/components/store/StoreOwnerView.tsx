import { Bell, Boxes, ChevronDown, ClipboardList, LayoutDashboard, LogOut, Menu, Package, Palette, Search, ShoppingBag, Sparkles, Store, UserCircle, Users, Wallet, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useBranding } from '../../store/BrandingContext';
import type { Campaign } from '../OrvexCampaignCarousel';
import { EmptyState } from '../common/EmptyState';
import { StatusBadge } from '../common/StatusBadge';
import type { GestionTienda, MetodoPagoDraft } from '../../types';
import { formatearMontoMercado } from '../../utils/format';
import { StoreBrandingPanel, type StoreBrandSettings } from './StoreBrandingPanel';
import { StoreCommissionerTeam } from './StoreCommissionerTeam';

export interface ResumenTienda {
    metrics?: {
        productos: number;
        stock_total: number;
        stock_bajo: number;
        pedidos_pendientes: number;
        pedidos_confirmados: number;
        ventas_confirmadas: number;
    };
}

type B2BSection = 'resumen' | 'catalogo' | 'comisionistas' | 'personalizacion' | 'cotizaciones';

interface StoreOwnerViewProps {
    gestionTienda: GestionTienda;
    mensajeGestionTienda: string;
    cargandoGestionTienda: boolean;
    preciosTiendaDraft: Record<number, Record<string, string>>;
    onPreciosDraftChange: React.Dispatch<React.SetStateAction<Record<number, Record<string, string>>>>;
    nuevoMetodoPago: MetodoPagoDraft;
    onNuevoMetodoPagoChange: React.Dispatch<React.SetStateAction<MetodoPagoDraft>>;
    guardandoMetodosPago: boolean;
    onReload: () => void;
    onBackToAccount: () => void;
    onSavePrice: (event: React.FormEvent, productId: number) => void;
    onRemovePaymentMethod: (id: number) => void;
    onSavePaymentMethods: () => void;
    onOrderStatusChange: (orderId: number, action: 'confirm' | 'reject') => void;
    onOpenCustomizer: () => void;
    settingsTienda: StoreBrandSettings | null;
    campañasTienda: Campaign[];
    campañaTiendaDraft: Partial<Campaign>;
    campañaTiendaMensaje: string;
    onCampañaDraftChange: (draft: Partial<Campaign>) => void;
    onSaveIdentidad: (values: StoreBrandSettings) => void;
    onUploadLogoTienda: (file: File) => void;
    onSaveCampañaTienda: (event: React.FormEvent<HTMLFormElement>) => void;
    onDeleteCampañaTienda: (campaña: Campaign) => void;
    onCampañaImagenChange: (file: File | null) => void;
    resumen?: ResumenTienda | null;
    onComprarOrvex?: () => void;
    onLogout?: () => void;
    onViewPublicStore?: () => void;
    cotizacionesCliente?: Array<{ id: number; quote_number?: string; status: string; total?: number; currency?: string; created_at?: string; items?: Array<{ product_name?: string; quantity?: number }>; }>; 
    listasGuardadas?: Array<{ id: number; name: string; items?: Array<{ product_name?: string; quantity?: number }> }>;
    credito?: { credit_limit?: number; credit_used?: number; credit_available?: number; currency?: string } | null;
    onRespondQuote?: (quoteId: number, status: 'accepted' | 'rejected') => void;
    onLoadListToCart?: (list: any) => void;
}

const NAV: Array<{ id: B2BSection; label: string; icon: React.ReactNode }> = [
    { id: 'resumen', label: 'Resumen y Pedidos', icon: <LayoutDashboard size={17} /> },
    { id: 'catalogo', label: 'Mi Tienda y Catálogo', icon: <Boxes size={17} /> },
    { id: 'comisionistas', label: 'Equipo Comisionistas', icon: <Users size={17} /> },
    { id: 'personalizacion', label: 'Personalización de Página', icon: <Palette size={17} /> },
    { id: 'cotizaciones', label: 'Cotizaciones y Cupo', icon: <ClipboardList size={17} /> },
];

export function StoreOwnerView(props: StoreOwnerViewProps) {
    const {
        gestionTienda, mensajeGestionTienda, cargandoGestionTienda, preciosTiendaDraft, onPreciosDraftChange,
        nuevoMetodoPago, onNuevoMetodoPagoChange, guardandoMetodosPago, onReload, onBackToAccount, onSavePrice,
        onRemovePaymentMethod, onSavePaymentMethods, onOrderStatusChange, settingsTienda,
        campañasTienda, campañaTiendaDraft, campañaTiendaMensaje, onCampañaDraftChange, onSaveIdentidad,
        onUploadLogoTienda, onSaveCampañaTienda, onDeleteCampañaTienda, onCampañaImagenChange, resumen,
        onComprarOrvex, onLogout, onViewPublicStore, cotizacionesCliente = [], listasGuardadas = [], credito, onRespondQuote, onLoadListToCart,
    } = props;
    const [section, setSection] = useState<B2BSection>('resumen');
    const [menuAbierto, setMenuAbierto] = useState(false);
    const [perfilAbierto, setPerfilAbierto] = useState(false);
    const [busqueda, setBusqueda] = useState('');
    const { logoUrl } = useBranding();
    const logo = logoUrl || settingsTienda?.logo_url || '/brand/orvex-logo.png';
    const nombreTienda = gestionTienda.store.name;
    const q = busqueda.trim().toLowerCase();

    const pedidosFiltrados = useMemo(() => gestionTienda.orders.filter((order) => {
        if (!q) return true;
        return [order.number, order.customer?.name, order.customer?.email, order.status, order.payment_status]
            .some((v) => String(v ?? '').toLowerCase().includes(q));
    }), [gestionTienda.orders, q]);

    const inventarioFiltrado = useMemo(() => gestionTienda.inventory.filter((item) => {
        if (!q) return true;
        return [item.name, item.reference].some((v) => String(v ?? '').toLowerCase().includes(q));
    }), [gestionTienda.inventory, q]);

    const metricas = resumen?.metrics;
    const pedidosPendientes = metricas?.pedidos_pendientes ?? gestionTienda.orders.filter(o => o.status === 'pending').length;
    const pedidosConfirmados = metricas?.pedidos_confirmados ?? gestionTienda.orders.filter(o => o.status === 'confirmed').length;

    const ir = (s: B2BSection) => { setSection(s); setMenuAbierto(false); };

    return (
        <div className="admin-shell">
            <aside className="admin-fixed-sidebar no-print" aria-label="Navegación del panel B2B">
                <button type="button" className="admin-sidebar-brand" onClick={() => ir('resumen')}>
                    <img src={logo} alt={nombreTienda} />
                    <span><b>ORVEX B2B</b><small>· {nombreTienda}</small></span>
                </button>
                <nav className="admin-sidebar-nav">
                    <div className="admin-drawer-group">
                        <p className="admin-drawer-group-label">MI TIENDA</p>
                        {NAV.map((item) => (
                            <button key={item.id} type="button" className={`admin-sidebar-link ${section === item.id ? 'is-active' : ''}`} onClick={() => ir(item.id)}>
                                {item.icon}<span>{item.label}</span>
                                {item.id === 'resumen' && pedidosPendientes > 0 ? <b className="admin-sidebar-badge">{pedidosPendientes}</b> : null}
                            </button>
                        ))}
                    </div>
                </nav>
                <div className="admin-sidebar-shortcuts">
                    <button type="button" className="admin-primary-action" style={{ width: '100%', justifyContent: 'center' }} onClick={onViewPublicStore}>
                        <Store size={17} /> Ver mi tienda en vivo
                    </button>
                    <button type="button" className="admin-secondary-action" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} onClick={onComprarOrvex}>
                        <ShoppingBag size={17} /> Comprar a ORVEX
                    </button>
                </div>
            </aside>

            {menuAbierto && <>
                <button type="button" className="admin-drawer-backdrop no-print" onClick={() => setMenuAbierto(false)} aria-label="Cerrar menú" />
                <aside className="admin-mobile-drawer no-print" aria-label="Navegación móvil B2B">
                    <div className="admin-drawer-heading">
                        <span className="admin-sidebar-brand"><img src={logo} alt={nombreTienda} /><b>ORVEX B2B</b><small>{nombreTienda}</small></span>
                        <button type="button" className="admin-close-button" onClick={() => setMenuAbierto(false)} aria-label="Cerrar menú"><X size={18} /></button>
                    </div>
                    <div className="admin-drawer-group">
                        <p className="admin-drawer-group-label">MI TIENDA</p>
                        {NAV.map((item) => (
                            <button key={item.id} type="button" className={`admin-sidebar-link ${section === item.id ? 'is-active' : ''}`} onClick={() => ir(item.id)}>
                                {item.icon}<span>{item.label}</span>
                            </button>
                        ))}
                        <button type="button" className="admin-sidebar-link" onClick={() => { setMenuAbierto(false); onViewPublicStore?.(); }}><Store size={17} /><span>Ver mi tienda en vivo</span></button>
                        <button type="button" className="admin-sidebar-link" onClick={() => { setMenuAbierto(false); onComprarOrvex?.(); }}><ShoppingBag size={17} /><span>Comprar a ORVEX</span></button>
                    </div>
                </aside>
            </>}

            <header className="admin-topbar no-print">
                <div className="admin-topbar-left">
                    <button type="button" className="admin-icon-button admin-mobile-menu-button" onClick={() => setMenuAbierto(true)} aria-label="Abrir navegación"><Menu size={20} /></button>
                    <div className="admin-live-search">
                        <Search size={17} aria-hidden="true" />
                        <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar pedido o producto..." aria-label="Buscar en mi tienda" />
                    </div>
                </div>
                <div className="admin-topbar-actions">
                    <div className="header-notification-wrap">
                        <button type="button" className="admin-icon-button notification-trigger" aria-label="Notificaciones" onClick={() => ir('resumen')}>
                            <Bell size={18} />
                            {pedidosPendientes > 0 && <span className="nc-badge">{pedidosPendientes}</span>}
                        </button>
                    </div>
                    <div className={`admin-profile-menu ${perfilAbierto ? 'is-open' : ''}`}>
                        <button type="button" className="admin-profile-trigger" onClick={() => setPerfilAbierto(v => !v)} aria-haspopup="menu" aria-expanded={perfilAbierto}>
                            <UserCircle size={19} /><span>{nombreTienda}</span><ChevronDown size={15} />
                        </button>
                        {perfilAbierto && <div className="admin-profile-dropdown" role="menu">
                            <button type="button" role="menuitem" onClick={() => { setPerfilAbierto(false); onBackToAccount(); }}><Store size={16} />Mi cuenta</button>
                            <button type="button" role="menuitem" onClick={() => { setPerfilAbierto(false); onViewPublicStore?.(); }}><Store size={16} />Ver mi tienda en vivo</button>
                            <button type="button" role="menuitem" onClick={() => { setPerfilAbierto(false); onLogout?.(); }}><LogOut size={16} />Cerrar sesión</button>
                        </div>}
                    </div>
                </div>
            </header>

            <main className="admin-main">
                <div className="admin-content">
                    <div className="store-owner-heading">
                        <div>
                            <span className="admin-eyebrow">GESTIÓN DE MI TIENDA</span>
                            <h1>{nombreTienda}</h1>
                            <p>Resumen, catálogo, comisionistas y personalización de tu vitrina B2B.</p>
                        </div>
                                                <div className="customer-orders-heading-actions">
                            <button type="button" className="admin-primary-action" onClick={onComprarOrvex}><ShoppingBag size={16} /> Comprar a ORVEX</button>
                            <button type="button" className="admin-secondary-action" onClick={onViewPublicStore}><Store size={16} /> Ver mi tienda en vivo</button>
                            <button type="button" className="admin-secondary-action" onClick={onReload} disabled={cargandoGestionTienda}>{cargandoGestionTienda ? 'Actualizando…' : 'Actualizar'}</button>
                            <button type="button" className="admin-secondary-action" onClick={() => ir('personalizacion')}><Sparkles size={16} /> Personalizar mi tienda</button>
                        </div>
                    </div>
                    {mensajeGestionTienda && !/pasarelas electr|no est.n integradas/i.test(mensajeGestionTienda) && <p className="admin-status-message" role="status">{mensajeGestionTienda}</p>}

                    {section === 'resumen' && (<>
                        <section className="admin-kpi-grid" aria-label="Resumen de mi tienda">
                            <article className="admin-kpi-card"><span>Productos en vitrina</span><b>{metricas?.productos ?? gestionTienda.inventory.length}</b><small>Publicados</small></article>
                            <article className="admin-kpi-card"><span>Stock total</span><b>{metricas?.stock_total ?? gestionTienda.inventory.reduce((s,i)=>s+i.stock,0)}</b><small>Unidades</small></article>
                            <article className="admin-kpi-card"><span>Pedidos pendientes</span><b>{pedidosPendientes}</b><small>Por verificar</small></article>
                            <article className="admin-kpi-card"><span>Pedidos confirmados</span><b>{pedidosConfirmados}</b><small>Verificados</small></article>
                            <article className="admin-kpi-card"><span>Ventas confirmadas</span><b>{formatearMontoMercado(metricas?.ventas_confirmadas ?? 0, 'COP')}</b><small>Total acumulado</small></article>
                            <article className="admin-kpi-card"><span>Comisionistas / Ventas</span><b>{gestionTienda.orders.length}</b><small>Pedidos de tu tienda</small></article>
                        </section>
                        <div className="store-owner-heading" style={{ marginBottom: 12 }}>
                            <div />
                            <div className="customer-orders-heading-actions">
                                <button type="button" className="admin-secondary-action" onClick={() => ir('comisionistas')}><Users size={16} /> Equipo Comisionistas</button>
                                <button type="button" className="admin-secondary-action" onClick={() => ir('personalizacion')}><Palette size={16} /> Personalización de Página</button>
                            </div>
                        </div>

                        <section className="store-owner-section">
                            <h2>Pedidos recibidos ({pedidosFiltrados.length})</h2>
                            <p>Los pedidos pendientes reservan stock. Verifica y confirma o rechaza; no hay liberación automática por tiempo.</p>
                            <div className="customer-order-list">
                                {pedidosFiltrados.map(order => (
                                    <article className="customer-order-card" key={order.id}>
                                        <div className="customer-order-header">
                                            <div>
                                                <strong>{order.number}</strong>
                                                <span>{new Date(order.created_at).toLocaleString('es')} · {order.customer.name} · {order.customer.email}</span>
                                            </div>
                                            <StatusBadge
                                                texto={order.status === 'confirmed' ? 'Confirmado' : order.status === 'rejected' ? 'Rechazado' : 'Pendiente de pago'}
                                                tono={order.status === 'confirmed' ? 'verde' : order.status === 'rejected' ? 'rojo' : 'dorado'}
                                            />
                                        </div>
                                        <p className="store-order-address">Entrega: {order.shipping_address.line1}{order.shipping_address.line2 ? `, ${order.shipping_address.line2}` : ''}, {order.shipping_address.city} · {order.country}</p>
                                        <ul className="customer-order-items">
                                            {order.items.map((item, index) => (
                                                <li key={`${order.id}-${item.product_id}-${index}`}>
                                                    <span>{item.quantity} × {item.name} <small>Ref. {item.reference}</small></span>
                                                    <strong>{formatearMontoMercado(item.subtotal, order.currency)}</strong>
                                                </li>
                                            ))}
                                        </ul>
                                        <div className="customer-order-footer">
                                            <span>{order.payment_method} · Pago: {order.payment_status === 'verified_manually' ? 'verificado manualmente' : order.payment_status === 'not_received' ? 'no recibido' : 'pendiente de verificación'}</span>
                                            <strong>Total: {formatearMontoMercado(order.total, order.currency)}</strong>
                                        </div>
                                        <div className="store-order-actions">
                                            {order.status === 'pending' && (<>
                                                <button type="button" className="receipt-action-button" onClick={() => onOrderStatusChange(order.id, 'confirm')}>Verifiqué el pago y confirmar</button>
                                                <button type="button" className="admin-secondary-action" onClick={() => onOrderStatusChange(order.id, 'reject')}>Rechazar y liberar stock</button>
                                            </>)}
                                            <a className="admin-secondary-action" href={`/${encodeURIComponent(gestionTienda.store.slug)}/seguimiento?tracking=${encodeURIComponent(order.number)}`} target="_blank" rel="noreferrer">Seguir</a>
                                            <button type="button" className="admin-secondary-action" onClick={() => window.print()}>Ver Factura</button>
                                        </div>
                                    </article>
                                ))}
                                {pedidosFiltrados.length === 0 && <EmptyState titulo="Sin pedidos" mensaje="Todavía no has recibido pedidos de tus clientes." icono={ShoppingBag} />}
                            </div>
                        </section>
                    </>)}

                    {section === 'catalogo' && (<>
                        <section className="store-owner-section">
                            <div className="store-owner-heading" style={{ marginBottom: 12 }}>
                                <div>
                                    <h2>Mi tienda y catálogo</h2>
                                    <p>Productos mayoristas adquiridos en tu vitrina. Ajusta precios de venta al público.</p>
                                </div>
                                <a className="admin-secondary-action" href={`/${encodeURIComponent(gestionTienda.store.slug)}`} target="_blank" rel="noreferrer">Ver tienda pública /{gestionTienda.store.slug}</a>
                            </div>
                            <div className="store-owner-product-list">
                                {inventarioFiltrado.map(item => (
                                    <form className="store-owner-product" key={item.product_id} onSubmit={e => onSavePrice(e, item.product_id)}>
                                        <div>
                                            <strong>{item.name}</strong>
                                            <span>Ref. {item.reference} · Stock disponible: {item.stock}</span>
                                        </div>
                                        <div className="store-price-fields">
                                            {([['Colombia', 'COP'], ['Venezuela', 'VES'], ['Ecuador', 'USD'], ['Panamá', 'USD']] as const).map(([country, currency]) => (
                                                <label key={country}>
                                                    {country} {currency}
                                                    <input type="number" min="1" step="1" value={preciosTiendaDraft[item.product_id]?.[country] ?? ''}
                                                        onChange={e => onPreciosDraftChange(c => ({ ...c, [item.product_id]: { ...c[item.product_id], [country]: e.target.value } }))} />
                                                </label>
                                            ))}
                                        </div>
                                        <button className="receipt-action-button" type="submit">Guardar precios</button>
                                    </form>
                                ))}
                                {inventarioFiltrado.length === 0 && <EmptyState titulo="Sin inventario" mensaje="Tu tienda todavía no tiene inventario comprado a ORVEX." icono={Package} />}
                            </div>
                        </section>

                        <section className="store-owner-section">
                            {gestionTienda.store.country === 'Colombia' && (
                                <div className="store-wompi-active" role="status">
                                    <span className="store-wompi-active-icon">✓</span>
                                    <div>
                                        <strong>Pasarela Oficial Activa · Wompi Bancolombia</strong>
                                        <small>Nequi, PSE, Tarjetas · habilitada por ORVEX sin configuración adicional.</small>
                                    </div>
                                </div>
                            )}
                            <h2>Métodos de pago manuales</h2>
                            <p>Solo publica instrucciones bancarias que puedas compartir con tus compradores. No ingreses claves, contraseñas ni tokens de pasarela.</p>
                            <div className="store-payment-config-list">
                                {gestionTienda.payment_methods.map(method => (
                                    <article className="store-payment-config-card" key={method.id}>
                                        <div><strong>{method.label} · {method.country}</strong><p>{method.instructions}</p></div>
                                        <button type="button" className="admin-secondary-action" onClick={() => onRemovePaymentMethod(method.id)}>Quitar</button>
                                    </article>
                                ))}
                            </div>
                            <div className="store-payment-config-form">
                                <label>País
                                    <select value={nuevoMetodoPago.country} onChange={e => onNuevoMetodoPagoChange(c => ({ ...c, country: e.target.value as MetodoPagoDraft['country'] }))}>
                                        <option>Colombia</option><option>Venezuela</option><option>Ecuador</option><option>Panamá</option>
                                    </select>
                                </label>
                                <label>Tipo
                                    <select value={nuevoMetodoPago.method} onChange={e => onNuevoMetodoPagoChange(c => ({ ...c, method: e.target.value as MetodoPagoDraft['method'] }))}>
                                        <option value="bank_transfer">Transferencia / cuenta bancaria</option>
                                        <option value="bank_deposit">Depósito bancario</option>
                                    </select>
                                </label>
                                <label>Nombre visible
                                    <input maxLength={100} value={nuevoMetodoPago.label} onChange={e => onNuevoMetodoPagoChange(c => ({ ...c, label: e.target.value }))} placeholder="Ej. Transferencia Bancolombia" />
                                </label>
                                <label>Instrucciones para el comprador
                                    <textarea maxLength={2000} rows={3} value={nuevoMetodoPago.instructions} onChange={e => onNuevoMetodoPagoChange(c => ({ ...c, instructions: e.target.value }))} placeholder="Banco, tipo de cuenta, titular y datos que el cliente necesita para pagar" />
                                </label>
                                <button type="button" className="receipt-action-button" disabled={guardandoMetodosPago} onClick={onSavePaymentMethods}>
                                    {guardandoMetodosPago ? 'Guardando…' : 'Guardar métodos de pago'}
                                </button>
                            </div>
                            <p className="store-wompi-hint">Los pagos en línea ya están habilitados con Wompi Bancolombia. Los métodos manuales son solo complementarios.</p>
                        </section>
                    </>)}

                    {section === 'comisionistas' && (<>
                        <section className="store-owner-section">
                            <h2>Equipo Comisionistas</h2>
                            <p>Busca comisionistas registrados en ORVEX o invítalos por correo/código, asígnalos a tu tienda y comparte su enlace.</p>
                            <button type="button" className="admin-secondary-action" onClick={() => ir('resumen')}>Volver al resumen</button>
                        </section>
                        <StoreCommissionerTeam />
                    </>)}

                    {section === 'personalizacion' && (<>
                        <section className="store-owner-section">
                            <h2>Personalización de Página</h2>
                            <p>Edita identidad visual, colores, logo y campañas de tu vitrina pública. Los cambios se publican en /tienda/{gestionTienda.store.slug}.</p>
                        </section>
                        <StoreBrandingPanel
                            settings={settingsTienda}
                            campaigns={campañasTienda}
                            draft={campañaTiendaDraft}
                            message={campañaTiendaMensaje}
                            onDraftChange={onCampañaDraftChange}
                            onSaveSettings={onSaveIdentidad}
                            onUploadLogo={onUploadLogoTienda}
                            onSaveCampaign={onSaveCampañaTienda}
                            onDeleteCampaign={onDeleteCampañaTienda}
                            onImageChange={onCampañaImagenChange}
                        />
                    </>)}

                    {section === 'cotizaciones' && (<>
                        <section className="store-owner-section">
                            <h2><Wallet size={18} /> Mi Cartera / Cupo de crédito</h2>
                            <div className="admin-kpi-grid" aria-label="Cupo de crédito">
                                <article className="admin-kpi-card"><span>Cupo aprobado</span><b>{formatearMontoMercado(credito?.credit_limit ?? 0, (credito?.currency as any) || 'COP')}</b><small>Límite total</small></article>
                                <article className="admin-kpi-card"><span>Cupo usado</span><b>{formatearMontoMercado(credito?.credit_used ?? 0, (credito?.currency as any) || 'COP')}</b><small>En uso</small></article>
                                <article className="admin-kpi-card"><span>Cupo disponible</span><b>{formatearMontoMercado(credito?.credit_available ?? 0, (credito?.currency as any) || 'COP')}</b><small>Para comprar</small></article>
                            </div>
                        </section>
                        <section className="store-owner-section">
                            <h2>Mis cotizaciones</h2>
                            <div className="customer-order-list">
                                {cotizacionesCliente.length === 0 && <EmptyState titulo="Sin cotizaciones" mensaje="Aún no tienes cotizaciones." icono={ClipboardList} />}
                                {cotizacionesCliente.map((q) => (
                                    <article className="customer-order-card" key={q.id}>
                                        <div className="customer-order-header">
                                            <div><strong>{q.quote_number || `Cotización #${q.id}`}</strong><span>{q.created_at ? new Date(q.created_at).toLocaleString('es') : ''}</span></div>
                                            <StatusBadge texto={q.status} tono={q.status === 'accepted' ? 'verde' : q.status === 'rejected' ? 'rojo' : 'dorado'} />
                                        </div>
                                        <div className="customer-order-footer">
                                            <span>{q.items?.length ?? 0} ítems</span>
                                            <strong>{formatearMontoMercado(q.total ?? 0, (q.currency as any) || 'COP')}</strong>
                                        </div>
                                        {q.status === 'pending' && onRespondQuote && (
                                            <div className="store-order-actions">
                                                <button type="button" className="receipt-action-button" onClick={() => onRespondQuote(q.id, 'accepted')}>Aceptar</button>
                                                <button type="button" className="admin-secondary-action" onClick={() => onRespondQuote(q.id, 'rejected')}>Rechazar</button>
                                            </div>
                                        )}
                                    </article>
                                ))}
                            </div>
                        </section>
                        <section className="store-owner-section">
                            <h2>Listas guardadas</h2>
                            <div className="customer-order-list">
                                {listasGuardadas.length === 0 && <EmptyState titulo="Sin listas guardadas" mensaje="Guarda listas para recomprar más rápido." icono={Package} />}
                                {listasGuardadas.map((list) => (
                                    <article className="customer-order-card" key={list.id}>
                                        <div className="customer-order-header">
                                            <div><strong>{list.name}</strong><span>{list.items?.length ?? 0} productos</span></div>
                                        </div>
                                        {onLoadListToCart && <div className="store-order-actions"><button type="button" className="admin-secondary-action" onClick={() => onLoadListToCart(list)}>Cargar al carrito</button></div>}
                                    </article>
                                ))}
                            </div>
                        </section>
                    </>)}
                </div>
            </main>
        </div>
    );
}
