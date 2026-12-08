import type { MovimientoCredito, ResumenCredito } from '../../types';
import { CreditCard, ClipboardList } from 'lucide-react';
import { SmartDataTable, type ColumnaTabla, type FiltroTabla } from '../common/SmartDataTable';
import { formatearMontoMercado } from '../../utils/format';

const ETIQUETAS: Record<string, string> = {
    sale: 'Consumo por pedido',
    payment: 'Abono recibido',
    reversal: 'Reversión',
};

const filtros: FiltroTabla<MovimientoCredito>[] = [
    { id: 'sale', etiqueta: 'Consumos', coincidir: movimiento => movimiento.type === 'sale' },
    { id: 'payment', etiqueta: 'Abonos', coincidir: movimiento => movimiento.type === 'payment' },
    { id: 'reversal', etiqueta: 'Reversiones', coincidir: movimiento => movimiento.type === 'reversal' },
];

const columnas: ColumnaTabla<MovimientoCredito>[] = [
    {
        clave: 'fecha',
        encabezado: 'Fecha',
        valor: movimiento => movimiento.created_at,
        render: movimiento => new Date(movimiento.created_at).toLocaleDateString('es'),
    },
    {
        clave: 'tipo',
        encabezado: 'Movimiento',
        valor: movimiento => ETIQUETAS[movimiento.type] ?? movimiento.type,
        render: movimiento => <span className={`credit-tipo ${movimiento.type}`}>{ETIQUETAS[movimiento.type] ?? movimiento.type}</span>,
    },
    {
        clave: 'detalle',
        encabezado: 'Detalle',
        valor: movimiento => movimiento.note ?? (movimiento.order_id ? `Pedido #${movimiento.order_id}` : ''),
        render: movimiento => movimiento.note ?? (movimiento.order_id ? `Pedido #${movimiento.order_id}` : '—'),
    },
    {
        clave: 'valor',
        encabezado: 'Valor',
        valor: movimiento => movimiento.amount,
        render: movimiento => (
            <span className={movimiento.type === 'payment' || movimiento.type === 'reversal' ? 'is-positive' : ''}>
                {movimiento.type === 'payment' || movimiento.type === 'reversal' ? '+' : '−'}{formatearMontoMercado(movimiento.amount, 'COP')}
            </span>
        ),
        alineacion: 'right',
    },
];

/** Cupo, deuda y movimientos del cliente B2B. */
export function CreditPanel({ credito }: { credito: ResumenCredito | null }) {
    if (!credito) return <p className="admin-status-message" role="status">Cargando tu cartera…</p>;

    const porcentaje = credito.credit_limit > 0
        ? Math.min(100, Math.round((credito.current_debt / credito.credit_limit) * 100))
        : 0;

    return (
        <section id="customer-section-cartera" className="credit-panel" aria-label="Mi cartera B2B">
            <header>
                <span className="admin-eyebrow">MI CARTERA ORVEX</span>
                <h2>Cupo de crédito</h2>
                <p>Consulta tu cupo disponible para armar pedidos a crédito.</p>
            </header>

            <div className="credit-cards">
                <article><small>Cupo aprobado</small><strong>{formatearMontoMercado(credito.credit_limit, 'COP')}</strong></article>
                <article className="is-debt"><small>Deuda actual</small><strong>{formatearMontoMercado(credito.current_debt, 'COP')}</strong></article>
                <article className="is-available"><small>Disponible</small><strong>{formatearMontoMercado(credito.available_credit, 'COP')}</strong></article>
            </div>

            <div className="credit-progress"><span style={{ width: `${porcentaje}%` }} /></div>
            <small className="credit-progress-label">{porcentaje}% de tu cupo utilizado</small>

            <SmartDataTable
                datos={credito.movements}
                columnas={columnas}
                claveFila={movimiento => movimiento.id}
                minWidth={640}
                pageSize={10}
                filtros={filtros}
                searchKeys={movimiento => [
                    ETIQUETAS[movimiento.type] ?? movimiento.type,
                    movimiento.note ?? '',
                    movimiento.order_id ? `Pedido #${movimiento.order_id}` : '',
                ]}
                tituloVacio="Sin movimientos"
                mensajeVacio="Todavía no hay movimientos de cartera."
                iconoVacio={ClipboardList}
                toolbarExtra={<span className="credit-movements-icon" aria-hidden="true"><CreditCard size={14} /></span>}
            />
        </section>
    );
}
