import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check, Copy, MapPinned } from 'lucide-react';
import type { TiendaB2B } from '../../types';
import { DeliveryMiniMap } from '../common/DeliveryMiniMap';

interface StoreConfirmationViewProps {
    tiendaB2B: TiendaB2B;
    pedidoTiendaConfirmado: {
        number: string;
        trackingToken?: string | null;
        paymentInstructions: string;
        destinationCity?: string | null;
        estimatedArrival?: string | null;
        destination?: { lat: number; lng: number; etiqueta: string };
        origin?: { lat: number; lng: number; etiqueta: string };
    };
    onBackToStore: () => void;
    onTrackOrder: (token: string) => void;
}

export function StoreConfirmationView({
    tiendaB2B,
    pedidoTiendaConfirmado,
    onBackToStore,
    onTrackOrder,
}: StoreConfirmationViewProps) {
    const reduceMotion = useReducedMotion() ?? false;
    const [copiado, setCopiado] = useState(false);
    const trackingUrl = pedidoTiendaConfirmado.trackingToken
        ? `${window.location.origin}/tienda/${encodeURIComponent(tiendaB2B.slug)}?track=${encodeURIComponent(pedidoTiendaConfirmado.trackingToken)}`
        : null;

    const copiar = async () => {
        if (!trackingUrl) return;
        try {
            await navigator.clipboard.writeText(trackingUrl);
        } catch {
            const input = document.createElement('textarea');
            input.value = trackingUrl;
            document.body.appendChild(input);
            input.select();
            document.execCommand('copy');
            input.remove();
        }
        setCopiado(true);
        window.setTimeout(() => setCopiado(false), 2200);
    };

    return (
        <motion.section
            className="store-order-confirmation"
            initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
            <motion.div
                initial={reduceMotion ? false : { scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 20, delay: 0.05 }}
                style={{ display: 'inline-flex' }}
            >
                <Check size={42} aria-hidden="true" />
            </motion.div>
            <span className="admin-eyebrow">PEDIDO RECIBIDO</span>
            <h1>Gracias por comprar en {tiendaB2B.name}</h1>
            <p>Tu número de pedido es <strong>{pedidoTiendaConfirmado.number}</strong>.</p>
            {pedidoTiendaConfirmado.destination && (
                <div className="store-confirmation-map">
                    <span className="admin-eyebrow">TU ENTREGA</span>
                    <h2>Ruta estimada de tu pedido</h2>
                    <DeliveryMiniMap
                        origen={pedidoTiendaConfirmado.origin ?? { lat: 4.7110, lng: -74.0721, etiqueta: tiendaB2B.name }}
                        destino={pedidoTiendaConfirmado.destination}
                        eta={pedidoTiendaConfirmado.estimatedArrival}
                    />
                    <p>La ruta y la fecha son estimadas. El dueño de la tienda confirmará la entrega.</p>
                </div>
            )}
            {pedidoTiendaConfirmado.trackingToken ? (
                <div className="store-confirmation-tracking">
                    <button
                        className="receipt-action-button"
                        type="button"
                        onClick={() => onTrackOrder(pedidoTiendaConfirmado.trackingToken as string)}
                    >
                        <MapPinned size={16} /> Seguir mi pedido hasta la puerta
                    </button>
                    <button className="store-copy-link-btn" type="button" onClick={() => void copiar()} aria-live="polite">
                        <Copy size={15} aria-hidden="true" /> {copiado ? 'Enlace copiado' : 'Copiar enlace de rastreo'}
                    </button>
                    <p className="store-confirmation-token">Token de rastreo: <code>{pedidoTiendaConfirmado.trackingToken}</code></p>
                </div>
            ) : null}
            <section>
                <h2>Instrucciones para pagar</h2>
                <p>{pedidoTiendaConfirmado.paymentInstructions}</p>
            </section>
            <p>El dueño revisará el pago y actualizará el pedido. Esta orden no es un cobro confirmado por ORVEX.</p>
            <button className="receipt-action-button" type="button" onClick={onBackToStore}>
                Volver a la tienda
            </button>
        </motion.section>
    );
}
