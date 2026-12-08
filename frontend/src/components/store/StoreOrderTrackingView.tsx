import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
    CheckCircle2,
    Copy,
    MapPinned,
    Package,
    PackageCheck,
    Truck,
    X,
} from 'lucide-react';
import { DeliveryMiniMap } from '../common/DeliveryMiniMap';
import { formatearMontoMercado } from '../../utils/format';

interface TrackingEvento {
    status: string;
    title: string;
    description: string;
    location: string;
    done: boolean;
}

interface TrackingItem {
    name: string;
    reference?: string | null;
    quantity: number;
    unit_price: number;
    subtotal: number;
}

interface TrackingData {
    number: string;
    store_name: string;
    status: string;
    payment_status: string;
    currency?: string;
    total?: number;
    estimated_arrival: string | null;
    destination_city: string;
    origin: { lat: number; lng: number; etiqueta: string };
    destination: { lat: number; lng: number; etiqueta: string };
    items?: TrackingItem[];
    events: TrackingEvento[];
}

const ICONOS: Record<string, typeof Package> = {
    registrado: Package,
    en_bodega: PackageCheck,
    en_transito: Truck,
    en_reparto: MapPinned,
    entregado_en_direccion: CheckCircle2,
};

function etiquetaPago(status: string): string {
    const map: Record<string, string> = {
        pending: 'Pendiente',
        paid: 'Pagado',
        approved: 'Aprobado',
        verified_manually: 'Verificado por la tienda',
        por_cobrar: 'Por cobrar',
        failed: 'No aprobado',
        cancelled: 'Cancelado',
        not_received: 'No recibido',
    };
    return map[status] ?? status;
}

interface StoreOrderTrackingViewProps {
    token: string;
    onClose: () => void;
}

/** Seguimiento público (sin login) del pedido de un cliente ordinario. */
export function StoreOrderTrackingView({ token, onClose }: StoreOrderTrackingViewProps) {
    const reduceMotion = useReducedMotion() ?? false;
    const [datos, setDatos] = useState<TrackingData | null>(null);
    const [error, setError] = useState('');
    const [copiado, setCopiado] = useState(false);

    useEffect(() => {
        let activo = true;
        fetch(`/api/stores/orders/track/${encodeURIComponent(token)}`, { headers: { Accept: 'application/json' } })
            .then(async respuesta => {
                const json = await respuesta.json().catch(() => ({}));
                if (!activo) return;
                if (!respuesta.ok) {
                    setError((json as { message?: string }).message ?? 'No fue posible consultar el seguimiento.');
                    return;
                }
                setDatos(json as TrackingData);
            })
            .catch(() => { if (activo) setError('No fue posible conectar con ORVEX.'); });
        return () => { activo = false; };
    }, [token]);

    const copiar = async () => {
        const url = `${window.location.origin}${window.location.pathname}?track=${encodeURIComponent(token)}`;
        try {
            await navigator.clipboard.writeText(url);
        } catch {
            const input = document.createElement('textarea');
            input.value = url;
            document.body.appendChild(input);
            input.select();
            document.execCommand('copy');
            input.remove();
        }
        setCopiado(true);
        window.setTimeout(() => setCopiado(false), 2200);
    };

    const estadoPago = datos ? etiquetaPago(datos.payment_status) : '';
    const moneda = datos?.currency ?? 'COP';
    const total = datos?.total ?? 0;

    return (
        <AnimatePresence>
            <motion.div
                className="b2c-tracking-overlay"
                role="dialog"
                aria-modal="true"
                aria-label="Seguimiento de mi pedido"
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0 }}
            >
                <motion.section
                    className="b2c-tracking-panel"
                    initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={reduceMotion ? { duration: 0 } : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                    <header className="b2c-tracking-head">
                        <div>
                            <span className="admin-eyebrow">SEGUIMIENTO EN VIVO</span>
                            <h2>Tu pedido va en camino</h2>
                            <p>
                                Pedido <strong>{datos?.number ?? '…'}</strong>
                                {datos?.store_name ? ` · ${datos.store_name}` : ''}
                            </p>
                        </div>
                        <button type="button" onClick={onClose} aria-label="Cerrar seguimiento"><X size={19} /></button>
                    </header>

                    {error ? <p className="admin-status-message" role="alert">{error}</p> : null}

                    {datos ? (
                        <>
                            <div className="b2c-tracking-meta">
                                <span className={`b2c-tracking-pill ${datos.payment_status === 'paid' || datos.payment_status === 'approved' || datos.payment_status === 'verified_manually' ? 'is-ok' : ''}`}>
                                    Pago: {estadoPago}
                                </span>
                                <span className="b2c-tracking-pill">Total: {formatearMontoMercado(total, moneda)}</span>
                                <button type="button" className="b2c-tracking-copy" onClick={() => void copiar()} aria-live="polite">
                                    <Copy size={14} aria-hidden="true" /> {copiado ? 'Enlace copiado' : 'Copiar enlace'}
                                </button>
                            </div>

                            <DeliveryMiniMap
                                origen={datos.origin}
                                destino={datos.destination}
                                eta={datos.estimated_arrival ?? undefined}
                                estado={datos.status === 'delivered' ? 'entregado' : datos.status === 'shipped' ? 'en_transito' : undefined}
                            />

                            <ol className="b2c-tracking-steps">
                                {datos.events.map((evento, index) => {
                                    const Icono = ICONOS[evento.status] ?? Package;
                                    return (
                                        <motion.li
                                            key={evento.status}
                                            className={evento.done ? 'is-done' : ''}
                                            initial={reduceMotion ? false : { opacity: 0, x: -8 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            transition={reduceMotion ? { duration: 0 } : { duration: 0.22, delay: Math.min(index, 6) * 0.04 }}
                                        >
                                            <span className="b2c-tracking-step-icon"><Icono size={17} /></span>
                                            <div>
                                                <strong>{evento.title}</strong>
                                                <p>{evento.description}</p>
                                                <small>{evento.location}</small>
                                            </div>
                                        </motion.li>
                                    );
                                })}
                            </ol>

                            {Array.isArray(datos.items) && datos.items.length > 0 && (
                                <div className="b2c-tracking-items">
                                    <h3>Resumen del pedido</h3>
                                    <ul>
                                        {datos.items.map((item, idx) => (
                                            <li key={`${item.reference ?? item.name}-${idx}`}>
                                                <span>{item.quantity}× {item.name}</span>
                                                <strong>{formatearMontoMercado(item.subtotal, moneda)}</strong>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            <p className="b2c-tracking-note">
                                Te avisaremos por notificación en cada avance, hasta que llegue a la puerta de tu casa.
                            </p>
                        </>
                    ) : (
                        <div className="b2c-tracking-loading" role="status" aria-busy="true">Cargando la ruta de tu pedido…</div>
                    )}
                </motion.section>
            </motion.div>
        </AnimatePresence>
    );
}
