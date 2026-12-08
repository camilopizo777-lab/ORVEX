import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
    Home, LayoutGrid, UserRound, ShoppingCart, Search, ChevronRight, X,
    Sparkles, Bot, MessageCircle, Package, Palette, Check, Plus, Minus, Trash2, LockKeyhole,
} from 'lucide-react';
import type { Producto, ItemCarrito, CategoriaProducto, MetodoPagoConfigurado, CountryCode, Usuario, DatosEntrega, MunicipioDane, DireccionCliente } from '../../types';
import { api, mensajeDeError } from '../../services/api';
import { calcularPrecioFinal, formatearPrecio } from '../../utils/format';
import { AlliedStoresSection } from '../store/AlliedStoresSection';
import { SocialLinks } from '../common/SocialLinks';
import type { LegalSlug } from '../legal/LegalCenterView';

export type PaisApp = 'Colombia' | 'Venezuela' | 'Ecuador' | 'Panamá';
export type RolApp = 'Administrador' | 'Proveedor' | 'Vendedor' | 'Comisionista' | 'Cliente' | 'Cliente Ordinario' | null;

interface Props {
    productos: Producto[];
    categorias: CategoriaProducto[];
    pais: PaisApp;
    onPaisChange: (pais: PaisApp) => void;
    carrito: ItemCarrito[];
    onAgregar: (producto: Producto, cantidad?: number) => void;
    onCambiarCantidad: (id: number, delta: number) => void;
    onEliminar: (id: number) => void;
    onPagar: (metodoId: number | null, ciudad: string, selectedIds?: number[]) => Promise<void>;
    metodosPago: MetodoPagoConfigurado[];
    usuario: Usuario | null;
    datosEntrega: DatosEntrega;
    onDatosEntregaChange: (d: DatosEntrega) => void;
    municipios: MunicipioDane[];
    onSesionIniciada: (usuario: Usuario) => void;
    onLogout: () => void;
    onAbrirChat: () => void;
    onVerPedidos: () => void;
    onEstudio3D: () => void;
    onOpenLegal: (slug: LegalSlug) => void;
}

type Tab = 'inicio' | 'categorias' | 'tu' | 'carrito';
const PAISES: { label: string; pais: PaisApp }[] = [
    { label: 'CO · COP', pais: 'Colombia' },
    { label: 'EC · USD', pais: 'Ecuador' },
    { label: 'PA · USD', pais: 'Panamá' },
    { label: 'VE · VES', pais: 'Venezuela' },
];

/** Detecta el modo app: standalone, navigator.standalone o ?app=b2c (persistido). */
export function esModoAppB2C(): boolean {
    try {
        const param = new URLSearchParams(window.location.search).get('app');
        if (param === 'b2c') {
            sessionStorage.setItem('orvex_app_b2c', '1');
            return true;
        }
        if (sessionStorage.getItem('orvex_app_b2c') === '1') return true;
        if (window.matchMedia('(display-mode: standalone)').matches) return true;
        const standalone = (window.navigator as Navigator & { standalone?: boolean }).standalone;
        return standalone === true;
    } catch {
        return false;
    }
}

/** Roles permitidos en la app móvil B2C (solo cliente ordinario o visitante). */
export function rolPermitidoEnApp(rol: RolApp): boolean {
    return rol === null || rol === 'Cliente Ordinario';
}

/** Miniatura real del catálogo principal para una categoría. */
function miniaturaCategoria(nombre: string, productos: Producto[]): string | null {
    const coincidentes = productos.filter(p => p.categoria === nombre && p.imagen);
    return coincidentes[0]?.imagen ?? null;
}

export function MobileB2CAppShell(props: Props): ReactNode {
    const [tab, setTab] = useState<Tab>('inicio');
    const [busqueda, setBusqueda] = useState('');
    const [categoria, setCategoria] = useState<string>('Todos');
    const [seleccionados, setSeleccionados] = useState<number[]>([]);

    useEffect(() => {
        // Auto-selecciona todos los ítems del carrito (incluye nuevos) para que el total sea real.
        setSeleccionados(prev => {
            const ids = props.carrito.map(item => item.producto.id);
            const prevSet = new Set(prev);
            const stillThere = prev.filter(id => ids.includes(id));
            const nuevos = ids.filter(id => !prevSet.has(id));
            const next = [...stillThere, ...nuevos];
            return next.length === prev.length && next.every((v, i) => v === prev[i]) ? prev : next;
        });
    }, [props.carrito]);

    useEffect(() => {
        if (!props.usuario) { setDirecciones([]); return; }
        api.addresses.list()
            .then(data => setDirecciones(data.addresses ?? []))
            .catch(() => setDirecciones([]));
    }, [props.usuario]);
    const [metodoId, setMetodoId] = useState<number | null>(null);
    const [direcciones, setDirecciones] = useState<DireccionCliente[]>([]);
    const [checkoutError, setCheckoutError] = useState('');
    const [procesando, setProcesando] = useState(false);
    const [bloqueo, setBloqueo] = useState(false);
    const [confirmado, setConfirmado] = useState<number | null>(null);
    const [loginAbierto, setLoginAbierto] = useState(false);
    const [credenciales, setCredenciales] = useState({ email: '', password: '' });
    const [loginError, setLoginError] = useState('');
    const [loginCargando, setLoginCargando] = useState(false);
    const [loginRegistro, setLoginRegistro] = useState(false);
    const [registroNombre, setRegistroNombre] = useState('');

    const rolNoPermitido = !rolPermitidoEnApp(props.usuario?.rol ?? null);

    useEffect(() => {
        if (rolNoPermitido) setBloqueo(true);
    }, [rolNoPermitido]);

    useEffect(() => {
        if (confirmado === null) return;
        const t = window.setTimeout(() => setConfirmado(null), 1600);
        return () => window.clearTimeout(t);
    }, [confirmado]);

    const filtrar = (cat: string) => {
        const base = props.productos.filter(producto => {
            if (producto.esDemo) return false;
            const coincideBusqueda = !busqueda.trim()
                || `${producto.nombre} ${producto.referencia} ${producto.marca}`.toLowerCase().includes(busqueda.trim().toLowerCase());
            const coincideCategoria = cat === 'Todos'
                || (cat === 'Ofertas' ? producto.enPromocion : producto.categoria === cat);
            return coincideBusqueda && coincideCategoria && calcularPrecioFinal(producto, props.pais) !== null;
        });
        if (cat === 'Ofertas' && base.length === 0) {
            return props.productos.filter(producto => !producto.esDemo && calcularPrecioFinal(producto, props.pais) !== null)
                .filter(producto => !busqueda.trim() || `${producto.nombre} ${producto.referencia} ${producto.marca}`.toLowerCase().includes(busqueda.trim().toLowerCase()))
                .slice(0, 12);
        }
        return base;
    };

    const visibles = useMemo(() => filtrar(categoria), [props.productos, busqueda, categoria, props.pais]);
    const porCategoria = useMemo(() => filtrar(categoria), [props.productos, busqueda, categoria, props.pais]);
    const chips = ['Todos', 'Ofertas', ...props.categorias.map(c => c.name)];
    const total = props.carrito.reduce((sum, item) =>
        seleccionados.includes(item.producto.id) ? sum + (calcularPrecioFinal(item.producto, props.pais) ?? 0) * item.cantidad : sum, 0);
    const metodos = props.metodosPago.filter(m => m.country === props.pais && m.enabled);

    const agregar = (producto: Producto) => {
        props.onAgregar(producto);
        setConfirmado(producto.id);
    };

    const tarjeta = (producto: Producto, compacta = false, prioridad = false) => {
        const precio = calcularPrecioFinal(producto, props.pais);
        if (precio === null) return null;
        return (
            <article className={`m-card${compacta ? ' m-card-compact' : ''}`} key={producto.id}>
                <div className="m-card-img">
                    <img src={producto.imagen} alt={producto.nombre} loading={prioridad ? 'eager' : 'lazy'} decoding="async" />
                </div>
                {producto.stock <= 5 && <div className="m-card-badge">Últimas unidades · {producto.stock}</div>}
                <h3>{producto.nombre}</h3>
                <div className="m-card-stars" aria-label="Cinco estrellas"><StarRow /></div>
                <div className="m-card-price">
                    <strong>{formatearPrecio(precio, props.pais as CountryCode)}</strong>
                </div>
                <button type="button" className="m-add" aria-label={`Agregar ${producto.nombre} al carrito`}
                    onClick={() => agregar(producto)}><Plus size={16} /><ShoppingCart size={13} /></button>
                {confirmado === producto.id && <span className="m-toast">Agregado al carrito</span>}
            </article>
        );
    };

    const iniciarSesion = async (evento: React.FormEvent) => {
        evento.preventDefault();
        setLoginError('');
        setLoginCargando(true);
        try {
            if (loginRegistro) {
                await api.auth.register({
                    name: registroNombre || credenciales.email.split('@')[0],
                    email: credenciales.email.toLowerCase().trim(),
                    password: credenciales.password,
                    password_confirmation: credenciales.password,
                    country: props.pais,
                    phone: '',
                    account_type: 'customer',
                });
            }
            const slugActual = window.location.pathname.replace(/^\/+|\/+$/g, '') || null;
            const datos = await api.auth.login({
                identifier: credenciales.email.toLowerCase().trim(),
                password: credenciales.password,
                login_context: 'mobile_app',
                store_slug: slugActual && slugActual.toLowerCase() !== 'admin' ? slugActual : null,
            });
            if (datos.user && datos.token) {
                const rol = datos.user.role as Usuario['rol'];
                if (!rolPermitidoEnApp((datos.user.role === 'customer' ? 'Cliente Ordinario' : rol) as RolApp)) {
                    setBloqueo(true);
                    setLoginAbierto(false);
                    return;
                }
                props.onSesionIniciada({
                    nombre: typeof datos.user.name === 'string' ? datos.user.name : credenciales.email,
                    rol: datos.user.role === 'customer' ? 'Cliente Ordinario' : rol,
                    idCorporativo: `ID-${datos.user.id ?? 0}`,
                    email: typeof datos.user.email === 'string' ? datos.user.email : credenciales.email,
                    referred_store_slug: typeof datos.user.referred_store_slug === 'string' ? datos.user.referred_store_slug : null,
                });
                setLoginAbierto(false);
                // B2C en modo app permanece en la raíz: sin redirects a subtienda.
                return;
            }
            setLoginError(datos.message ?? 'No fue posible iniciar sesión.');
        } catch (error) {
            setLoginError(mensajeDeError(error, 'No fue posible iniciar sesión.'));
        } finally {
            setLoginCargando(false);
        }
    };

    return (
        <div className="m-app">
            {(bloqueo || rolNoPermitido) && (
                <div className="m-lock" role="alertdialog" aria-modal="true">
                    <div className="m-lock-card">
                        <div className="m-lock-icon"><LockKeyhole size={34} /></div>
                        <h2>Acceso restringido</h2>
                        <p>Esta aplicación móvil es exclusiva para compras al detal B2C. Para gestión B2B o Administración ingresa desde el portal web.</p>
                        <button type="button" onClick={() => { setBloqueo(false); props.onLogout(); }}>Entendido, cerrar sesión</button>
                    </div>
                </div>
            )}

            {loginAbierto && (
                <div className="m-lock" role="dialog" aria-modal="true" aria-label="Iniciar sesión">
                    <form className="m-login" onSubmit={e => void iniciarSesion(e)}>
                        <button type="button" className="m-login-close" aria-label="Cerrar" onClick={() => setLoginAbierto(false)}><X size={18} /></button>
                        <div className="m-login-mark">ORVEX</div>
                        <h2>{loginRegistro ? 'Crea tu cuenta' : 'Bienvenido a ORVEX'}</h2>
                        <p>Compra al detal de forma rápida y segura.</p>
                        {loginRegistro && (
                            <label>Nombre completo
                                <input required value={registroNombre} onChange={e => setRegistroNombre(e.target.value)} placeholder="Tu nombre" />
                            </label>
                        )}
                        <label>Correo electrónico
                            <input required type="email" value={credenciales.email} onChange={e => setCredenciales(c => ({ ...c, email: e.target.value }))} placeholder="nombre@correo.com" />
                        </label>
                        <label>Contraseña
                            <input required type="password" minLength={8} value={credenciales.password} onChange={e => setCredenciales(c => ({ ...c, password: e.target.value }))} placeholder="Mínimo 8 caracteres" />
                        </label>
                        {loginError && <div className="m-login-error" role="alert">{loginError}</div>}
                        <button type="submit" className="m-login-submit" disabled={loginCargando}>
                            {loginCargando ? 'Un momento…' : loginRegistro ? 'Crear cuenta' : 'Iniciar sesión'}
                        </button>
                        <button type="button" className="m-login-switch" onClick={() => { setLoginRegistro(v => !v); setLoginError(''); }}>
                            {loginRegistro ? 'Ya tengo cuenta · Iniciar sesión' : '¿Nuevo en ORVEX? Crear cuenta'}
                        </button>
                    </form>
                </div>
            )}

            {tab === 'inicio' && (
                <div className="m-tab-panel">
                    <header className="m-header">
                        <div className="m-header-top">
                            <span className="m-brand">ORVEX</span>
                            <div className="m-header-actions">
                                <button type="button" className="m-ia-btn" aria-label="Abrir Asesor Inteligente" onClick={props.onAbrirChat}>
                                    <Bot size={18} /><span>IA</span>
                                </button>
                                <select aria-label="País y moneda" className="m-country"
                                    value={props.pais} onChange={e => props.onPaisChange(e.target.value as PaisApp)}>
                                    {PAISES.map(p => <option key={p.label} value={p.pais}>{p.label}</option>)}
                                </select>
                            </div>
                        </div>
                        <label className="m-search">
                            <Search size={17} />
                            <input value={busqueda} onChange={e => setBusqueda(e.target.value)}
                                placeholder="Busca tu gorra favorita…" aria-label="Buscar productos" />
                        </label>
                    </header>

                    <div className="m-chips">
                        {chips.map(chip => (
                            <button key={chip} type="button"
                                className={`m-chip${categoria === chip ? ' active' : ''}`}
                                onClick={() => setCategoria(chip)}>{chip}</button>
                        ))}
                    </div>

                    <section className="m-hero">
                        <span>ENVÍO GRATIS · ORVEX</span>
                        <h1>Tu estilo,<br />a un toque.</h1>
                        <button type="button" onClick={() => setCategoria('Ofertas')}>Ver ofertas</button>
                    </section>

                    <div className="m-featured">{visibles.slice(0, 2).map((p, i) => tarjeta(p, false, i < 4))}</div>
                    <AlliedStoresSection compacta />

                    <div className="m-trust">
                        <span><Check size={13} /> Envío gratis</span>
                        <span><Check size={13} /> Garantía de entrega</span>
                    </div>
                    <div className="m-trust-green"><LockKeyhole size={13} /> Pagos seguros · Privacidad segura</div>

                    <h2 className="m-section-title"><Sparkles size={17} /> Ofertas relámpago</h2>
                    <div className="m-grid">{visibles.map((p, i) => tarjeta(p, true, i < 4))}</div>
                </div>
            )}

            {tab === 'categorias' && (
                <div className="m-tab-panel">
                    <h1 className="m-page-title">Categorías</h1>
                    <div className="m-cats">
                        <aside className="m-cats-side">
                            {chips.map(chip => (
                                <button key={chip} type="button"
                                    className={`m-cat-side${categoria === chip ? ' active' : ''}`}
                                    onClick={() => setCategoria(chip)}>{chip}</button>
                            ))}
                        </aside>
                        <div className="m-cats-right">
                            <div className="m-cats-grid">
                                {props.categorias.map((cat) => {
                                    const miniatura = miniaturaCategoria(cat.name, props.productos);
                                    return (
                                        <button key={cat.id} type="button" className="m-cat-tile"
                                            onClick={() => setCategoria(cat.name)}>
                                            <span className="m-cat-thumb">
                                                {miniatura
                                                    ? <img src={miniatura} alt={cat.name} decoding="async" loading="lazy" />
                                                    : <LayoutGrid size={26} />}
                                            </span>
                                            <small>{cat.name}</small>
                                        </button>
                                    );
                                })}
                            </div>
                            <h2 className="m-section-title">{categoria} · {porCategoria.length} productos</h2>
                            <div className="m-grid">{porCategoria.map((p, i) => tarjeta(p, true, i < 4))}</div>
                        </div>
                    </div>
                </div>
            )}

            {tab === 'tu' && (
                <div className="m-tab-panel">
                    <section className="m-account-head">
                        <div className="m-avatar">{props.usuario ? props.usuario.nombre[0].toUpperCase() : <UserRound size={22} />}</div>
                        <div>
                            <strong>{props.usuario?.nombre ?? 'Hola, comprador'}</strong>
                            <small>{props.usuario ? 'Cliente ORVEX' : 'Inicia sesión para guardar tus pedidos'}</small>
                        </div>
                        {!props.usuario && (
                            <button type="button" onClick={() => setLoginAbierto(true)}>Iniciar sesión / Crear cuenta</button>
                        )}
                    </section>
                    <div className="m-links">
                        <button type="button" onClick={() => { if (!props.usuario) { setLoginAbierto(true); setLoginError('Inicia sesión para ver tus pedidos.'); return; } props.onVerPedidos(); }}><Package size={19} /> Tus pedidos <ChevronRight size={16} /></button>
                        <button type="button" onClick={props.onEstudio3D}><Palette size={19} /> Estudio 3D <ChevronRight size={16} /></button>
                        <button type="button" onClick={props.onAbrirChat}><Bot size={19} /> Asesor Inteligente <ChevronRight size={16} /></button>
                        <a href="https://wa.me/573001234567?text=Hola%20ORVEX%2C%20necesito%20ayuda%20con%20mi%20compra" target="_blank" rel="noopener noreferrer"><MessageCircle size={19} /> Soporte WhatsApp <ChevronRight size={16} /></a>
                        {props.usuario && <button type="button" onClick={props.onLogout}><X size={19} /> Cerrar sesión <ChevronRight size={16} /></button>}
                    </div>
                    <section className="m-legal-shortcut">
                        <strong>Información Legal y Privacidad</strong>
                        <p>Consulta políticas, derechos del consumidor o envía una solicitud de privacidad.</p>
                        <button type="button" onClick={() => props.onOpenLegal('terminos-y-condiciones')}>Abrir Centro Legal <ChevronRight size={16} /></button>
                        <SocialLinks compact />
                    </section>
                    <h2 className="m-section-title">Recomendado para ti</h2>
                    <div className="m-grid">{visibles.slice(0, 6).map((p, i) => tarjeta(p, true, i < 4))}</div>
                </div>
            )}

            {tab === 'carrito' && (
                <div className="m-tab-panel">
                    <h1 className="m-page-title">Tu carrito ({props.carrito.length})</h1>
                    <label className="m-select-all">
                        <input type="checkbox" checked={props.carrito.length > 0 && props.carrito.every(item => seleccionados.includes(item.producto.id))}
                            onChange={e => setSeleccionados(e.target.checked ? props.carrito.map(item => item.producto.id) : [])} />
                        Todos ({props.carrito.filter(item => seleccionados.includes(item.producto.id)).length})
                    </label>
                    {props.carrito.length === 0 && <p className="m-empty">Aún no agregas productos. Explora las ofertas.</p>}
                    {props.carrito.map((item) => {
                        const precio = calcularPrecioFinal(item.producto, props.pais) ?? 0;
                        const seleccionado = seleccionados.includes(item.producto.id);
                        return (
                            <div className="m-cart-item" key={item.producto.id}>
                                <input type="checkbox" aria-label={`Seleccionar ${item.producto.nombre}`}
                                    checked={seleccionado}
                                    onChange={() => setSeleccionados(actual => actual.includes(item.producto.id) ? actual.filter(i => i !== item.producto.id) : [...actual, item.producto.id])} />
                                <div className="m-cart-img"><img src={item.producto.imagen} alt={item.producto.nombre} loading="lazy" decoding="async" /></div>
                                <div className="m-cart-info">
                                    <strong>{item.producto.nombre}</strong>
                                    <b>{formatearPrecio(precio, props.pais as CountryCode)}</b>
                                    <div className="m-qty">
                                        <button type="button" aria-label="Restar cantidad" onClick={() => props.onCambiarCantidad(item.producto.id, -1)}><Minus size={13} /></button>
                                        <span>{item.cantidad}</span>
                                        <button type="button" aria-label="Sumar cantidad" onClick={() => { if (item.cantidad < item.producto.stock) props.onCambiarCantidad(item.producto.id, 1); }}><Plus size={13} /></button>
                                        <button type="button" aria-label="Eliminar producto" onClick={() => props.onEliminar(item.producto.id)}><Trash2 size={13} /></button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}

                    <section className="m-checkout">
                        <h2>Datos de envío y entrega</h2>
                        {props.usuario && direcciones.length > 0 && (
                            <label className="m-field">Dirección guardada
                                <select
                                    value=""
                                    onChange={e => {
                                        const d = direcciones.find(x => String(x.id) === e.target.value);
                                        if (!d) return;
                                        props.onDatosEntregaChange({
                                            ...props.datosEntrega,
                                            recipient: d.recipient,
                                            phone: d.phone,
                                            department: d.department,
                                            city: d.city,
                                            address: d.address,
                                            dane_code: d.dane_code ?? '',
                                            notes: props.datosEntrega.notes,
                                        });
                                    }}
                                >
                                    <option value="">Elegir dirección guardada...</option>
                                    {direcciones.map(d => (
                                        <option key={d.id} value={d.id}>{d.label} · {d.city}, {d.department}</option>
                                    ))}
                                </select>
                            </label>
                        )}
                        <label className="m-field">Nombre completo de quien recibe
                            <input required value={props.datosEntrega.recipient} onChange={e => props.onDatosEntregaChange({ ...props.datosEntrega, recipient: e.target.value })} placeholder="Nombre y apellido" autoComplete="name" />
                        </label>
                        <label className="m-field">Teléfono / WhatsApp de contacto
                            <input required inputMode="numeric" value={props.datosEntrega.phone} onChange={e => props.onDatosEntregaChange({ ...props.datosEntrega, phone: e.target.value.replace(/[^\d+\s-]/g, '') })} placeholder="Ej. 3001234567" autoComplete="tel" />
                        </label>
                        <label className="m-field">Departamento
                            <select value={props.datosEntrega.department} onChange={e => props.onDatosEntregaChange({ ...props.datosEntrega, department: e.target.value, city: '', dane_code: '' })}>
                                <option value="">Selecciona departamento</option>
                                {Array.from(new Set(props.municipios.map(m => m.department))).map(dep => <option key={dep} value={dep}>{dep}</option>)}
                            </select>
                        </label>
                        <label className="m-field">Ciudad / Municipio
                            <select value={props.datosEntrega.dane_code || ''} onChange={e => {
                                const muni = props.municipios.find(m => m.code === e.target.value);
                                props.onDatosEntregaChange({ ...props.datosEntrega, city: muni?.name ?? '', dane_code: e.target.value, department: muni?.department ?? props.datosEntrega.department });
                            }}>
                                <option value="">Selecciona ciudad/municipio</option>
                                {props.municipios.filter(m => !props.datosEntrega.department || m.department === props.datosEntrega.department).map(m => (
                                    <option key={m.code} value={m.code}>{m.name}</option>
                                ))}
                            </select>
                        </label>
                        <label className="m-field">Dirección exacta de entrega
                            <input required value={props.datosEntrega.address} onChange={e => props.onDatosEntregaChange({ ...props.datosEntrega, address: e.target.value })} placeholder="Calle/Carrera, número, apto/casa" autoComplete="street-address" />
                        </label>
                        <label className="m-field">Barrio y referencias adicionales (opcional)
                            <input value={props.datosEntrega.notes} onChange={e => props.onDatosEntregaChange({ ...props.datosEntrega, notes: e.target.value })} placeholder="Barrio, torre, indicaciones" />
                        </label>

                        <div className="m-tira">
                            {props.carrito.slice(0, 5).map((item, i) => (
                                <div className="m-tira-img" key={i}><img src={item.producto.imagen} alt={item.producto.nombre} loading="lazy" decoding="async" /></div>
                            ))}
                        </div>
                        <label className="m-field">Método de pago · {props.pais}
                            <select value={metodoId ?? ''} onChange={e => setMetodoId(e.target.value ? Number(e.target.value) : null)}>
                                {metodos.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                                {metodos.length === 0 && <option value="">Método no disponible</option>}
                            </select>
                        </label>
                        <div className="m-guarantee"><Check size={14} /> Entrega garantizada · Compra protegida ORVEX</div>
                    </section>

                    {checkoutError && <p className="m-login-error" role="alert">{checkoutError}</p>}
                    <div className="m-paybar">
                        <div><small>Total</small><strong>{formatearPrecio(total, props.pais as CountryCode)}</strong></div>
                        <button type="button" disabled={props.carrito.filter(item => seleccionados.includes(item.producto.id)).length === 0 || procesando || metodos.length === 0}
                            onClick={async () => {
                                const d = props.datosEntrega;
                                if (!d.recipient.trim() || !d.phone.trim() || !d.department.trim() || !d.city.trim() || !d.address.trim()) {
                                    setCheckoutError('Completa todos los datos de entrega obligatorios antes de pagar.');
                                    return;
                                }
                                if (d.phone.replace(/\D/g, '').length < 7) {
                                    setCheckoutError('Ingresa un teléfono/WhatsApp válido.');
                                    return;
                                }
                                setCheckoutError('');
                                if (!props.usuario) {
                                    try { localStorage.setItem('orvex_cart_checkout_pending', '1'); } catch { /* noop */ }
                                    setLoginAbierto(true);
                                    setLoginError('Inicia sesión para completar tu compra. Tu carrito y datos de entrega se conservan.');
                                    return;
                                }
                                setProcesando(true);
                                try { await props.onPagar(metodoId, d.city, seleccionados); }
                                finally { setProcesando(false); }
                            }}>{procesando ? 'Procesando…' : `Pagar (${props.carrito.filter(item => seleccionados.includes(item.producto.id)).length})`}</button>
                    </div>
                </div>
            )}

            <nav className="m-tabs" aria-label="Navegación principal">
                {([
                    ['inicio', 'Inicio', Home], ['categorias', 'Categorías', LayoutGrid],
                    ['tu', 'Tú', UserRound], ['carrito', 'Carrito', ShoppingCart],
                ] as const).map(([id, label, Icono]) => (
                    <button key={id} type="button" className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
                        <Icono size={20} /><span>{label}</span>
                        {id === 'carrito' && props.carrito.length > 0 && <em>{props.carrito.length}</em>}
                    </button>
                ))}
            </nav>
        </div>
    );
}

function StarRow(): ReactNode {
    return (
        <span className="m-stars-svg" aria-hidden="true">
            {[0, 1, 2, 3, 4].map(i => (
                <svg key={i} viewBox="0 0 20 20" width="11" height="11" fill="currentColor">
                    <path d="M10 1.6l2.5 5.2 5.7.8-4.1 4 1 5.7L10 14.7l-5.1 2.6 1-5.7-4.1-4 5.7-.8z" />
                </svg>
            ))}
        </span>
    );
}
