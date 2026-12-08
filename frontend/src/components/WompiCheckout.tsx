import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, CheckCircle2, LoaderCircle, X } from 'lucide-react';
import { apiFetch, mensajeDeError } from '../services/api';

declare global {
    interface Window {
        WidgetCheckout?: new (params: Record<string, unknown>) => {
            open: (cb?: (t: { status?: string; id?: string; payment_method_type?: string }) => void) => void;
            on?: (evento: string, cb: (t: { status?: string; id?: string; payment_method_type?: string }) => void) => void;
        };
    }
}

export interface WompiCheckoutData {
    public_key: string;
    currency: string;
    amount_in_cents: number;
    reference: string;
    signature_integrity?: string;
    signature?: string;
    redirect_url: string;
    sandbox: boolean;
    customer_email?: string;
    customer_name?: string;
    customer_phone?: string;
}

/** Resultado real y verificado por el backend; nunca es el cierre del modal. */
export interface WompiResultado {
    transactionId: string;
    method: string;
    reference: string;
    amountInCents: number;
    currency: string;
}

interface Props {
    checkout?: WompiCheckoutData;
    datos?: WompiCheckoutData;
    orderId?: number | null;
    /** Alias compatible: ambos cierran sin confirmar pago; no equivale a onSuccess. */
    onCancel?: () => void;
    onClose?: () => void;
    onSuccess: (resultado: WompiResultado) => void;
}

type Estado = 'cargando' | 'listo' | 'verificando' | 'error';

const MENSAJE_PAGO_NO_COMPLETADO = "Pago no completado · Tu pedido quedó guardado en 'Mis Compras' como Pendiente de pago.";
const EVENTO_PAGO_NO_COMPLETADO = 'orvex:wompi-pago-no-completado';
const noop = (): void => undefined;

/** Modal de pago Wompi. Cancelar/cerrar siempre desmonta; solo verificación bancaria llama a onSuccess. */
export function WompiCheckout({ checkout, datos: datosProp, orderId, onCancel, onClose, onSuccess }: Props): ReactNode {
    const datos = checkout ?? datosProp;
    const contenedor = useRef<HTMLDivElement>(null);
    const canceladoRef = useRef(false);
    const exitoRef = useRef(false);
    const cancelarRef = useRef<(razon?: string) => void>(noop);
    const onCancelRef = useRef<() => void>(noop);
    const onSuccessRef = useRef(onSuccess);
    const fallbackTimerRef = useRef(0);
    const ocultarTimerRef = useRef(0);
    const autoAbiertoRef = useRef(false);
    const [estado, setEstado] = useState<Estado>('cargando');
    const [mensaje, setMensaje] = useState('');
    const [usandoRespaldo, setUsandoRespaldo] = useState(false);
    const [tiempoFallback, setTiempoFallback] = useState(false);
    const [ocultarAyuda, setOcultarAyuda] = useState(false);

    onCancelRef.current = onCancel ?? onClose ?? noop;
    onSuccessRef.current = onSuccess;

    const firma = datos?.signature_integrity ?? datos?.signature ?? '';
    const monto = useMemo(() => datos
        ? new Intl.NumberFormat('es-CO', { style: 'currency', currency: datos.currency || 'COP', maximumFractionDigits: 0 }).format(datos.amount_in_cents / 100)
        : '', [datos]);
    const urlRespaldo = useMemo(() => {
        if (! datos) return '';
        const p = new URLSearchParams({
            'public-key': datos.public_key,
            currency: datos.currency || 'COP',
            'amount-in-cents': String(datos.amount_in_cents),
            reference: datos.reference,
            'signature:integrity': firma,
            'redirect-url': datos.redirect_url,
        });
        return `https://checkout.wompi.co/p/?${p.toString()}`;
    }, [datos, firma]);

    useEffect(() => {
        if (!urlRespaldo || autoAbiertoRef.current) return;
        const esMovil = window.matchMedia('(max-width: 900px)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
        if (!esMovil) return;
        autoAbiertoRef.current = true;
        window.open(urlRespaldo, '_blank', 'noopener,noreferrer');
    }, [urlRespaldo]);

    /** Elimina nodos residuales de intentos Wompi anteriores antes de instanciar uno nuevo. */
    const limpiarResiduosWompi = (): void => {
        document.querySelectorAll('[class*="waybox"], iframe[src*="wompi"], .waybox-backdrop, .waybox-overlay, .wompi-widget-overlay, .wompi-overlay-widget').forEach(elemento => elemento.remove());
    };

    /** Nunca dejar scroll bloqueado ni overlays residuales de Wompi. */
    const limpiarCierreWompi = (): void => {
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
        limpiarResiduosWompi();
        document.querySelectorAll('.modal-backdrop').forEach(elemento => elemento.remove());
    };

    useEffect(() => {
        const onKeyDown = (evento: KeyboardEvent): void => {
            if (evento.key !== 'Escape') return;
            evento.preventDefault();
            evento.stopPropagation();
            cancelarRef.current();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, []);

    useEffect(() => () => {
        canceladoRef.current = true;
        window.clearTimeout(fallbackTimerRef.current);
        window.clearTimeout(ocultarTimerRef.current);
        limpiarCierreWompi();
    }, []);

    useEffect(() => {
        if (! datos) return;
        canceladoRef.current = false;
        exitoRef.current = false;
        setEstado('cargando');
        setUsandoRespaldo(false);
        setTiempoFallback(false);
        setOcultarAyuda(false);
        let intentos = 0;
        let temporizador = 0;

        const abrirRespaldo = (razon: string): void => {
            if (canceladoRef.current) return;
            window.clearTimeout(fallbackTimerRef.current);
            window.clearTimeout(ocultarTimerRef.current);
            setUsandoRespaldo(true);
            setTiempoFallback(true);
            setOcultarAyuda(false);
            setEstado('error');
            setMensaje(razon);
        };

        /** Cierre/cancelación: NUNCA confirma pago y el padre desmonta este modal. */
        const rechazar = (razon: string): void => { cancelarRef.current(razon); };

        const inicializar = (): void => {
            if (canceladoRef.current) return;
            if (! window.WidgetCheckout) {
                intentos += 1;
                if (intentos > 30) {
                    abrirRespaldo('La pasarela integrada no respondió. Puedes continuar de forma segura en Wompi.');
                    return;
                }
                temporizador = window.setTimeout(inicializar, 150);
                return;
            }
            if (! contenedor.current) return;
            const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.customer_email ?? '');
            const nombreValido = (datos.customer_name ?? '').trim().length >= 3;
            const telefonoLimpio = (datos.customer_phone ?? '').replace(/\D/g, '');
            const telefonoValido = telefonoLimpio.length >= 7;
            if (!datos.public_key || datos.public_key.includes('REEMPLAZAR')) {
                abrirRespaldo('Falta la llave pública de Wompi (WOMPI_PUBLIC_KEY). Configura las credenciales Sandbox en el backend.');
                return;
            }
            if (!firma) {
                abrirRespaldo('Falta la firma de integridad de Wompi. El backend no generó signature_integrity.');
                return;
            }
            if (!datos.reference || !datos.amount_in_cents || datos.amount_in_cents <= 0) {
                abrirRespaldo('La sesión de pago Wompi está incompleta (referencia o monto inválido).');
                return;
            }
            const parametrosBase: Record<string, unknown> = {
                currency: datos.currency || 'COP',
                amountInCents: datos.amount_in_cents,
                reference: datos.reference,
                publicKey: datos.public_key,
                signature: { integrity: firma },
                redirectUrl: datos.redirect_url,
            };
            let widget: InstanceType<NonNullable<typeof window.WidgetCheckout>>;
            try {
                limpiarResiduosWompi();
                const customerData: Record<string, string> = {};
                if (emailValido) customerData.email = (datos.customer_email as string).trim();
                if (nombreValido) {
                    customerData.fullName = (datos.customer_name as string).trim();
                    customerData.name = (datos.customer_name as string).trim();
                }
                if (telefonoValido) {
                    customerData.phoneNumber = telefonoLimpio.slice(-10);
                    customerData.phoneNumberPrefix = '+57';
                }
                try {
                    widget = new window.WidgetCheckout({
                        ...parametrosBase,
                        ...(Object.keys(customerData).length > 0 ? { customerData } : {}),
                    });
                } catch {
                    widget = new window.WidgetCheckout(parametrosBase);
                }

                const procesar = async (transaccion?: { status?: string; id?: string; payment_method_type?: string } | null): Promise<void> => {
                    window.clearTimeout(fallbackTimerRef.current);
                    setTiempoFallback(false);
                    // Sin transacción o estado distinto a APPROVED: nunca confirma.
                    if (! transaccion?.id || transaccion.status !== 'APPROVED') {
                        rechazar(MENSAJE_PAGO_NO_COMPLETADO);
                        return;
                    }
                    setEstado('verificando');
                    try {
                        // El backend consulta Wompi por ID y valida status, reference y monto.
                        const respuesta = await apiFetch('/api/wompi/verify', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                            body: JSON.stringify({
                                transaction_id: transaccion.id,
                                reference: datos.reference,
                                amount_in_cents: datos.amount_in_cents,
                                currency: datos.currency,
                            }),
                        });
                        const data = await respuesta.json();
                        if (! respuesta.ok || data.status !== 'APPROVED' || ! data.transaction_id) {
                            throw new Error(data.message ?? 'No se pudo confirmar el pago con Wompi.');
                        }
                        exitoRef.current = true;
                        setEstado('listo');
                        setMensaje(`Pago aprobado · Transacción ${data.transaction_id}`);
                        onSuccessRef.current({
                            transactionId: String(data.transaction_id),
                            method: String(data.payment_method_type ?? transaccion.payment_method_type ?? ''),
                            reference: datos.reference,
                            amountInCents: datos.amount_in_cents,
                            currency: datos.currency,
                        });
                    } catch (error) {
                        rechazar(mensajeDeError(error, 'No se pudo confirmar el pago con Wompi.'));
                    }
                };

                if (typeof widget.on === 'function') {
                    widget.on('transaction', transaccion => void procesar(transaccion));
                    widget.open();
                } else {
                    widget.open(procesar);
                }
                setEstado('listo');
                window.clearTimeout(ocultarTimerRef.current);
                ocultarTimerRef.current = window.setTimeout(() => setOcultarAyuda(true), 1000);
                window.clearTimeout(fallbackTimerRef.current);
                fallbackTimerRef.current = window.setTimeout(() => {
                    if (! canceladoRef.current && ! exitoRef.current) {
                        setTiempoFallback(true);
                        setOcultarAyuda(false);
                    }
                }, 3500);
            } catch {
                abrirRespaldo('No se pudo iniciar el widget. Continúa el pago en la pasarela segura de Wompi.');
            }
        };

        const script = document.createElement('script');
        script.src = 'https://checkout.wompi.co/widget.js';
        script.async = true;
        script.onload = inicializar;
        script.onerror = () => abrirRespaldo('No fue posible cargar el widget integrado. Tu pago puede continuar en Wompi.');
        document.head.appendChild(script);
        temporizador = window.setTimeout(() => {
            if (! canceladoRef.current && estado === 'cargando' && ! window.WidgetCheckout) {
                abrirRespaldo('La conexión con Wompi está tardando. Continúa en la pasarela segura.');
            }
        }, 6000);

        return () => {
            canceladoRef.current = true;
            window.clearTimeout(temporizador);
            window.clearTimeout(fallbackTimerRef.current);
            window.clearTimeout(ocultarTimerRef.current);
            script.remove();
        };
    }, [datos, firma]); // eslint-disable-line react-hooks/exhaustive-deps

    /** Cierre inmediato: no deja spinner ni fondo oscuro montado. */
    const cancelar = (_razon: string = MENSAJE_PAGO_NO_COMPLETADO): void => {
        if (canceladoRef.current || exitoRef.current) return;
        canceladoRef.current = true;
        window.clearTimeout(fallbackTimerRef.current);
        window.clearTimeout(ocultarTimerRef.current);
        setEstado('listo');
        setMensaje(_razon);
        setUsandoRespaldo(false);
        limpiarCierreWompi();
        window.dispatchEvent(new CustomEvent(EVENTO_PAGO_NO_COMPLETADO, { detail: MENSAJE_PAGO_NO_COMPLETADO }));
        onCancelRef.current();
    };
    cancelarRef.current = cancelar;

    const verificarEstadoPedido = async (): Promise<void> => {
        if (!orderId || canceladoRef.current || exitoRef.current) return;
        setEstado('verificando');
        setMensaje('Verificando estado del pago con ORVEX...');
        try {
            const respuesta = await apiFetch(`/api/orders/${orderId}/wompi/status`, {
                headers: { Accept: 'application/json' },
            });
            const data = await respuesta.json().catch(() => ({}));
            const paymentStatus = String((data as { payment_status?: string }).payment_status ?? '').toLowerCase();
            const orden = (data as { order?: { wompi_transaction_id?: string | null; payment_status?: string; currency?: string; total?: number } }).order;
            const aprobado = paymentStatus === 'approved' || paymentStatus === 'paid';
            const txId = String(orden?.wompi_transaction_id ?? '').trim();
            if (aprobado && txId) {
                exitoRef.current = true;
                setEstado('listo');
                setMensaje(`Pago aprobado · Transacción ${txId}`);
                onSuccessRef.current({
                    transactionId: txId,
                    method: 'WOMPI',
                    reference: datos!.reference,
                    amountInCents: datos!.amount_in_cents,
                    currency: datos!.currency,
                });
                return;
            }
            if (aprobado) {
                setEstado('listo');
                setMensaje('Pago aprobado. Estamos generando tu comprobante...');
                window.setTimeout(() => { void verificarEstadoPedido(); }, 1500);
                return;
            }
            setEstado('error');
            setMensaje('El pago aún no aparece aprobado. Si ya pagaste, espera unos segundos y vuelve a verificar.');
        } catch {
            setEstado('error');
            setMensaje('No fue posible verificar el estado del pago. Intenta nuevamente.');
        }
    };

    if (! datos) return null;
    // Tras 1 s deja solo el widget oficial; si no responde, reaparece el respaldo compacto en 3,5 s.
    if (ocultarAyuda && ! tiempoFallback && ! usandoRespaldo && estado !== 'verificando' && estado !== 'error' && !orderId) return null;

    return (
        <div className="orvex-modal-overlay wompi-overlay" role="dialog" aria-modal="true" aria-label="Pago con Wompi" onKeyDown={e => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelar(); }
        }}>
            <div className="orvex-modal-card wompi-modal">
                <button type="button" className="orvex-modal-close" onClick={() => cancelar()} aria-label="Cerrar sin pagar" title="Cerrar sin pagar"><X size={18} /></button>
                <div className="wompi-brand"><span className="wompi-brand-mark">ORVEX</span><span className="wompi-brand-divider" />WOMPI</div>
                <p className="wompi-kicker">PASARELA OFICIAL · {datos.sandbox ? 'SANDBOX' : 'PRODUCCIÓN'}</p>
                <h2>Pago seguro con Wompi</h2>
                <div className="wompi-resumen">
                    <span>Referencia <code>{datos.reference}</code></span>
                    <strong>{monto} {datos.currency}</strong>
                </div>

                {(estado === 'cargando' || estado === 'verificando') && (
                    <div className="wompi-loading-block">
                        <p className="wompi-estado">
                            <LoaderCircle size={16} className="wompi-spin" />
                            {estado === 'cargando' ? 'Cargando pasarela segura…' : 'Confirmando tu pago…'}
                        </p>
                        <button type="button" className="wompi-cancel-escape" onClick={() => cancelar()}>Cancelar y volver</button>
                    </div>
                )}
                {estado === 'listo' && mensaje.startsWith('Pago aprobado') && (
                    <p className="wompi-ok"><CheckCircle2 size={18} /> {mensaje}</p>
                )}
                {estado === 'error' && <p className="wompi-err" role="alert">{mensaje}</p>}

                <div ref={contenedor} className="wompi-container" />

                <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
                    <a className="wompi-fallback" href={urlRespaldo} target="_blank" rel="noopener noreferrer" onClick={limpiarResiduosWompi}>
                        Abrir checkout oficial Wompi <ArrowRight size={16} />
                    </a>
                    {orderId ? (
                        <button type="button" className="wompi-cancel-escape" onClick={() => void verificarEstadoPedido()} disabled={estado === 'verificando'}>
                            {estado === 'verificando' ? 'Verificando pago...' : 'Ya pagué, verificar estado'}
                        </button>
                    ) : null}
                    <p style={{ margin: 0, fontSize: 12, color: '#6b7280' }}>
                        Si cierras o cancelas el pago, tu pedido queda en <strong>Pendiente de pago</strong> y no se marcará como pagado.
                    </p>
                </div>
                <small className="wompi-medios">Nequi · PSE · Bancolombia · Tarjeta de crédito/débito</small>
            </div>
        </div>
    );
}
