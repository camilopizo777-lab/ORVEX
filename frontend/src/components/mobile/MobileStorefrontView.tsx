import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Boxes, Check, ChevronRight, LockKeyhole, Minus, Plus, ShoppingCart, Store as StoreIcon, Trash2 } from 'lucide-react';
import { api, apiFetch } from '../../services/api';
import type { CountryCode, DatosEntrega, DireccionCliente, MunicipioDane, Producto, Usuario } from '../../types';
import { calcularPrecioFinal, formatearPrecio, mapearProductoCatalogo } from '../../utils/format';
import { WompiCheckout, type WompiCheckoutData, type WompiResultado } from '../WompiCheckout';
import { PaymentMethodLogos } from '../PaymentMethodLogos';

interface DatosTienda {
    store: { id: number; name: string; slug: string; country: string; currency: string };
    products: Parameters<typeof mapearProductoCatalogo>[0][];
    payment_methods: { id: number; label: string; method: string; instructions: string }[];
}

interface Props {
    slug: string;
    pais: CountryCode;
    onVolver: () => void;
    puedeVolver?: boolean;
    usuario?: Usuario | null;
    onRequireLogin?: () => void;
    datosEntrega?: DatosEntrega;
    onDatosEntregaChange?: (d: DatosEntrega) => void;
    municipios?: MunicipioDane[];
    onAbrirRecibo?: (orderId: number) => void;
}

const ENTREGA_VACIA: DatosEntrega = { recipient: '', phone: '', department: '', city: '', address: '', notes: '', dane_code: '' };

export function MobileStorefrontView({ slug, pais, onVolver, puedeVolver = true, usuario, onRequireLogin, datosEntrega, onDatosEntregaChange, municipios = [], onAbrirRecibo }: Props) {
    const [datos, setDatos] = useState<DatosTienda | null>(null);
    const [carrito, setCarrito] = useState<{ producto: Producto; cantidad: number }[]>([]);
    const [seleccionados, setSeleccionados] = useState<number[]>([]);
    const [metodo, setMetodo] = useState<number | null>(null);
    const [estado, setEstado] = useState('');
    const [enviando, setEnviando] = useState(false);
    const [direcciones, setDirecciones] = useState<DireccionCliente[]>([]);
    const [entregaLocal, setEntregaLocal] = useState<DatosEntrega>(ENTREGA_VACIA);
    const [wompi, setWompi] = useState<{ orderId: number; checkout: WompiCheckoutData } | null>(null);

    const entrega = datosEntrega ?? entregaLocal;
    const setEntrega = onDatosEntregaChange ?? setEntregaLocal;

    useEffect(() => {
        const control = new AbortController();
        apiFetch(`/api/stores/${encodeURIComponent(slug)}`, { signal: control.signal })
            .then(r => r.ok ? r.json() : Promise.reject(new Error('Tienda no disponible')))
            .then((d: DatosTienda) => {
                setDatos(d);
                setMetodo(d.payment_methods[0]?.id ?? null);
            })
            .catch(() => setEstado('No fue posible cargar esta tienda.'));
        return () => control.abort();
    }, [slug]);

    useEffect(() => {
        setSeleccionados(prev => {
            const ids = carrito.map(i => i.producto.id);
            const keep = prev.filter(id => ids.includes(id));
            const add = ids.filter(id => !prev.includes(id));
            const next = [...keep, ...add];
            return next.length === prev.length && next.every((v, i) => v === prev[i]) ? prev : next;
        });
    }, [carrito]);

    useEffect(() => {
        if (!usuario) { setDirecciones([]); return; }
        api.addresses.list().then(d => setDirecciones(d.addresses ?? [])).catch(() => setDirecciones([]));
    }, [usuario]);

    const productos = useMemo(() => (datos?.products ?? []).map(mapearProductoCatalogo).filter(p => !p.esDemo && p.stock > 0), [datos]);
    const total = carrito.reduce((sum, item) => seleccionados.includes(item.producto.id) ? sum + (calcularPrecioFinal(item.producto, pais) ?? 0) * item.cantidad : sum, 0);

    const agregar = (producto: Producto) => {
        setCarrito(actual => {
            const indice = actual.findIndex(item => item.producto.id === producto.id);
            if (indice >= 0) {
                if (actual[indice].cantidad >= producto.stock) return actual;
                const copia = [...actual];
                copia[indice] = { ...copia[indice], cantidad: copia[indice].cantidad + 1 };
                return copia;
            }
            return [...actual, { producto, cantidad: 1 }];
        });
    };

    const cambiarCantidad = (id: number, delta: number) => {
        setCarrito(actual => actual.map(item => item.producto.id === id ? { ...item, cantidad: Math.max(0, Math.min(item.producto.stock, item.cantidad + delta)) } : item).filter(item => item.cantidad > 0));
    };

    const comprar = async (evento: FormEvent) => {
        evento.preventDefault();
        if (!datos) return;
        const items = carrito.filter(i => seleccionados.includes(i.producto.id));
        if (items.length === 0) { setEstado('Selecciona al menos un producto para comprar.'); return; }
        if (!entrega.recipient.trim() || !entrega.phone.trim() || !entrega.department.trim() || !entrega.city.trim() || !entrega.address.trim()) {
            setEstado('Completa todos los datos de entrega obligatorios.');
            return;
        }
        if (entrega.phone.replace(/\D/g, '').length < 7) { setEstado('Ingresa un teléfono/WhatsApp válido.'); return; }
        if (!usuario) {
            try { localStorage.setItem('orvex_cart_checkout_pending', '1'); } catch { /* noop */ }
            setEstado('Inicia sesión para completar tu compra. Tus datos se conservan.');
            onRequireLogin?.();
            return;
        }
        setEnviando(true);
        setEstado('');
        try {
            const respuesta = await apiFetch(`/api/stores/${encodeURIComponent(slug)}/orders`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    customer: {
                        name: entrega.recipient.trim(),
                        email: usuario.email || '',
                        phone: entrega.phone.trim(),
                    },
                    country: datos.store.country || pais,
                    channel: 'mobile_app',
                    shipping_address: {
                        line1: entrega.address.trim(),
                        line2: entrega.notes.trim() || undefined,
                        city: entrega.city.trim(),
                        region: entrega.department.trim(),
                        dane_code: entrega.dane_code || undefined,
                    },
                    payment_method_id: metodo,
                    items: items.map(item => ({ product_id: item.producto.id, quantity: item.cantidad })),
                }),
            });
            const data = await respuesta.json().catch(() => ({}));
            if (!respuesta.ok) {
                setEstado(Object.values((data as { errors?: Record<string, string[]> }).errors ?? {}).flat().join(' ') || (data as { message?: string }).message || 'No se pudo completar la compra.');
                return;
            }
            const orderId = Number((data as { order?: { id?: number } }).order?.id ?? 0);
            const wompiCheckout = (data as { wompi_checkout?: WompiCheckoutData }).wompi_checkout;
            setCarrito(prev => prev.filter(item => !seleccionados.includes(item.producto.id)));
            if (wompiCheckout && orderId) {
                setWompi({ orderId, checkout: wompiCheckout });
                return;
            }
            setEstado(`Pedido ${(data as { order?: { number?: string } }).order?.number ?? ''} registrado por ${datos.store.name}.`);
        } catch {
            setEstado('No fue posible completar la compra. Intenta de nuevo.');
        } finally {
            setEnviando(false);
        }
    };

    if (!datos) {
        return <div className="m-app"><div className="m-tab-panel"><p className="m-empty">{estado || 'Cargando tienda aliada…'}</p>
            {puedeVolver && <button type="button" className="m-volver" onClick={onVolver}><ArrowLeft size={15} /> Volver al catálogo ORVEX</button>}
        </div></div>;
    }

    return (
        <div className="m-app">
            <div className="m-tab-panel">
                <header className="m-header">
                    <div className="m-header-top">
                        <span className="m-brand"><StoreIcon size={16} /> {datos.store.name}</span>
                    </div>
                    {puedeVolver && <button type="button" className="m-volver" onClick={onVolver}><ArrowLeft size={15} /> Volver al catálogo ORVEX</button>}
                </header>

                <h1 className="m-page-title">{datos.store.name}</h1>
                <p className="m-store-sub">Tienda Oficial Aliada · {datos.store.country} · {productos.length} referencias disponibles</p>

                {productos.length === 0 ? (
                    <div className="m-empty-store">
                        <Boxes size={30} />
                        <strong>Inventario en actualización</strong>
                        <span>Esta tienda aliada pronto tendrá productos disponibles.</span>
                    </div>
                ) : (
                    <div className="m-grid">
                        {productos.map(producto => {
                            const precio = calcularPrecioFinal(producto, pais);
                            if (precio === null) return null;
                            const enCarrito = carrito.find(i => i.producto.id === producto.id);
                            return (
                                <article className="m-card" key={producto.id}>
                                    <div className="m-card-img"><img src={producto.imagen} alt={producto.nombre} loading="lazy" decoding="async" /></div>
                                    {producto.stock <= 5 && <div className="m-card-badge">Últimas unidades · {producto.stock}</div>}
                                    <h3>{producto.nombre}</h3>
                                    <div className="m-card-price"><strong>{formatearPrecio(precio, pais)}</strong></div>
                                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                        <button type="button" className="m-add" aria-label={`Agregar ${producto.nombre}`} onClick={() => agregar(producto)}><Plus size={14} /> <ShoppingCart size={14} /></button>
                                        {enCarrito && <small style={{ color: '#c6a45c' }}>{enCarrito.cantidad} en carrito</small>}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}

                <section className="m-checkout">
                    <h2><ShoppingCart size={16} /> Tu compra al detal</h2>
                    <p className="m-guarantee"><Check size={14} /> Despachada directamente por {datos.store.name}</p>

                    {carrito.length === 0 ? <p className="m-empty">Agrega productos de la tienda para continuar.</p> : carrito.map(item => {
                        const precio = calcularPrecioFinal(item.producto, pais) ?? 0;
                        const sel = seleccionados.includes(item.producto.id);
                        return (
                            <div className="m-cart-item" key={item.producto.id}>
                                <input type="checkbox" checked={sel} onChange={() => setSeleccionados(a => a.includes(item.producto.id) ? a.filter(i => i !== item.producto.id) : [...a, item.producto.id])} />
                                <div className="m-cart-img"><img src={item.producto.imagen} alt={item.producto.nombre} loading="lazy" decoding="async" /></div>
                                <div className="m-cart-info">
                                    <strong>{item.producto.nombre}</strong>
                                    <b>{formatearPrecio(precio, pais)}</b>
                                    <div className="m-qty">
                                        <button type="button" aria-label="Restar" onClick={() => cambiarCantidad(item.producto.id, -1)}><Minus size={13} /></button>
                                        <span>{item.cantidad}</span>
                                        <button type="button" aria-label="Sumar" onClick={() => cambiarCantidad(item.producto.id, 1)}><Plus size={13} /></button>
                                        <button type="button" aria-label="Eliminar" onClick={() => setCarrito(a => a.filter(x => x.producto.id !== item.producto.id))}><Trash2 size={13} /></button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}

                    <h3 style={{ marginTop: 16 }}>Datos de envío y entrega</h3>
                    {usuario && direcciones.length > 0 && (
                        <label className="m-field">Dirección guardada
                            <select value="" onChange={e => {
                                const d = direcciones.find(x => String(x.id) === e.target.value);
                                if (!d) return;
                                setEntrega({ ...entrega, recipient: d.recipient, phone: d.phone, department: d.department, city: d.city, address: d.address, dane_code: d.dane_code ?? '' });
                            }}>
                                <option value="">Elegir dirección guardada...</option>
                                {direcciones.map(d => <option key={d.id} value={d.id}>{d.label} · {d.city}</option>)}
                            </select>
                        </label>
                    )}
                    <label className="m-field">Nombre completo de quien recibe<input required value={entrega.recipient} onChange={e => setEntrega({ ...entrega, recipient: e.target.value })} /></label>
                    <label className="m-field">Teléfono / WhatsApp<input required inputMode="numeric" value={entrega.phone} onChange={e => setEntrega({ ...entrega, phone: e.target.value.replace(/[^\d+\s-]/g, '') })} /></label>
                    <label className="m-field">Departamento
                        <select value={entrega.department} onChange={e => setEntrega({ ...entrega, department: e.target.value, city: '', dane_code: '' })}>
                            <option value="">Selecciona departamento</option>
                            {Array.from(new Set(municipios.map(m => m.department))).map(dep => <option key={dep} value={dep}>{dep}</option>)}
                        </select>
                    </label>
                    <label className="m-field">Ciudad / Municipio
                        <select value={entrega.dane_code || ''} onChange={e => {
                            const muni = municipios.find(m => m.code === e.target.value);
                            setEntrega({ ...entrega, city: muni?.name ?? '', dane_code: e.target.value, department: muni?.department ?? entrega.department });
                        }}>
                            <option value="">Selecciona ciudad/municipio</option>
                            {municipios.filter(m => !entrega.department || m.department === entrega.department).map(m => <option key={m.code} value={m.code}>{m.name}</option>)}
                        </select>
                    </label>
                    <label className="m-field">Dirección exacta<input required value={entrega.address} onChange={e => setEntrega({ ...entrega, address: e.target.value })} placeholder="Calle/Carrera, número, apto/casa" /></label>
                    <label className="m-field">Barrio y referencias (opcional)<input value={entrega.notes} onChange={e => setEntrega({ ...entrega, notes: e.target.value })} /></label>

                    <label className="m-field">Método de pago · {datos.store.country}
                        <select value={metodo ?? ''} onChange={e => setMetodo(e.target.value ? Number(e.target.value) : null)}>
                            {datos.payment_methods.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                        </select>
                    </label>
                    {datos.payment_methods.some(m => m.method === 'wompi') && <div style={{ marginTop: 8 }}><PaymentMethodLogos size="sm" /></div>}
                    <div className="m-guarantee"><LockKeyhole size={14} /> Pago seguro · Compra protegida ORVEX</div>

                    <form onSubmit={e => void comprar(e)}>
                        <button type="submit" className="m-pagar" disabled={enviando || carrito.filter(i => seleccionados.includes(i.producto.id)).length === 0}>
                            {enviando ? 'Procesando…' : `Comprar (${carrito.filter(i => seleccionados.includes(i.producto.id)).reduce((s, i) => s + i.cantidad, 0)}) · ${formatearPrecio(total, pais)}`}
                        </button>
                    </form>
                    {!usuario && <button type="button" className="m-volver" onClick={onRequireLogin}>Inicia sesión para pagar <ChevronRight size={14} /></button>}
                    {estado && <p className="m-store-status" role="status">{estado}</p>}
                </section>
            </div>

            {wompi && (
                <WompiCheckout
                    checkout={wompi.checkout}
                    orderId={wompi.orderId}
                    onCancel={() => setWompi(null)}
                    onSuccess={(resultado: WompiResultado) => {
                        setWompi(null);
                        if (onAbrirRecibo && wompi.orderId) onAbrirRecibo(wompi.orderId);
                        else setEstado(`Pago aprobado · Transacción ${resultado.transactionId}`);
                    }}
                />
            )}
        </div>
    );
}