import { useState } from 'react';
import { CheckCircle2, Copy, X } from 'lucide-react';
import { apiFetch } from '../services/api';

export interface LocalPaymentData {
    provider: 'paypal' | 'stripe' | 'zelle' | 'pago_movil';
    currency: string;
    amount: number;
    reference: string;
    instructions: string;
    sandbox: boolean;
    orderId: number;
}

const ETIQUETAS: Record<LocalPaymentData['provider'], string> = {
    paypal: 'PayPal Sandbox',
    stripe: 'Stripe Sandbox',
    zelle: 'Zelle',
    pago_movil: 'Pago Móvil',
};

/** Checkout sandbox 100% local: no abre dominios externos ni modifica el CSP. */
export function LocalPaymentModal({ data, onClose, onConfirmado }: { data: LocalPaymentData; onClose: () => void; onConfirmado: () => void }) {
    const [enviando, setEnviando] = useState(false);
    const [mensaje, setMensaje] = useState('');
    const [copiado, setCopiado] = useState(false);

    const confirmar = async (approved: boolean) => {
        setEnviando(true);
        setMensaje('');
        try {
            const respuesta = await apiFetch(`/api/orders/${data.orderId}/local-payment/confirm`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ reference: data.reference, approved }),
            });
            const cuerpo: unknown = await respuesta.json().catch(() => ({}));
            const texto = cuerpo && typeof cuerpo === 'object' && 'message' in cuerpo && typeof cuerpo.message === 'string'
                ? cuerpo.message : 'No fue posible verificar el pago.';
            setMensaje(texto);
            if (respuesta.ok && approved) {
                onConfirmado();
                window.setTimeout(onClose, 1600);
            }
        } finally {
            setEnviando(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-gray-950/75 p-4" role="dialog" aria-modal="true" aria-labelledby="local-pay-title">
            <section className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-[#b48642]">ORVEX · Sandbox local</p>
                        <h2 id="local-pay-title" className="mt-1 text-xl font-black text-[#0f172a]">Pagar con {ETIQUETAS[data.provider]}</h2>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-full p-2 text-gray-500 hover:bg-gray-100" aria-label="Cerrar"><X size={18} /></button>
                </div>
                <p className="mt-3 text-sm text-[#334155]">Entorno de demostración: no se realiza ningún cobro externo ni se abre un sitio de terceros.</p>

                <dl className="local-pay-resumen">
                    <div><dt>Monto</dt><dd>{new Intl.NumberFormat('es', { style: 'currency', currency: data.currency }).format(data.amount)}</dd></div>
                    <div><dt>Referencia</dt><dd>
                        <code>{data.reference}</code>
                        <button type="button" aria-label="Copiar referencia" onClick={async () => {
                            try { await navigator.clipboard.writeText(data.reference); setCopiado(true); window.setTimeout(() => setCopiado(false), 1500); } catch { /* selección manual */ }
                        }}>{copiado ? <CheckCircle2 size={14} /> : <Copy size={14} />}</button>
                    </dd></div>
                    <div><dt>Instrucciones</dt><dd>{data.instructions}</dd></div>
                </dl>

                {mensaje ? <p className="local-pay-mensaje" role="status">{mensaje}</p> : null}

                <div className="local-pay-acciones">
                    <button type="button" className="admin-secondary-action" disabled={enviando} onClick={() => void confirmar(false)}>Cancelar pago</button>
                    <button type="button" className="admin-primary-action" disabled={enviando} onClick={() => void confirmar(true)}>
                        {enviando ? 'Verificando…' : 'Simular pago aprobado'}
                    </button>
                </div>
            </section>
        </div>
    );
}
