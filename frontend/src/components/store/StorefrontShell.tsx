import { AnimatePresence, motion } from 'motion/react';
import { Check, CreditCard, FileText, ShieldCheck, Store, Truck, X } from 'lucide-react';

interface StorefrontShellProps {
    mostrarTrustStrip: boolean;
    pais: string;
    moneda: string;
    nombreTienda: string | null;
    pedidoConfirmado: string;
    reduceMotion: boolean;
    onCerrarToast: () => void;
}

/** Barra de confianza y toast de pedido de la vitrina pública, extraídos de App.tsx. */
export function StorefrontShell({
    mostrarTrustStrip,
    pais,
    moneda,
    nombreTienda,
    pedidoConfirmado,
    reduceMotion,
    onCerrarToast,
}: StorefrontShellProps) {
    return (
        <>
            {mostrarTrustStrip && (
                <div className="orvex-trust-strip" role="note" aria-label="Beneficios ORVEX">
                    <span><Truck size={14} /> Envío a todo {pais}</span>
                    <span><ShieldCheck size={14} /> Garantía ORVEX</span>
                    <span><FileText size={14} /> Factura incluida</span>
                    <span><CreditCard size={14} /> Pago seguro</span>
                    {nombreTienda ? <span className="is-store"><Store size={14} /> {nombreTienda} · {moneda}</span> : null}
                </div>
            )}
            <AnimatePresence initial={false}>
                {pedidoConfirmado && (
                    <motion.div
                        className="order-confirmation-toast"
                        role="status"
                        initial={reduceMotion ? false : { opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: reduceMotion ? 0 : 0.22 }}
                    >
                        <Check size={18} aria-hidden="true" />
                        <span>{pedidoConfirmado}</span>
                        <button type="button" onClick={onCerrarToast} aria-label="Cerrar confirmación del pedido"><X size={18} /></button>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
