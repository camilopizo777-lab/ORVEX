import { AnimatePresence, motion } from 'motion/react';
import {
    AlertTriangle, ArrowRight, BadgeCheck, BookmarkPlus, Check, CheckCircle2, CreditCard, Info, Landmark,
    LockKeyhole, MapPin, Minus, PackageCheck, Plus, ShieldCheck, ShoppingBag,
    ShoppingCart, Sparkles, Trash2, Truck, UserRound, X,
} from 'lucide-react';
import { EmptyState } from '../common/EmptyState';
import { PaymentMethodLogos } from '../PaymentMethodLogos';
import { useEffect, useState } from 'react';
import {
    DEPARTAMENTOS_COLOMBIA,
    type Carrier99,
    type CountryCode,
    type DatosEntrega,
    type MunicipioDane,
    type ItemCarrito,
    type MetodoPagoConfigurado,
    type TiendaB2B,
    type Usuario,
} from '../../types';
import { drawerVariants, overlayVariants } from '../../motion';
import { calcularPrecioFinal, formatearPrecio } from '../../utils/format';

interface CartDrawerProps {
    open: boolean;
    reduceMotion: boolean;
    tiendaB2B: TiendaB2B | null;
    carrito: ItemCarrito[];
    paisSeleccionado: CountryCode;
    ciudadEntrega: string;
    onCiudadEntregaChange: (valor: string) => void;
    datosEntrega: DatosEntrega;
    onDatosEntregaChange: (datos: DatosEntrega) => void;
    onGuardarDireccion?: () => void;
    municipios: MunicipioDane[];
    carriers: Carrier99[];
    cotizandoEnvio: boolean;
    errorEnvio: string;
    carrierSeleccionado: string | null;
    onCarrierSelect: (carrierCode: string, quoteId: string) => void;
    shippingCostCents: number;
    usuarioAutenticado: Usuario | null;
    comisionistasOrvex: { id: number; name: string; ref_code: string }[];
    refCodeSeleccionado: string | null;
    onRefCodeSelect: (refCode: string | null) => void;
    codigoComisionista: string;
    onCodigoComisionistaChange: (value: string) => void;
    wompiColombiaActivo: boolean;
    carritoDeOtraTienda: boolean;
    onVaciarCarritoParaTienda: () => void;
    metodosPagoDisponibles: MetodoPagoConfigurado[];
    metodoPagoSeleccionadoId: number | null;
    mensajePedido: string;
    requiereLoginPedido: boolean;
    pedidoEnviando: boolean;
    cotizacionEnviando: boolean;
    onClose: () => void;
    onRemoveItem: (id: number) => void;
    onQuantityChange: (id: number, delta: number) => void;
    onMetodoPagoSelect: (id: number | null) => void;
    onGoToStoreCheckout: () => void;
    onSendB2BOrder: (aCredito: boolean) => void;
    onRequestQuote: () => void;
    onSaveList: () => void;
    onRequireLogin: () => void;
}

export function CartDrawer({
    open, reduceMotion, tiendaB2B, carrito, paisSeleccionado, ciudadEntrega,
    onCiudadEntregaChange, datosEntrega, onDatosEntregaChange, onGuardarDireccion,
    municipios, carriers, cotizandoEnvio, errorEnvio,
    carrierSeleccionado, onCarrierSelect, shippingCostCents,
    usuarioAutenticado, metodosPagoDisponibles, metodoPagoSeleccionadoId,
    comisionistasOrvex, refCodeSeleccionado, onRefCodeSelect,
    codigoComisionista, onCodigoComisionistaChange,
    carritoDeOtraTienda, onVaciarCarritoParaTienda,
    mensajePedido, requiereLoginPedido, pedidoEnviando, cotizacionEnviando, onClose, onRemoveItem,
    onQuantityChange, onMetodoPagoSelect, onGoToStoreCheckout, onSendB2BOrder,
    onRequestQuote, onSaveList, onRequireLogin,
}: CartDrawerProps) {
    const [errores, setErrores] = useState<Record<string, boolean>>({});

    // Sincronizar la ciudad legada con el nuevo campo de entrega.
    useEffect(() => {
        if (ciudadEntrega && !datosEntrega.city) {
            onDatosEntregaChange({ ...datosEntrega, city: ciudadEntrega });
        }
    }, [ciudadEntrega]); // eslint-disable-line react-hooks/exhaustive-deps

    const preciosConfirmados = carrito.every(item => calcularPrecioFinal(item.producto, paisSeleccionado) !== null);
    const subtotal = carrito.reduce((total, item) => {
        const precio = calcularPrecioFinal(item.producto, paisSeleccionado);
        return total + (precio === null ? 0 : precio * item.cantidad);
    }, 0);
    const unidades = carrito.reduce((total, item) => total + item.cantidad, 0);

    const esB2B = usuarioAutenticado?.rol === 'Cliente';
    const esInvitado = !usuarioAutenticado;
    const esColombia = paisSeleccionado === 'Colombia' || (paisSeleccionado as string) === 'CO';
    // Colombia: Wompi Bancolombia está siempre disponible por defecto (llaves sandbox ORVEX como fallback), incluso sin método manual en BD.
    const wompiActivo = esColombia;
    const wompiId = metodosPagoDisponibles.find(m => m.method === 'wompi')?.id ?? -1;
    const wompiSeleccionado = esColombia && (metodoPagoSeleccionadoId === wompiId || metodoPagoSeleccionadoId === null);
    const seleccionarWompi = () => onMetodoPagoSelect(wompiId);
    const esConfirmacionDireccion = mensajePedido.startsWith('Dirección guardada');
    const titulo = tiendaB2B
        ? `Tu Carrito · ${tiendaB2B.name}`
        : esB2B ? 'Carrito Mayorista ORVEX' : 'Tu Carrito ORVEX';

    const campo = (clave: keyof DatosEntrega, valor: string) => {
        onDatosEntregaChange({ ...datosEntrega, [clave]: valor });
        if (valor.trim()) setErrores(actual => ({ ...actual, [clave]: false }));
        if (clave === 'city') onCiudadEntregaChange(valor);
    };

    const validarEntrega = (): boolean => {
        const faltantes: Record<string, boolean> = {
            recipient: !datosEntrega.recipient.trim(),
            phone: !datosEntrega.phone.trim(),
            city: !datosEntrega.city.trim(),
            address: !datosEntrega.address.trim(),
        };
        setErrores(faltantes);
        return !Object.values(faltantes).some(Boolean);
    };

    const confirmar = () => {
        if (!validarEntrega()) return;
        onSendB2BOrder(false);
    };

    if (!open) return null;

    const inputClass = (clave: keyof DatosEntrega) => `cart-delivery-input${errores[clave] ? ' es-invalido' : ''}`;

    return (
        <motion.div
            className="cart-drawer-backdrop no-print"
            style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.68)', display: 'flex', justifyContent: 'flex-end', zIndex: 9999, backdropFilter: 'blur(3px)' }}
            onClick={onClose}
            variants={reduceMotion ? undefined : overlayVariants}
            initial={reduceMotion ? false : 'hidden'}
            animate={reduceMotion ? undefined : 'visible'}
            exit={reduceMotion ? undefined : 'exit'}
        >
            <motion.aside
                className="cart-drawer-panel is-light"
                role="dialog"
                aria-modal="true"
                aria-labelledby="cart-drawer-title"
                onClick={event => event.stopPropagation()}
                variants={reduceMotion ? undefined : drawerVariants}
                initial={reduceMotion ? false : 'hidden'}
                animate={reduceMotion ? undefined : 'visible'}
                exit={reduceMotion ? undefined : 'exit'}
            >
                <header className="cart-drawer-heading">
                    <div className="cart-drawer-title-wrap">
                        <span className="cart-drawer-icon"><ShoppingCart size={19} /></span>
                        <div>
                            <h3 id="cart-drawer-title">{titulo}</h3>
                            <small>{unidades} {unidades === 1 ? 'unidad' : 'unidades'} · {carrito.length} {carrito.length === 1 ? 'referencia' : 'referencias'}</small>
                        </div>
                    </div>
                    <button type="button" className="cart-drawer-close" onClick={onClose} aria-label="Cerrar carrito"><X size={19} /></button>
                </header>

                <div className="cart-drawer-items">
                    <AnimatePresence initial={false} mode="popLayout">
                        {carrito.map(item => {
                            const precioUnitario = calcularPrecioFinal(item.producto, paisSeleccionado);
                            const imagen = item.producto.imagen ?? '';
                            return (
                                <motion.article
                                    key={item.producto.id}
                                    className="cart-item"
                                    layout={!reduceMotion}
                                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={reduceMotion ? undefined : { opacity: 0, x: 12 }}
                                    transition={{ duration: reduceMotion ? 0 : 0.2 }}
                                >
                                    <div className="cart-item-thumb">
                                        {imagen ? <img src={imagen} alt="" loading="lazy" decoding="async" /> : <ShoppingBag size={22} />}
                                    </div>
                                    <div className="cart-item-info">
                                        <h4>{item.producto.nombre}</h4>
                                        <p className="cart-item-price">
                                            {formatearPrecio(precioUnitario === null ? null : precioUnitario * item.cantidad, paisSeleccionado)}
                                            {item.cantidad > 1 && precioUnitario !== null ? (
                                                <small> {formatearPrecio(precioUnitario, paisSeleccionado)} c/u</small>
                                            ) : null}
                                        </p>
                                        <div className="cart-item-qty">
                                            <button type="button" onClick={() => onQuantityChange(item.producto.id, -1)} aria-label={`Quitar una unidad de ${item.producto.nombre}`}><Minus size={13} /></button>
                                            <span>{item.cantidad}</span>
                                            <button type="button" onClick={() => onQuantityChange(item.producto.id, 1)} aria-label={`Agregar una unidad de ${item.producto.nombre}`}><Plus size={13} /></button>
                                        </div>
                                    </div>
                                    <button type="button" className="cart-item-remove" onClick={() => onRemoveItem(item.producto.id)} aria-label={`Eliminar ${item.producto.nombre}`}>
                                        <Trash2 size={15} />
                                    </button>
                                </motion.article>
                            );
                        })}
                    </AnimatePresence>
                    {carrito.length === 0 && (
                        <EmptyState titulo="Tu carrito está vacío" mensaje={mensajePedido || 'Agrega productos del catálogo para comenzar tu pedido.'} icono={ShoppingBag} />
                    )}
                </div>

                {carrito.length > 0 && (
                    <footer className="cart-drawer-footer">
                        <div className="cart-summary-card">
                            {/* DATOS DE ENTREGA (reemplaza al cupón) */}
                            {!tiendaB2B && (
                                <section className="cart-delivery" aria-labelledby="cart-delivery-title">
                                    <div className="cart-delivery-head">
                                        <span className="cart-delivery-icon"><MapPin size={17} /></span>
                                        <div>
                                            <h4 id="cart-delivery-title">¿Dónde entregamos tu pedido?</h4>
                                            <small>La transportadora necesita estos datos para llevar tu compra.</small>
                                        </div>
                                    </div>
                                    <div className="cart-delivery-grid">
                                        <label className="cart-delivery-field cart-delivery-wide">
                                            <span><UserRound size={13} /> Nombre de quien recibe *</span>
                                            <input className={inputClass('recipient')} value={datosEntrega.recipient} onChange={e => campo('recipient', e.target.value)} placeholder="Nombre completo" maxLength={120} autoComplete="name" />
                                            {errores.recipient && <em>Indica el nombre de quien recibe.</em>}
                                        </label>
                                        <label className="cart-delivery-field">
                                            <span><ShieldCheck size={13} /> Teléfono / WhatsApp *</span>
                                            <input className={inputClass('phone')} type="tel" value={datosEntrega.phone} onChange={e => campo('phone', e.target.value)} placeholder="3001234567" maxLength={40} autoComplete="tel" />
                                            {errores.phone && <em>Indica un teléfono de contacto.</em>}
                                        </label>
                                        <label className="cart-delivery-field">
                                            <span>Departamento *</span>
                                            <select className={inputClass('department')} value={datosEntrega.department} onChange={e => campo('department', e.target.value)}>
                                                <option value="">Selecciona…</option>
                                                {DEPARTAMENTOS_COLOMBIA.map(d => <option key={d} value={d}>{d}</option>)}
                                            </select>
                                        </label>
                                        <label className="cart-delivery-field">
                                            <span>Ciudad / Municipio (DANE) *</span>
                                            <select
                                                className={inputClass('city')}
                                                value={datosEntrega.dane_code ?? ''}
                                                onChange={e => {
                                                    const m = municipios.find(x => x.code === e.target.value);
                                                    onDatosEntregaChange({
                                                        ...datosEntrega,
                                                        dane_code: e.target.value,
                                                        city: m?.name ?? '',
                                                        department: m?.department ?? datosEntrega.department,
                                                    });
                                                    if (m) onCiudadEntregaChange(m.name);
                                                    setErrores(actual => ({ ...actual, city: false }));
                                                }}
                                            >
                                                <option value="">Selecciona el municipio…</option>
                                                {municipios.map(m => <option key={m.code} value={m.code}>{m.name} · {m.department}</option>)}
                                            </select>
                                            {errores.city && <em>Indica la ciudad de entrega.</em>}
                                        </label>
                                        <label className="cart-delivery-field cart-delivery-wide">
                                            <span>Dirección exacta de entrega *</span>
                                            <input className={inputClass('address')} value={datosEntrega.address} onChange={e => campo('address', e.target.value)} placeholder="Ej. Calle 10 # 4-25, Apto 301" maxLength={500} autoComplete="street-address" />
                                            {errores.address && <em>Indica la dirección exacta.</em>}
                                        </label>
                                        <label className="cart-delivery-field cart-delivery-wide">
                                            <span>Barrio / Indicaciones adicionales (opcional)</span>
                                            <input className={inputClass('notes')} value={datosEntrega.notes} onChange={e => campo('notes', e.target.value)} placeholder="Ej. Portería del conjunto, casa esquinera" maxLength={500} />
                                        </label>
                                    </div>
                                    {esColombia && datosEntrega.dane_code && (
                                        <div className="n99-carriers" aria-live="polite">
                                            <strong><Truck size={14} /> Transportadoras 99 Envíos</strong>
                                            {cotizandoEnvio && <small>Consultando tarifas reales…</small>}
                                            {errorEnvio && <small className="n99-notice"><Info size={13} /> {errorEnvio}</small>}
                                            {carriers.map(c => (
                                                <button
                                                    type="button"
                                                    key={c.carrier_code}
                                                    className={`n99-carrier${carrierSeleccionado === c.carrier_code ? ' seleccionada' : ''}`}
                                                    onClick={() => onCarrierSelect(c.carrier_code, c.quote_id ?? '')}
                                                >
                                                    <span><strong>{c.carrier}</strong><small>{c.service_type} · {c.estimated_days} días</small></span>
                                                    <b>{new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(c.total_value / 100)}</b>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {usuarioAutenticado && onGuardarDireccion && (
                                        <button type="button" className="cart-save-address" onClick={onGuardarDireccion}>
                                            <CheckCircle2 size={14} /> Guardar dirección para futuras compras
                                        </button>
                                    )}
                                </section>
                            )}

                            {mensajePedido && (
                                <div className={`cart-order-alert${esConfirmacionDireccion ? ' cart-order-success' : ''}`} role={esConfirmacionDireccion ? 'status' : 'alert'} aria-live={esConfirmacionDireccion ? 'polite' : 'assertive'}>
                                    {esConfirmacionDireccion
                                        ? <CheckCircle2 size={16} aria-hidden="true" />
                                        : <AlertTriangle size={16} aria-hidden="true" />}
                                    <span>{mensajePedido}</span>
                                    {requiereLoginPedido && (
                                        <button type="button" className="cart-login-inline" onClick={onRequireLogin}>Iniciar sesión</button>
                                    )}
                                </div>
                            )}

                            {!tiendaB2B && (esInvitado || usuarioAutenticado?.rol === 'Cliente Ordinario' || esB2B) && comisionistasOrvex.length > 0 && (
                                <label className="cart-delivery-field cart-advisor-select">
                                    <span><UserRound size={13} /> ¿Realizas esta compra con apoyo de un Comisionista ORVEX? (Opcional)</span>
                                    <select value={refCodeSeleccionado ?? ''} onChange={event => { onRefCodeSelect(event.target.value || null); onCodigoComisionistaChange(event.target.value); }}>
                                        <option value="">Compra directa (Sin asesor comisionista)</option>
                                        {comisionistasOrvex.map(commissioner => (
                                            <option key={commissioner.id} value={commissioner.ref_code}>
                                                {commissioner.name} - Asesor de ORVEX Principal
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            )}
                            {!tiendaB2B && (esInvitado || esB2B || usuarioAutenticado?.rol === 'Cliente Ordinario') && comisionistasOrvex.length === 0 && (
                                <label className="cart-delivery-field cart-advisor-select">
                                    <span><UserRound size={13} /> ¿Realizas esta compra con apoyo de un Comisionista ORVEX? (Opcional)</span>
                                    <input aria-label="Código de referido del comisionista" placeholder="Ingresa el código de referido" value={codigoComisionista} onChange={event => { onCodigoComisionistaChange(event.target.value.toUpperCase()); onRefCodeSelect(event.target.value.trim() ? event.target.value.toUpperCase() : null); }} />
                                </label>
                            )}

                            {/* RESUMEN FINANCIERO */}
                            <div className="cart-financial-summary">
                                <div><span>Productos ({unidades})</span><strong>{formatearPrecio(preciosConfirmados ? subtotal : null, paisSeleccionado)}</strong></div>
                                <div><span>Envío nacional</span><strong className="cart-shipping-free">{shippingCostCents > 0 ? formatearPrecio(shippingCostCents, paisSeleccionado) : 'Por confirmar · Gratis'}</strong></div>
                                <div className="cart-total-row"><span>Total a pagar</span><strong>{formatearPrecio(preciosConfirmados ? subtotal + shippingCostCents : null, paisSeleccionado)} {paisSeleccionado === 'Colombia' ? 'COP' : ''}</strong></div>
                            </div>

                            {carritoDeOtraTienda ? (
                                <div className="cart-order-alert" role="alert">
                                    <AlertTriangle size={16} aria-hidden="true" />
                                    <span>Tu carrito pertenece a otra tienda. Finaliza ese pedido o vacíalo para continuar aquí.</span>
                                    <button type="button" className="cart-submit-order" onClick={onVaciarCarritoParaTienda}>Vaciar carrito y comprar aquí</button>
                                </div>
                            ) : tiendaB2B ? (
                                <>
                                    <button type="button" className="cart-submit-order" onClick={onGoToStoreCheckout}>
                                        Continuar al checkout <ArrowRight size={16} />
                                    </button>
                                    <p className="cart-order-disclaimer"><PackageCheck size={13} /> Compra como invitado. El pago se realiza directamente al dueño de la tienda.</p>
                                </>
                            ) : esInvitado ? (
                                <>
                                    <div className="cart-login-callout">
                                        <Sparkles size={17} />
                                        <div><strong>Tu carrito está guardado</strong><span>Inicia sesión para confirmar tu compra y seguir tu pedido hasta la puerta.</span></div>
                                    </div>
                                    <button type="button" className="cart-submit-order" onClick={onRequireLogin}>Iniciar sesión y continuar <ArrowRight size={16} /></button>
                                    <button type="button" className="cart-quote-order" onClick={onRequestQuote} disabled={cotizacionEnviando}>{cotizacionEnviando ? 'Enviando cotización…' : 'Solicitar cotización B2B'}</button>
                                </>
                            ) : esB2B ? (
                                <>
                                    <div className="cart-pay-cards" role="radiogroup" aria-label="Método de pago mayorista">
                                        <button type="button" className="cart-pay-card" onClick={seleccionarWompi} aria-pressed={wompiSeleccionado}>
                                            <span className="cart-pay-radio"><CreditCard size={16} /></span>
                                            <span><strong>Wompi Bancolombia · Pago en Línea</strong><small>Nequi, PSE, Bancolombia y tarjetas · Aprobación inmediata</small></span>
                                        </button>
                                        <button type="button" className="cart-pay-card" onClick={() => onSendB2BOrder(true)} aria-pressed={false}>
                                            <span className="cart-pay-radio"><Landmark size={16} /></span>
                                            <span><strong>Crédito / Cupo Mayorista B2B</strong><small>Sujeto a revisión · Se surte tu tienda</small></span>
                                        </button>
                                    </div>
                                    <button type="button" onClick={() => onSendB2BOrder(false)} disabled={pedidoEnviando || !(metodoPagoSeleccionadoId || wompiActivo)} className="cart-submit-order">
                                        {pedidoEnviando ? 'Enviando pedido…' : 'Continuar al pago seguro'} <ArrowRight size={16} />
                                    </button>
                                    <button type="button" className="cart-save-list" onClick={onSaveList}><BookmarkPlus size={15} /> Guardar lista de compra</button>
                                </>
                            ) : (
                                <>
                                    <div className="cart-pay-cards" role="radiogroup" aria-label="Método de pago">
                                        <button type="button" className={`cart-pay-card${wompiSeleccionado ? ' activa' : ''}`} onClick={seleccionarWompi} aria-pressed={wompiSeleccionado}>
                                            <span className="cart-pay-radio"><Check size={15} /></span>
                                            <span className="cart-pay-card-body">
                                                <strong>Pago en línea seguro · Wompi Bancolombia</strong>
                                                <small>Aprobación inmediata · Protegido con cifrado bancario</small>
                                                <PaymentMethodLogos size="sm" />
                                            </span>
                                        </button>
                                        {metodosPagoDisponibles.filter(m => m.method !== 'wompi').map(method => (
                                            <button type="button" key={method.id} className={`cart-pay-card${metodoPagoSeleccionadoId === method.id ? ' activa' : ''}`} onClick={() => onMetodoPagoSelect(method.id)} aria-pressed={metodoPagoSeleccionadoId === method.id}>
                                                <span className="cart-pay-radio"><Landmark size={16} /></span>
                                                <span><strong>{method.label}</strong><small>{method.instructions || 'Método de pago configurado por ORVEX'}</small></span>
                                            </button>
                                        ))}
                                    </div>
                                    {!esColombia && metodosPagoDisponibles.length === 0 && (
                                        <p className="store-checkout-warning" role="status">ORVEX aún no configuró un método de pago para {paisSeleccionado}.</p>
                                                                        )}
                                    <button type="button" onClick={confirmar} disabled={pedidoEnviando || !(metodoPagoSeleccionadoId || wompiActivo)} className="cart-submit-order">
                                        {pedidoEnviando ? 'Procesando…' : 'Continuar al pago seguro'} <ArrowRight size={16} />
                                    </button>
                                    <div className="cart-trust-badge" role="note">
                                        <span className="cart-trust-line"><LockKeyhole size={13} /> Pago cifrado SSL · Compra protegida con garantía ORVEX y factura verificable</span>
                                        <span className="cart-trust-methods"><BadgeCheck size={12} /> Compra verificada · {esColombia ? 'Wompi · PSE' : paisSeleccionado === 'Venezuela' ? 'Zelle' : 'PayPal'}</span>
                                    </div>
                                </>
                            )}
                        </div>
                    </footer>
                )}
            </motion.aside>
        </motion.div>
    );
}
