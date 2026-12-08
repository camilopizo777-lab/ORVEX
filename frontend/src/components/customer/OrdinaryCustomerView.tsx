import { useMemo, useState, type ReactNode } from 'react';
import {
    ArrowLeft, BadgeCheck, Check, CheckCircle2, Clock3, CreditCard, FileText,
    MapPin, RotateCcw, Search, ShieldCheck, ShoppingBag, Store, Truck, X,
} from 'lucide-react';
import type { MunicipioDane, PedidoAdmin, Usuario } from '../../types';
import { EmptyState } from '../common/EmptyState';
import { PaymentMethodLogos } from '../PaymentMethodLogos';
import { SkeletonCards } from '../common/Skeleton';
import { AddressBookPanel } from './AddressBookPanel';
import { ProfileSecurityPanel } from './ProfileSecurityPanel';
import { SavedPaymentMethodsPanel as SavedPaymentMethodsLazy } from './SavedPaymentMethodsPanel';

interface OrdinaryCustomerViewProps {
    usuario: Usuario;
    pedidos: PedidoAdmin[];
    cargandoPedidos: boolean;
    errorPedidos: string;
    onOpenReceipt: (orderId: number) => void;
    onVolverATienda?: () => void;
    onPagarPedido?: (pedido: PedidoAdmin) => void;
    onCancelarPedido?: (pedido: PedidoAdmin) => void;
    onVolverAComprar?: (pedido: PedidoAdmin) => void;
    municipios?: MunicipioDane[];
    pedidosTienda?: {
        id: number; storeName: string; total: number; currency: string;
        createdAt: string; status: string; paymentStatus?: string | null;
        trackingToken?: string | null; trackingNumber?: string | null; number?: string;
    }[];
}

type Pestana = 'compras' | 'entrega' | 'pagos' | 'seguridad';
type Filtro = 'todas' | 'por-pagar' | 'en-camino' | 'entregados';

const FORMATO_FECHA = new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });

function Stepper({ pedido }: { pedido: PedidoAdmin }): ReactNode {
    const pagado = pedido.payment_status === 'paid' || pedido.payment_status === 'approved';
    const envio = pedido.shipping_status ?? 'pendiente_despacho';
    const entregado = envio === 'entregado';
    const enCamino = envio === 'en_transito';
    const preparando = envio === 'en_bodega';
    const pasos = [
        { label: 'Pago confirmado', listo: pagado, fecha: pedido.confirmed_at ?? null },
        { label: 'Preparando envío', listo: preparando || enCamino || entregado },
        { label: 'En camino', listo: enCamino || entregado },
        { label: 'Entregado', listo: entregado },
    ];
    return (
        <div className="b2c-stepper" aria-label="Progreso del pedido">
            {pasos.map((paso, i) => (
                <div key={paso.label} className={`b2c-step${paso.listo ? ' done' : ''}`}>
                    <span className="b2c-step-dot">{paso.listo ? <Check size={11} /> : i + 1}</span>
                    <small>{paso.label}</small>
                    {paso.fecha && <small className="b2c-step-date">{FORMATO_FECHA.format(new Date(paso.fecha))}</small>}
                </div>
            ))}
        </div>
    );
}

/** Panel del cliente B2C — estándar Amazon / Mercado Libre. */
export function OrdinaryCustomerView({
    usuario, pedidos, cargandoPedidos, errorPedidos, onOpenReceipt, onVolverATienda,
    onPagarPedido, onCancelarPedido, onVolverAComprar, municipios = [], pedidosTienda = [],
}: OrdinaryCustomerViewProps): ReactNode {
    const [pestana, setPestana] = useState<Pestana>('compras');
    const [filtro, setFiltro] = useState<Filtro>('todas');
    const [busqueda, setBusqueda] = useState('');

    const primerNombre = (usuario.nombre ?? '').trim().split(/\s+/)[0] || 'Cliente';
    const estaPagado = (p: PedidoAdmin): boolean => p.payment_status === 'paid' || p.payment_status === 'approved';
    const porPagar = pedidos.filter(p => ! estaPagado(p)).length;
    const activos = pedidos.filter(p => ['pendiente_despacho', 'en_bodega', 'en_transito'].includes(p.shipping_status ?? '')).length;
    const entregados = pedidos.filter(p => p.shipping_status === 'entregado').length;

    const visibles = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        return pedidos.filter(p => {
            const pendiente = ! estaPagado(p);
            if (filtro === 'por-pagar' && !pendiente) return false;
            if (filtro === 'en-camino' && (pendiente || ['entregado'].includes(p.shipping_status ?? ''))) return false;
            if (filtro === 'entregados' && p.shipping_status !== 'entregado') return false;
            return ! q || `${p.number} ${p.items.map(i => i.name).join(' ')}`.toLowerCase().includes(q);
        });
    }, [pedidos, filtro, busqueda]);

    const volver = (): void => {
        if (onVolverATienda) { onVolverATienda(); return; }
        window.location.assign('/');
    };

    return (
        <section className="b2c-account-page">
            <header className="b2c-account-header">
                <div className="b2c-account-actions">
                    <button type="button" className="b2c-back-store" onClick={volver}><ArrowLeft size={16} /> Volver a la tienda</button>
                    <button type="button" className="b2c-explore-stores" onClick={() => window.location.assign('/#tiendas-oficiales')}><Store size={16} /> Explorar Tiendas Oficiales</button>
                </div>
                <div className="b2c-account-identity">
                    <div>
                        <span className="b2c-eyebrow">MI CUENTA ORVEX</span>
                        <h1>Hola, {primerNombre}</h1>
                        <p className="b2c-verified"><BadgeCheck size={15} /> Comprador Verificado ORVEX <span>· {usuario.email}</span></p>
                    </div>
                </div>
                <div className="b2c-kpis">
                    <article className="b2c-kpi"><span className="b2c-kpi-icon gold"><ShoppingBag size={18} /></span><strong>{pedidos.length + pedidosTienda.length}</strong><small>Total Pedidos</small></article>
                    <article className="b2c-kpi"><span className="b2c-kpi-icon blue"><Truck size={18} /></span><strong>{activos}</strong><small>En Camino / Activos</small></article>
                    <article className="b2c-kpi"><span className="b2c-kpi-icon green"><CheckCircle2 size={18} /></span><strong>{entregados}</strong><small>Entregados</small></article>
                </div>
            </header>

            <nav className="b2c-tabs" aria-label="Secciones de mi cuenta">
                {([
                    ['compras', 'Mis Compras'], ['entrega', 'Datos de Entrega'],
                    ['pagos', 'Tarjetas / Métodos de Pago'], ['seguridad', 'Mi Perfil y Seguridad'],
                ] as const).map(([clave, etiqueta]) => (
                    <button type="button" key={clave} className={pestana === clave ? 'activa' : ''} onClick={() => setPestana(clave)}>{etiqueta}</button>
                ))}
            </nav>

            {pestana === 'compras' && (
                <div className="b2c-tab-panel" role="tabpanel">
                    <div className="b2c-filters">
                        <label className="b2c-search"><Search size={15} /><input value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Buscar por pedido o producto..." aria-label="Buscar compras" /></label>
                        <div className="b2c-pills">
                            {([
                                ['todas', 'Todas', pedidos.length],
                                ['por-pagar', 'Por pagar', porPagar],
                                ['en-camino', 'En camino', activos],
                                ['entregados', 'Entregados', entregados],
                            ] as const).map(([clave, etiqueta, total]) => (
                                <button type="button" key={clave} className={filtro === clave ? 'activa' : ''} onClick={() => setFiltro(clave)}>{etiqueta} ({total})</button>
                            ))}
                        </div>
                    </div>
                    {errorPedidos && <p className="admin-status-message" role="alert">{errorPedidos}</p>}
                    {cargandoPedidos && <SkeletonCards cantidad={3} />}
                    {!cargandoPedidos && visibles.length === 0 && (
                        <EmptyState titulo="Estás al día" mensaje="No hay compras en esta vista." icono={ShoppingBag} />
                    )}
                    <div className="b2c-order-list">
                        {visibles.map(pedido => {
                            const pagado = pedido.payment_status === 'paid' || pedido.payment_status === 'approved';
                            const pendiente = ! pagado;
                            const metodo = pedido.payment_method_type ?? pedido.payment_method ?? 'Wompi';
                            const imagen = pedido.items[0]?.image_url ?? pedido.items[0]?.product?.image_url ?? null;
                            const envio = pedido.shipping_status ?? 'pendiente_despacho';
                            return (
                                <article key={pedido.id} className="b2c-order-card">
                                    <div className="b2c-order-top">
                                        <span className="b2c-order-thumb">{imagen ? <img src={imagen} alt="" loading="lazy" decoding="async" /> : <ShoppingBag size={22} />}</span>
                                        <div className="b2c-order-info">
                                            <div className="b2c-order-title"><strong>{pedido.number}</strong><small>{FORMATO_FECHA.format(new Date(pedido.created_at))}</small></div>
                                            <p className="b2c-order-items">{pedido.items.slice(0, 3).map(i => i.name).join(' · ')}{pedido.items.length > 3 ? ` · +${pedido.items.length - 3}` : ''}</p>
                                            <div className="b2c-order-badges">
                                                <span className={pagado ? 'b2c-badge paid' : 'b2c-badge pending'}>
                                                    {pagado ? <CheckCircle2 size={13} /> : <Clock3 size={13} />}
                                                    {pagado ? `Pagado con Wompi${pedido.wompi_transaction_id ? ` · ${pedido.wompi_transaction_id.slice(0, 12)}` : ` · ${metodo}`}` : 'Esperando confirmación de pago'}
                                                </span>
                                                {!pendiente && (
                                                    <span className="b2c-badge shipping"><Truck size={13} />{envio === 'entregado' ? 'Entregado' : envio === 'en_transito' ? 'En camino' : envio === 'en_bodega' ? 'En bodega' : 'Preparando envío'}</span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="b2c-order-side">
                                            <strong>{new Intl.NumberFormat('es-CO', { style: 'currency', currency: pedido.currency, maximumFractionDigits: 0 }).format(pedido.total)}</strong>
                                        </div>
                                    </div>
                                    {!pendiente && <Stepper pedido={pedido} />}
                                    {pedido.tracking_number && (
                                        <p className="b2c-tracking"><MapPin size={13} /> Guía <strong>{pedido.tracking_number}</strong>{pedido.shipping_carrier ? ` · ${pedido.shipping_carrier}` : ''}{pedido.shipping_provider_status ? ` · ${pedido.shipping_provider_status}` : ''}</p>
                                    )}
                                    <div className="b2c-order-actions">
                                        {pendiente && (
                                            <>
                                                <button type="button" className="b2c-pay-now" onClick={() => onPagarPedido?.(pedido)}><CreditCard size={14} /> Completar pago</button>
                                                <button type="button" className="b2c-order-action" onClick={() => onCancelarPedido?.(pedido)}><X size={14} /> Cancelar pedido</button>
                                            </>
                                        )}
                                        {(pagado || envio === 'entregado') && onVolverAComprar && (
                                            <button type="button" className="b2c-order-action" onClick={() => onVolverAComprar(pedido)}><RotateCcw size={14} /> Volver a comprar</button>
                                        )}
                                        <button type="button" className="b2c-order-action" onClick={() => onOpenReceipt(pedido.id)}><FileText size={14} /> {pedido.receipt ? 'Ver comprobante' : 'Ver detalle'}</button>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                    {pedidosTienda.length > 0 && (
                        <section className="b2c-allied-orders">
                            <h2><Store size={16} /> Compras en Tiendas Oficiales</h2>
                            {pedidosTienda.map(compra => (
                                <article key={compra.id} className="b2c-order-card">
                                    <div className="b2c-order-info">
                                        <strong>{compra.storeName} · {compra.number ?? `Pedido #${compra.id}`}</strong>
                                        <small>{FORMATO_FECHA.format(new Date(compra.createdAt))} · {compra.status}</small>
                                        <span className={`b2c-badge${compra.paymentStatus === 'paid' || compra.paymentStatus === 'approved' ? ' paid' : ' pending'}`}>
                                            {compra.paymentStatus === 'paid' || compra.paymentStatus === 'approved' ? 'Pagado' : 'Pago pendiente'}
                                        </span>
                                        {compra.trackingNumber && <small>Guía: {compra.trackingNumber}</small>}
                                    </div>
                                    <div className="b2c-order-side">
                                        <strong>{new Intl.NumberFormat('es', { style: 'currency', currency: compra.currency }).format(compra.total)}</strong>
                                        {compra.trackingToken && <a className="b2c-order-action" href={`/seguimiento/${encodeURIComponent(compra.trackingToken)}`}><Truck size={14} /> Ver seguimiento</a>}
                                    </div>
                                </article>
                            ))}
                        </section>
                    )}
                </div>
            )}

            {pestana === 'entrega' && (
                <div className="b2c-tab-panel" role="tabpanel"><AddressBookPanel municipios={municipios} /></div>
            )}

            {pestana === 'pagos' && (
                <div className="b2c-tab-panel" role="tabpanel">
                    <article className="b2c-security-seal">
                        <span className="b2c-seal-icon"><ShieldCheck size={22} /></span>
                        <div>
                            <strong>Sello de Seguridad Bancaria · ORVEX × Wompi Bancolombia</strong>
                            <p>ORVEX no almacena datos sensibles de tarjetas. Cada transacción se cifra con SHA-256 y se procesa bajo certificación PCI-DSS en Wompi.</p>
                            <PaymentMethodLogos size="md" showWompi />
                        </div>
                    </article>
                    <div className="b2c-transactions">
                        <h2>Historial de transacciones</h2>
                        {pedidos.length === 0 ? <EmptyState titulo="Sin transacciones" mensaje="Tus pagos aparecerán aquí." icono={CreditCard} /> : pedidos.map(p => (
                            <div key={p.id} className="b2c-transaction-row">
                                <span><strong>{p.number}</strong><small>{FORMATO_FECHA.format(new Date(p.created_at))}</small></span>
                                <span className={p.payment_status === 'paid' ? 'b2c-badge paid' : 'b2c-badge pending'}>{p.payment_status === 'paid' ? 'Aprobado' : 'Pendiente'}</span>
                                <strong>{new Intl.NumberFormat('es-CO', { style: 'currency', currency: p.currency, maximumFractionDigits: 0 }).format(p.total)}</strong>
                                <button type="button" className="b2c-order-action" onClick={() => onOpenReceipt(p.id)}><FileText size={13} /> Comprobante</button>
                            </div>
                        ))}
                    </div>
                    <div className="b2c-tab-panel b2c-panel-card"><SavedPaymentMethodsLazy /></div>
                </div>
            )}

            {pestana === 'seguridad' && (
                <div className="b2c-tab-panel" role="tabpanel"><ProfileSecurityPanel /></div>
            )}
        </section>
    );
}
