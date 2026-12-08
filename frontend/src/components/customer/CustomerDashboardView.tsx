import { Bookmark, FileText } from 'lucide-react';
import type { CotizacionCliente, ListaGuardada, PedidoAdmin, ResumenCredito, Usuario } from '../../types';
import { CustomerOrdersPanel } from './CustomerOrdersPanel';
import { CreditPanel } from './CreditPanel';
import { EmptyState } from '../common/EmptyState';
import { StatusBadge } from '../common/StatusBadge';
import { SkeletonCards } from '../common/Skeleton';
import { formatearMontoMercado } from '../../utils/format';

interface CustomerDashboardViewProps {
    usuarioAutenticado: Usuario;
    pedidosCliente: PedidoAdmin[];
    cargandoPedidosCliente: boolean;
    errorPedidosCliente: string;
    cotizacionesCliente: CotizacionCliente[];
    cargandoCotizaciones: boolean;
    errorCotizaciones: string;
    listasGuardadas: ListaGuardada[];
    credito: ResumenCredito | null;
    errorRecibo: string;
    cargandoGestionTienda: boolean;
    onManageStore: () => void;
    onBackToCatalog: () => void;
    onRespondQuote: (quoteId: number, status: 'accepted' | 'rejected') => void;
    onLoadListToCart: (list: ListaGuardada) => void;
    onOpenReceipt: (orderId: number) => void;
}

export function CustomerDashboardView({
    usuarioAutenticado,
    pedidosCliente,
    cargandoPedidosCliente,
    errorPedidosCliente,
    cotizacionesCliente,
    cargandoCotizaciones,
    errorCotizaciones,
    listasGuardadas,
    credito,
    errorRecibo,
    cargandoGestionTienda,
    onManageStore,
    onBackToCatalog,
    onRespondQuote,
    onLoadListToCart,
    onOpenReceipt,
}: CustomerDashboardViewProps) {
    if (usuarioAutenticado.approval_status === 'pending') {
        return (
            <main className="customer-orders-page">
                <section className="customer-orders-heading">
                    <div>
                        <span className="admin-eyebrow">ONBOARDING MAYORISTA</span>
                        <h1>Solicitud en Validación KYB</h1>
                        <p>{usuarioAutenticado.nombre} · {usuarioAutenticado.email}</p>
                    </div>
                    <button type="button" className="admin-secondary-action" onClick={onBackToCatalog}>Volver al catálogo</button>
                </section>
                <section className="customer-quote-card" role="status">
                    <h2>Estamos revisando la información de tu negocio</h2>
                    <p>Te enviaremos un correo cuando ORVEX apruebe tu perfil. Mientras tanto, las compras mayoristas y la gestión de tienda permanecerán desactivadas.</p>
                </section>
            </main>
        );
    }

    return (
        <div id="customer-section-overview" className="customer-orders-page">
            <section className="customer-orders-heading">
                <div>
                    <span className="admin-eyebrow">CUENTA B2B</span>
                    <h1>Mis pedidos y comprobantes</h1>
                    <p>{usuarioAutenticado.nombre} · {usuarioAutenticado.email}</p>
                </div>
                <div className="customer-orders-heading-actions">
                    {usuarioAutenticado.tienda && (
                        <button
                            type="button"
                            className="receipt-action-button"
                            onClick={onManageStore}
                            disabled={cargandoGestionTienda}
                        >
                            {cargandoGestionTienda ? 'Cargando tienda…' : 'Gestionar mi tienda'}
                        </button>
                    )}
                    <button type="button" className="admin-secondary-action" onClick={onBackToCatalog}>
                        Volver al catálogo
                    </button>
                </div>
            </section>

            {errorPedidosCliente && <p className="admin-status-message" role="alert">{errorPedidosCliente}</p>}
            {errorRecibo && <p className="admin-status-message" role="alert">{errorRecibo}</p>}
            {errorCotizaciones && <p className="admin-status-message" role="alert">{errorCotizaciones}</p>}

            <section id="customer-section-quotes" className="customer-quotes-section" aria-labelledby="customer-quotes-title">
                <div className="customer-section-heading">
                    <div>
                        <span className="admin-eyebrow">NEGOCIACIÓN B2B</span>
                        <h2 id="customer-quotes-title">Mis cotizaciones</h2>
                    </div>
                    <span className="customer-section-count">{cotizacionesCliente.length}</span>
                </div>
                {cargandoCotizaciones ? (
                    <SkeletonCards cantidad={2} />
                ) : cotizacionesCliente.length === 0 ? (
                    <EmptyState titulo="Sin cotizaciones" mensaje="Solicita una cotización desde tu carrito cuando necesites negociar cantidades o precios." icono={FileText} />
                ) : (
                    <div className="customer-quote-list">
                        {cotizacionesCliente.map(quote => (
                            <article className="customer-quote-card" key={quote.id}>
                                <div className="customer-order-header">
                                    <div><strong>{quote.number}</strong><span>{new Date(quote.created_at).toLocaleString('es')}</span></div>
                                    <StatusBadge
                                        texto={quote.status === 'quoted' ? 'Cotizada' : quote.status === 'accepted' ? 'Aceptada' : quote.status === 'rejected' ? 'Rechazada' : 'En revisión'}
                                        tono={quote.status === 'accepted' ? 'verde' : quote.status === 'rejected' ? 'rojo' : quote.status === 'quoted' ? 'azul' : 'dorado'}
                                    />
                                </div>
                                <ul className="customer-order-items">
                                    {quote.items.map(item => (
                                        <li key={item.id}>
                                            <span>{item.quantity} × {item.name} <small>Ref. {item.reference}</small></span>
                                            <strong>{item.subtotal === null ? 'Por cotizar' : formatearMontoMercado(item.subtotal, quote.currency)}</strong>
                                        </li>
                                    ))}
                                </ul>
                                {quote.admin_note && <p className="quote-note"><strong>Nota de ORVEX:</strong> {quote.admin_note}</p>}
                                <div className="customer-order-footer">
                                    <span>{quote.valid_until ? `Vigente hasta ${new Date(`${quote.valid_until}T00:00:00`).toLocaleDateString('es')}` : 'Sin fecha de vencimiento'}</span>
                                    <strong>{quote.total === null ? 'Pendiente' : formatearMontoMercado(quote.total, quote.currency)}</strong>
                                    {quote.status === 'quoted' && (
                                        <div className="quote-actions">
                                            <button type="button" className="receipt-action-button" onClick={() => onRespondQuote(quote.id, 'accepted')}>
                                                Aceptar cotización
                                            </button>
                                            <button type="button" className="admin-secondary-action" onClick={() => onRespondQuote(quote.id, 'rejected')}>
                                                Rechazar
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            <section id="customer-section-saved" className="customer-saved-lists-section" aria-labelledby="saved-lists-title">
                <div className="customer-section-heading">
                    <div>
                        <span className="admin-eyebrow">RECOMPRA RÁPIDA</span>
                        <h2 id="saved-lists-title">Mis listas guardadas</h2>
                    </div>
                    <span className="customer-section-count">{listasGuardadas.length}</span>
                </div>
                {listasGuardadas.length === 0 ? (
                    <EmptyState titulo="Sin listas guardadas" mensaje="Guarda un carrito para repetir compras sin buscar cada producto nuevamente." icono={Bookmark} />
                ) : (
                    <div className="saved-list-grid">
                        {listasGuardadas.map(list => (
                            <article className="saved-list-card" key={list.id}>
                                <div><strong>{list.name}</strong><span>{list.items.length} productos guardados</span></div>
                                <button type="button" className="receipt-action-button" onClick={() => onLoadListToCart(list)}>
                                    Cargar al carrito
                                </button>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            <CreditPanel credito={credito} />

            <CustomerOrdersPanel
                pedidos={pedidosCliente}
                cargando={cargandoPedidosCliente}
                error={errorPedidosCliente}
                onOpenReceipt={onOpenReceipt}
            />
        </div>
    );
}
