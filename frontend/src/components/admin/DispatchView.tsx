import { CheckCircle2, Clock3, CreditCard, FileText, MapPin, Package, Phone, Truck, UserRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState } from '../common/EmptyState';
import { StatusBadge } from '../common/StatusBadge';
import { SkeletonCards } from '../common/Skeleton';
import { apiFetch } from '../../services/api';
import { formatearMontoMercado } from '../../utils/format';

interface PedidoDespacho {
    id: number;
    number: string;
    status: string;
    shipping_status: string;
    customer: { name: string; email: string } | null;
    store: { name: string; url: string } | null;
    country: string;
    channel?: string | null;
    payment_status?: string | null;
    payment_method_label?: string | null;
    payment_method_type?: string | null;
    wompi_transaction_id?: string | null;
    destination_city?: string | null;
    destination_address?: string | null;
    shipping_recipient?: string | null;
    shipping_phone?: string | null;
    shipping_department?: string | null;
    shipping_notes?: string | null;
    destination_dane_code?: string | null;
    shipping_carrier_code?: string | null;
    n99_quote_id?: string | null;
    tracking_number?: string | null;
    shipping_label_url?: string | null;
    items_count: number;
    total: number;
    currency: string;
    created_at: string;
}

interface DispatchViewProps {
    onToast: (mensaje: string) => void;
}

const ESTADOS: Record<string, { label: string; tono: 'dorado' | 'azul' | 'morado' | 'verde' }> = {
    pendiente_despacho: { label: 'Preparando', tono: 'dorado' },
    en_bodega: { label: 'En bodega', tono: 'azul' },
    en_transito: { label: 'En camino', tono: 'morado' },
    entregado: { label: 'Entregado', tono: 'verde' },
};

/** Detalle operativo del pedido antes de despacharlo. */
function DetallePedido({ pedido, onClose }: { pedido: PedidoDespacho; onClose: () => void }) {
    const pagado = pedido.payment_status === 'paid';
    const metodo = pedido.payment_method_type || pedido.payment_method_label || 'Wompi';
    const destino = [pedido.destination_city, pedido.shipping_department].filter(Boolean).join(', ')
        || pedido.country;
    return (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
            <div className="admin-modal-card dispatch-detail" onClick={e => e.stopPropagation()}>
                <button type="button" className="admin-modal-close" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
                <span className="admin-eyebrow">DETALLE OPERATIVO</span>
                <h2>{pedido.number}</h2>
                <div className="dispatch-detail-badges">
                    <span className={pedido.channel === 'mobile_app' || pedido.customer?.email?.includes('demo') ? 'dispatch-badge b2c' : 'dispatch-badge b2b'}>
                        {pedido.shipping_recipient || !pedido.store ? 'Compra B2C' : 'Pedido B2B'}
                    </span>
                    <span className={pagado ? 'dispatch-badge paid' : 'dispatch-badge pending'}>
                        {pagado ? <CheckCircle2 size={13} /> : <Clock3 size={13} />}
                        {pagado ? `Pagado con Wompi · ${metodo}` : 'Pendiente de pago'}
                    </span>
                </div>
                <div className="dispatch-detail-grid">
                    <div><strong><UserRound size={14} /> Quien recibe</strong><span>{pedido.shipping_recipient || pedido.customer?.name || 'Cliente'}</span></div>
                    <div><strong><Phone size={14} /> Teléfono</strong><span>{pedido.shipping_phone || 'No registrado'}</span></div>
                    <div><strong><MapPin size={14} /> Destino</strong><span>{destino}</span></div>
                    <div><strong><FileText size={14} /> Dirección</strong><span>{pedido.destination_address || 'No registrada'}</span></div>
                    <div><strong><CreditCard size={14} /> Transacción</strong><span>{pedido.wompi_transaction_id || '—'}</span></div>
                    <div><strong><Truck size={14} /> Estado</strong><span>{ESTADOS[pedido.shipping_status]?.label ?? pedido.shipping_status}</span></div>
                </div>
                {pedido.shipping_notes && <p className="dispatch-detail-notes"><strong>Indicaciones:</strong> {pedido.shipping_notes}</p>}
                <div className="dispatch-detail-total">
                    <span>{pedido.items_count} {pedido.items_count === 1 ? 'producto' : 'productos'}</span>
                    <strong>{formatearMontoMercado(pedido.total, pedido.currency)}</strong>
                </div>
            </div>
        </div>
    );
}

export function DispatchView({ onToast }: DispatchViewProps) {
    const [pedidos, setPedidos] = useState<PedidoDespacho[]>([]);
    const [cargando, setCargando] = useState(true);
    const [procesando, setProcesando] = useState<number | null>(null);
    const [detalle, setDetalle] = useState<PedidoDespacho | null>(null);

    const cargar = () => {
        setCargando(true);
        apiFetch('/api/admin/orders/despacho', { headers: { Accept: 'application/json' } })
            .then(async r => { if (!r.ok) throw new Error('No fue posible cargar los pedidos.'); const j = await r.json(); setPedidos(j.pedidos ?? []); })
            .catch(() => onToast('No fue posible cargar los pedidos de despacho.'))
            .finally(() => setCargando(false));
    };

    useEffect(() => { cargar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const actualizar = async (pedido: PedidoDespacho, accion: 'despachar' | 'entregar') => {
        setProcesando(pedido.id);
        try {
            const r = await apiFetch(`/api/admin/orders/${pedido.id}/${accion}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: accion === 'despachar'
                    ? JSON.stringify({ destination_city: pedido.destination_city || pedido.country })
                    : undefined,
            });
            const j = await r.json();
            if (!r.ok) throw new Error(j.message || 'No fue posible actualizar el pedido.');
            onToast(j.message);
            cargar();
        } catch (e) {
            onToast(e instanceof Error ? e.message : 'No fue posible actualizar el pedido.');
        } finally {
            setProcesando(null);
        }
    };

    const generarGuia = async (pedido: PedidoDespacho) => {
        if (! pedido.destination_dane_code || ! pedido.shipping_carrier_code || ! pedido.n99_quote_id) {
            onToast('El pedido no tiene cotización 99 Envíos (DANE, transportadora y quote_id).');
            return;
        }
        setProcesando(pedido.id);
        try {
            const r = await apiFetch('/api/admin/orders/generate-guide', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    kind: 'order', id: pedido.id,
                    quote_id: pedido.n99_quote_id,
                    carrier_code: pedido.shipping_carrier_code,
                }),
            });
            const j = await r.json();
            if (! r.ok) throw new Error(j.message || 'No fue posible emitir la guía.');
            onToast(`Guía ${j.tracking_number} generada en 99 Envíos.`);
            cargar();
        } catch (e) {
            onToast(e instanceof Error ? e.message : 'No fue posible emitir la guía.');
        } finally {
            setProcesando(null);
        }
    };

    return (
        <section id="admin-section-dispatch" className="admin-panel-section">
            <div className="admin-section-heading">
                <div>
                    <span className="admin-eyebrow">LOGÍSTICA Y DESPACHO</span>
                    <h2>Despacho y gestión de pedidos</h2>
                    <p className="admin-section-description">Compras B2C y pedidos B2B listos para preparar, despachar y entregar.</p>
                </div>
                <button type="button" className="admin-soft-action" onClick={cargar}>Actualizar</button>
            </div>

            {cargando && <SkeletonCards cantidad={4} />}
            {!cargando && pedidos.length === 0 && (
                <EmptyState titulo="Todo al día" mensaje="No hay pedidos pendientes de despacho." icono={Truck} />
            )}

            {pedidos.length > 0 && (
                <div className="admin-order-list">
                    {pedidos.map(pedido => {
                        const info = ESTADOS[pedido.shipping_status] ?? ESTADOS.pendiente_despacho;
                        const pagado = pedido.payment_status === 'paid';
                        const metodo = pedido.payment_method_type || pedido.payment_method_label || 'Wompi';
                        const destino = [pedido.destination_city, pedido.shipping_department].filter(Boolean).join(', ')
                            || pedido.country;
                        const esB2C = !pedido.store || Boolean(pedido.shipping_recipient);
                        return (
                            <article className="admin-order-card dispatch-order-card" key={pedido.id}>
                                <div className="admin-order-header">
                                    <div>
                                        <strong>{pedido.number}</strong>
                                        <span>{pedido.customer?.name || 'Cliente'} · {pedido.items_count} productos · {new Date(pedido.created_at).toLocaleString('es')}</span>
                                    </div>
                                    <StatusBadge texto={info.label} tono={info.tono} />
                                </div>
                                <div className="dispatch-order-badges">
                                    <span className={esB2C ? 'dispatch-badge b2c' : 'dispatch-badge b2b'}>
                                        {esB2C ? 'Compra B2C' : 'Pedido B2B'}
                                    </span>
                                    <span className={pagado ? 'dispatch-badge paid' : 'dispatch-badge pending'}>
                                        {pagado ? <CheckCircle2 size={13} /> : <Clock3 size={13} />}
                                        {pagado ? `Pagado con Wompi · ${metodo}${pedido.wompi_transaction_id ? ` · ${pedido.wompi_transaction_id.slice(0, 12)}` : ''}` : 'Pendiente de pago'}
                                    </span>
                                </div>
                                <p className="admin-order-meta">
                                    <MapPin size={13} /> {destino} · {pedido.destination_address || pedido.store?.name || pedido.country}
                                    {pedido.shipping_phone ? ` · ${pedido.shipping_phone}` : ''} · {formatearMontoMercado(pedido.total, pedido.currency)}
                                </p>
                                <div className="admin-order-actions">
                                    {pedido.destination_dane_code && ! pedido.tracking_number && (
                                        <button type="button" disabled={procesando === pedido.id} onClick={() => void generarGuia(pedido)}>
                                            <Package size={14} /> Generar Guía 99 Envíos
                                        </button>
                                    )}
                                    {pedido.tracking_number && (
                                        <>
                                            <span className="n99-tracking">Guía: <strong>{pedido.tracking_number}</strong></span>
                                            {pedido.shipping_label_url && (
                                                <a className="n99-label" href={pedido.shipping_label_url} target="_blank" rel="noopener noreferrer">
                                                    <FileText size={14} /> Descargar Etiqueta PDF
                                                </a>
                                            )}
                                        </>
                                    )}
                                    <button type="button" className="dispatch-detail-action" onClick={() => setDetalle(pedido)}>
                                        <FileText size={14} /> Ver detalle / Comprobante
                                    </button>
                                    {['pendiente_despacho', 'en_bodega'].includes(pedido.shipping_status) && (
                                        <button type="button" disabled={procesando === pedido.id} onClick={() => actualizar(pedido, 'despachar')}>
                                            <Truck size={14} /> Despachar / Actualizar estado
                                        </button>
                                    )}
                                    {pedido.shipping_status === 'en_transito' && (
                                        <button type="button" disabled={procesando === pedido.id} onClick={() => actualizar(pedido, 'entregar')}>
                                            <CheckCircle2 size={14} /> Marcar entregado
                                        </button>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {detalle && <DetallePedido pedido={detalle} onClose={() => setDetalle(null)} />}
        </section>
    );
}
