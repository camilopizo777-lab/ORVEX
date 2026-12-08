import { useState } from 'react';
import { CheckCircle2, ChevronDown, ClipboardList, FileText, MapPinned, Package, Truck } from 'lucide-react';
import type { PedidoAdmin } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { SmartDataTable, type ColumnaTabla, type FiltroTabla } from '../common/SmartDataTable';
import { formatearMontoMercado } from '../../utils/format';
import { OrderTrackingMap } from './OrderTrackingMap';


interface CustomerOrdersPanelProps {
    pedidos: PedidoAdmin[];
    cargando: boolean;
    error: string;
    onOpenReceipt: (orderId: number) => void;
    mensajeVacio?: string;
}

const esActivo = (pedido: PedidoAdmin): boolean =>
    pedido.shipping_status === 'entregado' || pedido.status === 'confirmed';

export function CustomerOrdersPanel({ pedidos, cargando, error, onOpenReceipt, mensajeVacio }: CustomerOrdersPanelProps) {
    const [seguimiento, setSeguimiento] = useState<number | null>(null);

    const activos = pedidos.filter(esActivo).length;
    const pendientes = pedidos.length - activos;

    const filtros: FiltroTabla<PedidoAdmin>[] = [
        { id: 'activos', etiqueta: 'Activos', coincidir: esActivo },
        { id: 'pendientes', etiqueta: 'En ruta', coincidir: pedido => !esActivo(pedido) },
    ];

    const columnas: ColumnaTabla<PedidoAdmin>[] = [
        {
            clave: 'pedido',
            encabezado: 'Pedido',
            valor: pedido => pedido.number,
            render: pedido => <><strong>{pedido.number}</strong><small>{pedido.destination_city ?? pedido.country}</small></>,
        },
        {
            clave: 'fecha',
            encabezado: 'Fecha',
            valor: pedido => pedido.created_at,
            render: pedido => <>
                <span>{new Date(pedido.created_at).toLocaleDateString('es')}</span>
                <small>{new Date(pedido.created_at).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</small>
            </>,
        },
        {
            clave: 'productos',
            encabezado: 'Productos',
            valor: pedido => pedido.items.map(item => `${item.name} ${item.reference}`).join(' '),
            render: pedido => (
                <ul className="customer-orders-items">
                    {pedido.items.map((item, index) => (
                        <li key={`${pedido.id}-${item.product_id}-${index}`}>
                            <span className="customer-order-thumb">
                                {(() => {
                                    const url = item.image_url || item.product?.image_url;
                                    return url ? (
                                        <img
                                            src={url}
                                            alt=""
                                            loading="lazy"
                                            decoding="async"
                                            onError={evento => { evento.currentTarget.style.display = 'none'; }}
                                        />
                                    ) : <Package size={16} />;
                                })()}
                            </span>
                            <span className="customer-order-product">
                                <strong>{item.quantity} × {item.name}</strong>
                                <small>Ref. {item.reference}</small>
                                {item.technical_specs && item.technical_specs.length > 0 ? (
                                    <details className="customer-order-specs">
                                        <summary><ChevronDown size={12} /> Ficha técnica</summary>
                                        <dl>
                                            {item.technical_specs.map((spec, i) => (
                                                <div key={`${spec.name}-${i}`}><dt>{spec.name}</dt><dd>{spec.value}</dd></div>
                                            ))}
                                        </dl>
                                    </details>
                                ) : null}
                            </span>
                        </li>
                    ))}
                </ul>
            ),
        },
        {
            clave: 'estado',
            encabezado: 'Estado',
            valor: pedido => esActivo(pedido) ? 'activo' : pedido.status,
            render: pedido => <>
                <StatusBadge
                    texto={esActivo(pedido) ? 'Activo en mi tienda' : pedido.status === 'rejected' ? 'Rechazado' : 'En camino'}
                    tono={esActivo(pedido) ? 'verde' : pedido.status === 'rejected' ? 'rojo' : 'dorado'}
                />
                {pedido.estimated_arrival && !esActivo(pedido) ? (
                    <small className="customer-order-eta">
                        Llegada est. {new Date(pedido.estimated_arrival).toLocaleDateString('es')}
                    </small>
                ) : null}
            </>,
        },
        {
            clave: 'total',
            encabezado: 'Total',
            valor: pedido => pedido.total,
            render: pedido => <strong className="customer-order-total">{formatearMontoMercado(pedido.total, pedido.currency)}</strong>,
            alineacion: 'right',
        },
        {
            clave: 'acciones',
            encabezado: 'Acciones',
            render: pedido => (
                <div className="customer-order-actions">
                    <button type="button" onClick={() => setSeguimiento(pedido.id)} title="Ver ruta del pedido">
                        <MapPinned size={15} /> Seguir
                    </button>
                    {pedido.receipt || pedido.payment_status === 'paid' || pedido.payment_status === 'approved' ? (
                        <button type="button" onClick={() => onOpenReceipt(pedido.id)} title="Ver factura">
                            <FileText size={15} /> Ver Factura
                        </button>
                    ) : null}
                </div>
            ),
        },
    ];

    return (
        <section id="customer-section-orders" className="customer-orders-panel" aria-label="Mis pedidos B2B">
            <header className="customer-orders-panel-head">
                <div>
                    <span className="admin-eyebrow">MIS PEDIDOS A ORVEX</span>
                    <h2>Historial de compras</h2>
                    <p>Cada pedido que ORVEX despacha se vuelve inventario activo para tu dominio.</p>
                </div>
                <div className="customer-orders-counters">
                    <span><Package size={14} /> {pedidos.length} pedidos</span>
                    <span className="is-active"><CheckCircle2 size={14} /> {activos} activos</span>
                    <span className="is-pending"><Truck size={14} /> {pendientes} en ruta</span>
                </div>
            </header>

            {error ? <p className="admin-status-message" role="alert">{error}</p> : null}

            <SmartDataTable
                datos={pedidos}
                columnas={columnas}
                claveFila={pedido => pedido.id}
                cargando={cargando}
                minWidth={1000}
                pageSize={10}
                filtros={filtros}
                searchKeys={pedido => [
                    pedido.number,
                    pedido.country,
                    ...pedido.items.flatMap(item => [item.name, item.reference]),
                ]}
                tituloVacio={pedidos.length === 0 ? 'Aún no hay pedidos' : 'Sin resultados'}
                mensajeVacio={pedidos.length === 0
                    ? (mensajeVacio ?? 'Cuando realices tu primera compra en ORVEX, podrás seguirla desde aquí.')
                    : 'Prueba con otro número de pedido, producto o referencia.'}
                iconoVacio={ClipboardList}
            />

            <OrderTrackingMap orderId={seguimiento ?? 0} open={seguimiento !== null} onClose={() => setSeguimiento(null)} />
        </section>
    );
}
