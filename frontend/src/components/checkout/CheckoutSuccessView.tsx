import { CheckCircle2, Download, MapPinned, Printer, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../../services/api';

export interface ConfirmacionPago {
    orderId: number;
    numeroPedido: string;
    transaccionId: string;
    codigoRastreo: string;
    estimatedArrival: string | null;
    monto: number;
    moneda: string;
}

/** Vista de confirmación posterior al pago: trazabilidad completa en 1 pantalla. */
export function CheckoutSuccessView({ datos, onClose }: { datos: ConfirmacionPago; onClose: () => void }) {
    const descargarComprobante = async () => {
        try {
            const respuesta = await apiFetch(`/api/orders/${datos.orderId}/receipt`, {
                headers: { Accept: 'application/json' },
            });
            if (!respuesta.ok) return;
            const cuerpo: unknown = await respuesta.json();
            const url = cuerpo && typeof cuerpo === 'object' && 'receipt' in cuerpo
                ? (cuerpo as { receipt?: { pdf_url?: string } }).receipt?.pdf_url
                : undefined;
            if (url) window.open(url, '_blank', 'noopener,noreferrer');
            else window.print();
        } catch {
            window.print();
        }
    };

    const eta = datos.estimatedArrival
        ? new Date(datos.estimatedArrival).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })
        : 'Te avisaremos cuando ORVEX despache tu pedido.';

    return (
        <div className="checkout-success-overlay" role="dialog" aria-modal="true" aria-labelledby="checkout-success-title">
            <section className="checkout-success-card">
                <span className="checkout-success-icon"><CheckCircle2 size={30} /></span>
                <h2 id="checkout-success-title">¡Pago confirmado!</h2>
                <p className="checkout-success-sub">Tu compra está protegida y ya puedes seguirla en tiempo real.</p>

                <dl className="checkout-success-grid">
                    <div><dt>Pedido</dt><dd>{datos.numeroPedido}</dd></div>
                    <div><dt>ID de transacción</dt><dd><code>{datos.transaccionId}</code></dd></div>
                    <div><dt>Código de rastreo</dt><dd><code>{datos.codigoRastreo}</code></dd></div>
                    <div><dt>Total pagado</dt><dd>{new Intl.NumberFormat('es', { style: 'currency', currency: datos.moneda }).format(datos.monto)}</dd></div>
                </dl>

                <div className="checkout-success-eta">
                    <MapPinned size={17} aria-hidden="true" />
                    <div><strong>Entrega estimada</strong><span>{eta}</span></div>
                </div>

                <div className="checkout-success-actions">
                    <button type="button" className="admin-primary-action" onClick={() => void descargarComprobante()}>
                        <Download size={15} /> Descargar comprobante
                    </button>
                    <button type="button" className="admin-secondary-action" onClick={() => window.print()}>
                        <Printer size={15} /> Imprimir
                    </button>
                    <button type="button" className="admin-secondary-action" onClick={onClose}>Cerrar</button>
                </div>
                <p className="checkout-success-trust"><ShieldCheck size={14} /> Factura verificable · Garantía ORVEX</p>
            </section>
        </div>
    );
}
