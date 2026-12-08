import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Check, CreditCard, Landmark, LoaderCircle, Lock, ShieldCheck, Store, Truck } from 'lucide-react';
import type { CountryCode, ItemCarrito, MetodoPagoConfigurado, TiendaB2B } from '../../types';
import { DEPARTAMENTOS_COLOMBIA, type MunicipioDane } from '../../types';
import { PaymentMethodLogos } from '../PaymentMethodLogos';
import { calcularPrecioFinal, formatearMontoMercado } from '../../utils/format';
import type { LegalSlug } from '../legal/LegalCenterView';

export interface DatosComprador {
    name: string;
    email: string;
    phone: string;
    line1: string;
    line2: string;
    city: string;
    region: string;
    postal_code: string;
}

interface StoreCheckoutViewProps {
    tiendaB2B: TiendaB2B;
    mensajePedidoTienda: string;
    requiereLoginPedido?: boolean;
    onRequireLogin?: () => void;
    datosComprador: DatosComprador;
    onDatosCompradorChange: React.Dispatch<React.SetStateAction<DatosComprador>>;
    onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
    paisSeleccionado: CountryCode;
    metodosPagoDisponibles: MetodoPagoConfigurado[];
    metodoPagoSeleccionadoId: number | null;
    onMetodoPagoSelect: (id: number) => void;
    pedidoTiendaEnviando: boolean;
    carrito: ItemCarrito[];
    moneda: string;
    subtotalCarrito: number;
    comisionistaAsignado: { id: number; name: string; code: string; ref_code: string; commission_rate: number } | null;
    refCodeSeleccionado: string | null;
    onRefCodeSelect: (refCode: string | null) => void;
    carritoDeOtraTienda: boolean;
    onVaciarCarritoParaTienda: () => void;
    /** Cliente al detal (B2C): sin crédito mayorista ni copy de revendedor. */
    esDetalleB2C?: boolean;
    onOpenLegal?: (slug: LegalSlug) => void;
}

export function StoreCheckoutView({
    tiendaB2B,
    mensajePedidoTienda,
    requiereLoginPedido = false,
    onRequireLogin,
    datosComprador,
    onDatosCompradorChange,
    onSubmit,
    paisSeleccionado,
    metodosPagoDisponibles,
    metodoPagoSeleccionadoId,
    onMetodoPagoSelect,
    pedidoTiendaEnviando,
    carrito,
    moneda,
    subtotalCarrito,
    comisionistaAsignado,
    refCodeSeleccionado,
    onRefCodeSelect,
    carritoDeOtraTienda,
    onVaciarCarritoParaTienda,
    esDetalleB2C = false,
    onOpenLegal,
}: StoreCheckoutViewProps) {
    const reduceMotion = useReducedMotion() ?? false;
    const [municipios, setMunicipios] = useState<MunicipioDane[]>([]);
    const [daneCode, setDaneCode] = useState('');
    const [errorLocal, setErrorLocal] = useState('');
    const esColombia = paisSeleccionado === 'Colombia' || (paisSeleccionado as string) === 'CO';

    useEffect(() => {
        if (!esColombia || !datosComprador.region) { setMunicipios([]); return; }
        const controller = new AbortController();
        fetch(`/api/shipping/municipalities?department=${encodeURIComponent(datosComprador.region)}`, { signal: controller.signal, headers: { Accept: 'application/json' } })
            .then(r => r.ok ? r.json() : { municipalities: [] })
            .then((d: { municipalities?: MunicipioDane[] }) => setMunicipios(Array.isArray(d.municipalities) ? d.municipalities : []))
            .catch(() => setMunicipios([]));
        return () => controller.abort();
    }, [esColombia, datosComprador.region]);

    const validar = (): string | null => {
        if (!datosComprador.name.trim()) return 'Ingresa tu nombre completo.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datosComprador.email.trim())) return 'Ingresa un correo electrónico válido.';
        if (datosComprador.phone.trim().length < 7) return 'Ingresa un teléfono de contacto válido.';
        if (!datosComprador.line1.trim()) return 'Ingresa la dirección de entrega.';
        if (!datosComprador.city.trim()) return esColombia ? 'Selecciona un municipio.' : 'Ingresa la ciudad de entrega.';
        if (esColombia && !datosComprador.region.trim()) return 'Selecciona un departamento.';
        if (carrito.length === 0) return 'Tu carrito está vacío.';
        return null;
    };

    const mensajeVisible = errorLocal || mensajePedidoTienda;

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const err = validar();
        if (err) {
            setErrorLocal(err);
            return;
        }
        setErrorLocal('');
        onSubmit(event);
    };

    const lineas = useMemo(() => carrito.map((item) => {
        const precio = calcularPrecioFinal(item.producto, paisSeleccionado) ?? 0;
        return { item, precio, total: precio * item.cantidad };
    }), [carrito, paisSeleccionado]);

    return (
        <motion.section
            className="store-checkout-page"
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
            <div className="store-checkout-heading">
                <div className="checkout-heading-copy">
                    <span className="admin-eyebrow">COMPRA EN TIENDA</span>
                    <h1>Finalizar compra</h1>
                    <p>Pedido a <strong>{tiendaB2B.name}</strong>. Tu compra y pago son independientes de ORVEX.</p>
                </div>
                <span className="checkout-store-badge"><Store size={15} aria-hidden="true" /> {tiendaB2B.name}</span>
            </div>

            <AnimatePresence initial={false}>
                {mensajeVisible && (
                    <motion.div className="admin-status-message" role="alert" initial={reduceMotion ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}>
                        <span>{mensajeVisible}</span>
                        {requiereLoginPedido && <button type="button" className="cart-login-inline" onClick={onRequireLogin}>Iniciar sesión</button>}
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="store-checkout-layout">
                <form className="store-checkout-form" onSubmit={handleSubmit} noValidate aria-busy={pedidoTiendaEnviando}>
                    <section className="checkout-step">
                        <div className="checkout-step-head">
                            <span className="checkout-step-number">01</span>
                            <div><h2>Tus datos</h2><p>Te contactaremos para confirmar tu pedido.</p></div>
                        </div>
                        <div className="checkout-step-body">
                            <label>Nombre completo<input required maxLength={255} autoComplete="name" value={datosComprador.name} onChange={event => onDatosCompradorChange(current => ({ ...current, name: event.target.value }))} /></label>
                            <label>Correo electrónico<input required type="email" maxLength={255} autoComplete="email" value={datosComprador.email} onChange={event => onDatosCompradorChange(current => ({ ...current, email: event.target.value }))} /></label>
                            <label>Teléfono<input required type="tel" maxLength={40} autoComplete="tel" inputMode="tel" value={datosComprador.phone} onChange={event => onDatosCompradorChange(current => ({ ...current, phone: event.target.value }))} /></label>
                        </div>
                    </section>

                    <section className="checkout-step">
                        <div className="checkout-step-head">
                            <span className="checkout-step-number">02</span>
                            <div><h2>Dirección de entrega</h2><p>El dueño de la tienda coordinará la entrega contigo.</p></div>
                        </div>
                        <div className="checkout-step-body">
                            <label>Dirección<input required maxLength={255} autoComplete="address-line1" value={datosComprador.line1} onChange={event => onDatosCompradorChange(current => ({ ...current, line1: event.target.value }))} /></label>
                            <label>Apartamento, interior u otra referencia<input maxLength={255} autoComplete="address-line2" value={datosComprador.line2} onChange={event => onDatosCompradorChange(current => ({ ...current, line2: event.target.value }))} /></label>
                            {esColombia ? (
                                <div className="store-checkout-fields">
                                    <label>Departamento
                                        <select required value={datosComprador.region} onChange={event => { onDatosCompradorChange(current => ({ ...current, region: event.target.value, city: '' })); setDaneCode(''); }}>
                                            <option value="">Selecciona departamento</option>
                                            {DEPARTAMENTOS_COLOMBIA.map(dep => <option key={dep} value={dep}>{dep}</option>)}
                                        </select>
                                    </label>
                                    <label>Ciudad / municipio
                                        <select required value={daneCode} onChange={event => {
                                            const code = event.target.value;
                                            setDaneCode(code);
                                            const m = municipios.find(x => x.code === code);
                                            onDatosCompradorChange(current => ({ ...current, city: m?.name || '', region: m?.department || current.region }));
                                        }} disabled={!datosComprador.region}>
                                            <option value="">{datosComprador.region ? 'Selecciona municipio' : 'Primero elige departamento'}</option>
                                            {municipios.map(m => <option key={m.code} value={m.code}>{m.name}</option>)}
                                        </select>
                                    </label>
                                </div>
                            ) : (
                                <div className="store-checkout-fields">
                                    <label>Ciudad<input required maxLength={120} autoComplete="address-level2" value={datosComprador.city} onChange={event => onDatosCompradorChange(current => ({ ...current, city: event.target.value }))} /></label>
                                    <label>Departamento / región<input maxLength={120} autoComplete="address-level1" value={datosComprador.region} onChange={event => onDatosCompradorChange(current => ({ ...current, region: event.target.value }))} /></label>
                                </div>
                            )}
                            <label>Código postal<input maxLength={30} autoComplete="postal-code" value={datosComprador.postal_code} onChange={event => onDatosCompradorChange(current => ({ ...current, postal_code: event.target.value }))} /></label>
                        </div>
                    </section>

                    <section className="checkout-step">
                        <div className="checkout-step-head">
                            <span className="checkout-step-number">03</span>
                            <div><h2>{esDetalleB2C ? 'Pago y entrega' : 'Acuerdo de surtido'}</h2>
                                <p>{esDetalleB2C
                                    ? 'Compra al detal: tu pedido lo despacha directamente la Tienda Oficial Aliada.'
                                    : 'No pagas nada en este sitio. ORVEX te surte y tú vendes en tu dominio.'}</p>
                            </div>
                        </div>
                        <div className="checkout-step-body">
                            {esDetalleB2C ? (
                                <div className="checkout-credit-banner">
                                    <Check size={18} aria-hidden="true" />
                                    <div>
                                        <strong>Compra protegida — despacho por {tiendaB2B.name}</strong>
                                        <span>Selecciona un método de pago al detal. La Tienda Aliada Oficial prepara y despacha tu pedido a la dirección indicada. No se aplica crédito mayorista ni cupo B2B.</span>
                                    </div>
                                </div>
                            ) : (
                            <div className="checkout-credit-banner">
                                <Check size={18} aria-hidden="true" />
                                <div>
                                    <strong>Pedido a crédito — sin pago en la web</strong>
                                    <span>Recibes la mercancía en la dirección indicada, montas tu catálogo y la vendes a tus clientes. ORVEX acordará el cobro contigo por separado.</span>
                                </div>
                            </div>
                            )}
                            {metodosPagoDisponibles.length > 0 ? (
                                <details className="checkout-optional-payment" open={esDetalleB2C}>
                                    <summary>{esDetalleB2C ? `Métodos de pago al detal — ${paisSeleccionado}` : `¿Prefieres coordinar un pago manual con ${tiendaB2B.name}? (opcional)`}</summary>
                                    <div className="store-payment-options">
                                        {esColombia && (() => {
                                            const wompi = metodosPagoDisponibles.find(method => method.method === 'wompi');
                                            const wompiId = wompi?.id ?? -1;
                                            return (
                                                <label className="store-payment-option store-wompi-card">
                                                    <input type="radio" name="store-payment-method" value={wompiId} checked={metodoPagoSeleccionadoId === wompiId || (metodoPagoSeleccionadoId === null && esColombia)} onChange={() => onMetodoPagoSelect(wompiId)} />
                                                    <span className="checkout-payment-icon wompi-icon"><CreditCard size={19} aria-hidden="true" /></span>
                                                    <span className="checkout-payment-copy">
                                                        <strong>Pago en línea seguro — Wompi Bancolombia</strong>
                                                        <small>Aprobación inmediata — Protegido con cifrado bancario</small>
                                                        <PaymentMethodLogos size="md" />
                                                    </span>
                                                    <span className="checkout-payment-check"><Check size={14} aria-hidden="true" /></span>
                                                </label>
                                            );
                                        })()}
                                        {!esDetalleB2C && <label className="store-payment-option">
                                            <input type="radio" name="store-payment-method" checked={metodoPagoSeleccionadoId === null} onChange={() => onMetodoPagoSelect(0)} />
                                            <span className="checkout-payment-icon"><Landmark size={18} aria-hidden="true" /></span>
                                            <span className="checkout-payment-copy"><strong>Sin pago en este sitio</strong><small>Recomendado para revendedores ORVEX.</small></span>
                                        </label>}
                                        {metodosPagoDisponibles.map(method => (
                                            <label className="store-payment-option" key={method.id}>
                                                <input type="radio" name="store-payment-method" value={method.id} checked={metodoPagoSeleccionadoId === method.id} onChange={() => onMetodoPagoSelect(method.id)} />
                                                <span className="checkout-payment-icon"><Landmark size={18} aria-hidden="true" /></span>
                                                <span className="checkout-payment-copy"><strong>{method.label}</strong><small>{method.instructions.replace(/\*\*/g, '')}</small></span>
                                                <span className="checkout-payment-check"><Check size={14} aria-hidden="true" /></span>
                                            </label>
                                        ))}
                                    </div>
                                </details>
                            ) : null}
                        </div>
                    </section>

                    <section className="checkout-step">
                        <div className="checkout-step-head">
                            <span className="checkout-step-number">04</span>
                            <div><h2>Asesor / Comisionista de esta tienda</h2><p>Opcional. Puedes comprar directamente o atribuir tu compra a un asesor (comisión 5%).</p></div>
                        </div>
                        <div className="checkout-step-body">
                            {comisionistaAsignado ? (
                                <select value={refCodeSeleccionado ?? ''} onChange={event => onRefCodeSelect(event.target.value || null)}>
                                    <option value="">Compra directa (Sin asesor comisionista)</option>
                                    <option value={comisionistaAsignado.ref_code}>
                                        {comisionistaAsignado.name} — Asesor de {tiendaB2B.name} (5%)
                                    </option>
                                </select>
                            ) : (
                                <label>Código de referido (opcional)
                                    <input maxLength={24} value={refCodeSeleccionado ?? ''} onChange={event => onRefCodeSelect(event.target.value.trim() ? event.target.value.trim().toUpperCase() : null)} placeholder="Ej: ABC123" />
                                </label>
                            )}
                            {refCodeSeleccionado && <p className="admin-status-message" style={{marginTop:8}}>Compra atribuida al comisionista: <strong>{comisionistaAsignado?.name || refCodeSeleccionado}</strong> (5%).</p>}
                        </div>
                    </section>

                    {carritoDeOtraTienda ? (
                        <div className="admin-status-message" role="alert">
                            <span>Este carrito contiene productos de otra tienda. Vacíalo para continuar en {tiendaB2B.name}.</span>
                            <button type="button" className="cart-login-inline" onClick={onVaciarCarritoParaTienda}>Vaciar carrito y comprar aquí</button>
                        </div>
                    ) : (
                        <button className="cart-submit-order checkout-submit" type="submit" disabled={pedidoTiendaEnviando || carrito.length === 0} aria-busy={pedidoTiendaEnviando}>
                            {pedidoTiendaEnviando ? <LoaderCircle size={17} className="orvex-spin" aria-hidden="true" /> : null}
                            <span>{pedidoTiendaEnviando ? 'Registrando pedido…' : 'Confirmar pedido'}</span>
                            {!pedidoTiendaEnviando && <ArrowRight size={17} aria-hidden="true" />}
                        </button>
                    )}
                    <p className="legal-consent-copy">Al finalizar tu compra, autorizas el tratamiento de tus datos para gestionar el pedido. Consulta la <button type="button" onClick={() => onOpenLegal?.('autorizacion-de-tratamiento-de-datos')}>Autorización de tratamiento de datos</button>.</p>
                </form>

                <aside className="store-checkout-summary">
                    <div className="checkout-summary-top">
                        <span className="checkout-summary-kicker">RESUMEN DE COMPRA</span>
                        <span className="checkout-summary-badge">{carrito.length} {carrito.length === 1 ? 'producto' : 'productos'}</span>
                    </div>
                    <div className="checkout-summary-lines">
                        {lineas.map(({ item, precio, total }) => (
                            <div className="checkout-line" key={item.producto.id}>
                                <span className="checkout-line-img"><img src={item.producto.imagen} alt="" decoding="async" loading="lazy" /></span>
                                <span className="checkout-line-info">
                                    <strong>{item.producto.nombre}</strong>
                                    <small>{item.cantidad} × {formatearMontoMercado(precio, moneda)}</small>
                                </span>
                                <strong className="checkout-line-total">{formatearMontoMercado(total, moneda)}</strong>
                            </div>
                        ))}
                    </div>
                    <div className="store-checkout-total"><span>Total a coordinar</span><strong>{formatearMontoMercado(subtotalCarrito, moneda)}</strong></div>
                    <p className="checkout-summary-note">El total no incluye costos de envío; el dueño de la tienda coordinará la entrega.</p>
                    <div className="checkout-summary-trust">
                        <div><Lock size={15} aria-hidden="true" /><span>Datos protegidos</span></div>
                        <div><ShieldCheck size={15} aria-hidden="true" /><span>Pago verificado por el vendedor</span></div>
                        <div><Truck size={15} aria-hidden="true" /><span>Entrega acordada contigo</span></div>
                    </div>
                </aside>
            </div>
        </motion.section>
    );
}
