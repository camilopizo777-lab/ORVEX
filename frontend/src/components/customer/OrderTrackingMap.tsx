import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, FileText, Package, Store, Truck, X } from 'lucide-react';
import { SkeletonTable } from '../common/Skeleton';
import { DeliveryMiniMap } from '../common/DeliveryMiniMap';
import { apiFetch, mensajeDeError } from '../../services/api';

interface TrackingEvent {
    id: number;
    status: string;
    title: string;
    description: string | null;
    location: string | null;
    latitude: string | null;
    longitude: string | null;
    occurred_at: string;
}

interface TrackingData {
    shipping_status: string;
    estimated_arrival: string | null;
    destination_city: string | null;
    destination: { lat: number; lng: number; etiqueta: string };
    origin: { lat: number; lng: number; etiqueta: string };
    events: TrackingEvent[];
}

interface OrderTrackingMapProps {
    orderId: number;
    open: boolean;
    onClose: () => void;
}

const ESTADOS = [
    { key: 'pendiente_despacho', label: 'Registrado', icono: FileText },
    { key: 'en_bodega', label: 'En bodega', icono: Package },
    { key: 'en_transito', label: 'En camino', icono: Truck },
    { key: 'entregado', label: 'Entregado', icono: CheckCircle2 },
];

export function OrderTrackingMap({ orderId, open, onClose }: OrderTrackingMapProps) {
    const [data, setData] = useState<TrackingData | null>(null);
    const [error, setError] = useState('');
    const [cargando, setCargando] = useState(false);

    useEffect(() => {
        if (!open) return;
        setCargando(true);
        setError('');
        apiFetch(`/api/orders/${orderId}/tracking`, { headers: { Accept: 'application/json' } })
            .then(async response => {
                if (!response.ok) throw new Error('No fue posible consultar el seguimiento.');
                setData(await response.json());
            })
            .catch(err => setError(mensajeDeError(err, 'No fue posible consultar el seguimiento.')))
            .finally(() => setCargando(false));
    }, [orderId, open]);

    if (!open) return null;

    const indiceActual = data ? Math.max(0, ESTADOS.findIndex(e => e.key === data.shipping_status)) : 0;

    return (
        <div className="tracking-overlay" role="dialog" aria-modal="true" aria-label="Seguimiento del pedido" onClick={onClose}>
            <div className="tracking-panel" onClick={event => event.stopPropagation()}>
                <div className="tracking-header">
                    <div>
                        <span className="admin-eyebrow">SEGUIMIENTO DE TU PEDIDO</span>
                        <h2>Ruta a tu bodega</h2>
                        <p>Cada avance se registra automáticamente cuando ORVEX despacha tu pedido.</p>
                    </div>
                    <button type="button" className="admin-close-button" onClick={onClose} aria-label="Cerrar seguimiento"><X size={18} /></button>
                </div>

                {cargando ? <SkeletonTable filas={3} columnas={3} /> : null}
                {error ? <p className="admin-status-message" role="alert">{error}</p> : null}

                {data ? (
                    <>
                        <div className="tracking-map">
                            <DeliveryMiniMap
                                origen={data.origin}
                                destino={data.destination}
                                eta={data.estimated_arrival}
                                estado={data.shipping_status}
                            />
                        </div>

                        <div className="delivery-progress" role="progressbar" aria-valuenow={indiceActual + 1} aria-valuemin={1} aria-valuemax={ESTADOS.length} aria-label="Progreso del envío">
                            {ESTADOS.map((paso, idx) => (
                                <span key={paso.key} className={idx <= indiceActual ? 'is-done' : ''} />
                            ))}
                        </div>

                        <div className="tracking-steps">
                            {ESTADOS.map((paso, idx) => {
                                const Icono = paso.icono;
                                return (
                                    <div key={paso.key} className={`tracking-step ${idx <= indiceActual ? 'is-done' : ''} ${idx === indiceActual ? 'is-current' : ''}`}>
                                        <span className="tracking-step-icon"><Icono size={19} aria-hidden="true" /></span>
                                        <span className="tracking-step-label">{paso.label}</span>
                                    </div>
                                );
                            })}
                        </div>

                        {data.estimated_arrival ? (
                            <p className="tracking-eta">
                                <Clock size={15} aria-hidden="true" /> Llegada estimada: <strong>{new Date(data.estimated_arrival).toLocaleString('es')}</strong>
                            </p>
                        ) : null}

                        <div className="tracking-timeline">
                            {data.events.map(event => (
                                <div className="tracking-event" key={event.id}>
                                    <span className="tracking-event-dot" />
                                    <div>
                                        <strong>{event.title}</strong>
                                        <p>{event.description}</p>
                                        <small>{event.location ? <><Store size={10} aria-hidden="true" /> {event.location} · </> : null}{new Date(event.occurred_at).toLocaleString('es')}</small>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                ) : null}
            </div>
        </div>
    );
}
