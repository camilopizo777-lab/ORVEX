import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Bell, ChevronDown, FileText, LogOut, Search, ShoppingCart, Store, UserCircle } from 'lucide-react';
import { fadeUpVariants, staggerVariants } from '../../motion';
import type { AppView, CategoriaProducto, NotificacionActividad, Producto, TiendaB2B, Usuario } from '../../types';
import { recuperarImagenProducto } from '../../utils/format';
import { useBranding } from '../../store/BrandingContext';
import { liberarTiendaBloqueada } from '../../utils/storefrontTenantLock';

interface HeaderProps {
    reduceMotion: boolean;
    tiendaB2B: TiendaB2B | null;
    usuarioAutenticado: Usuario | null;
    notificaciones: NotificacionActividad[];
    notificacionesAbiertas: boolean;
    onToggleNotificaciones: () => void;
    onLogout: () => void;
    onGoToLogin: () => void;
    onOpenCart: () => void;
    totalCartCount: number;
    busqueda: string;
    onBusquedaChange: (val: string) => void;
    onSearchSubmit: (e: React.FormEvent) => void;
    buscadorEnfocado: boolean;
    onBuscadorEnfocadoChange: (val: boolean) => void;
    sugerenciasBusqueda: Producto[];
    onSelectSugerencia: (producto: Producto) => void;
    listaProductos: Producto[];
    categoriasProducto: CategoriaProducto[];
    categoriaFiltro: string;
    onSelectCategoria: (catId: string) => void;
    onSelectView: (view: AppView) => void;
    onOpenOrders?: () => void;
    pais?: 'Colombia' | 'Venezuela' | 'Ecuador' | 'Panamá';
    onPaisChange?: (pais: 'Colombia' | 'Venezuela' | 'Ecuador' | 'Panamá') => void;
}

export function Header({
    reduceMotion,
    tiendaB2B,
    usuarioAutenticado,
    notificaciones,
    notificacionesAbiertas,
    onToggleNotificaciones,
    onLogout,
    onGoToLogin,
    onOpenCart,
    totalCartCount,
    busqueda,
    onBusquedaChange,
    onSearchSubmit,
    buscadorEnfocado,
    onBuscadorEnfocadoChange,
    sugerenciasBusqueda,
    onSelectSugerencia,
    listaProductos,
    categoriasProducto,
    categoriaFiltro,
    onSelectCategoria,
    onSelectView,
    onOpenOrders,
    pais = 'Colombia',
    onPaisChange,
}: HeaderProps) {
    const { settings, logoUrl } = useBranding();
    const [menuAbierto, setMenuAbierto] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!menuAbierto) return;
        const cerrar = (evento: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(evento.target as Node)) setMenuAbierto(false);
        };
        const escapar = (evento: KeyboardEvent) => { if (evento.key === 'Escape') setMenuAbierto(false); };
        document.addEventListener('mousedown', cerrar);
        document.addEventListener('keydown', escapar);
        return () => {
            document.removeEventListener('mousedown', cerrar);
            document.removeEventListener('keydown', escapar);
        };
    }, [menuAbierto]);

    const nombreCorto = usuarioAutenticado?.nombre.trim().split(/\s+/)[0] || 'Cuenta';
    const esComisionista = usuarioAutenticado?.rol === 'Comisionista';
    const esMayorista = usuarioAutenticado?.rol === 'Cliente';
    const tiendaPublicaBloqueada = Boolean(tiendaB2B)
        && !['Administrador', 'Cliente', 'Comisionista'].includes(usuarioAutenticado?.rol ?? '');
    const rutaInventarioComisionista = usuarioAutenticado?.tiendaComisionista?.slug
        ? `/${encodeURIComponent(usuarioAutenticado.tiendaComisionista.slug)}`
        : '/';

    return (
        <motion.header
            className={`orvex-header no-print${esComisionista ? ' commissioner-header' : ''}`}
            initial={reduceMotion ? false : 'hidden'}
            animate={reduceMotion ? undefined : 'visible'}
            variants={reduceMotion ? undefined : fadeUpVariants}
        >
            <motion.div className="header-shell" variants={reduceMotion ? undefined : staggerVariants} initial={reduceMotion ? false : 'hidden'} animate={reduceMotion ? undefined : 'visible'}>
                <motion.div className="header-top-row" variants={reduceMotion ? undefined : fadeUpVariants}>
                    <button
                        type="button"
                        className="orvex-brand-oval"
                        onClick={() => esComisionista ? window.location.assign('/commissioner/dashboard') : onSelectView('tienda')}
                        aria-label={esComisionista ? 'ORVEX, ir a Mi Panel' : 'ORVEX, ir al catálogo'}
                    >
                        <img src={logoUrl} alt={`${settings.brand_name} ${settings.brand_suffix}`} style={{ height: 42, width: 'auto' }} />
                    </button>
                    <div className="header-actions">
                        {esComisionista ? (
                            <button
                                type="button"
                                className="header-action-btn header-stores-btn"
                                onClick={() => window.location.assign(rutaInventarioComisionista)}
                                aria-label="Ver inventario activo de la tienda asignada"
                            >
                                <Store size={16} aria-hidden="true" />
                                <span>Ver inventario activo</span>
                            </button>
                        ) : esMayorista ? (
                            <button
                                type="button"
                                className="header-action-btn header-stores-btn"
                                onClick={() => {
                                    liberarTiendaBloqueada();
                                    window.location.assign('/');
                                }}
                                aria-label="Comprar inventario a ORVEX Principal"
                            >
                                <Store size={16} aria-hidden="true" />
                                <span>Comprar a ORVEX</span>
                            </button>
                        ) : !tiendaPublicaBloqueada ? (
                            <button
                                type="button"
                                className="header-action-btn header-stores-btn"
                                onClick={() => window.location.assign('/#tiendas-oficiales')}
                                aria-label="Explorar Tiendas Oficiales"
                            >
                                <Store size={16} aria-hidden="true" />
                                <span>Explorar Tiendas Oficiales</span>
                            </button>
                        ) : null}
                        {usuarioAutenticado && !esComisionista && (
                            <button
                                type="button"
                                className="header-action-btn notification-trigger"
                                onClick={onToggleNotificaciones}
                                aria-expanded={notificacionesAbiertas}
                                aria-label={`Notificaciones${notificaciones.filter(item => !item.read_at).length ? `, ${notificaciones.filter(item => !item.read_at).length} sin leer` : ''}`}
                            >
                                <Bell size={16} aria-hidden="true" />
                                {notificaciones.filter(item => !item.read_at).length > 0 && (
                                    <span className="notification-count">{notificaciones.filter(item => !item.read_at).length}</span>
                                )}
                            </button>
                        )}

                        {usuarioAutenticado ? (
                            <div className="header-user-menu" ref={menuRef}>
                                <button
                                    type="button"
                                    className="header-user-trigger"
                                    onClick={() => setMenuAbierto(abierto => !abierto)}
                                    aria-haspopup="menu"
                                    aria-expanded={menuAbierto}
                                    aria-label={`Menú de ${nombreCorto}`}
                                >
                                    <UserCircle size={17} aria-hidden="true" />
                                    <span>{nombreCorto}</span>
                                    <ChevronDown size={14} aria-hidden="true" className={menuAbierto ? 'rotate-180' : ''} />
                                </button>
                                {menuAbierto && (
                                    <div className="header-user-dropdown" role="menu" aria-label="Menú de usuario">
                                        {usuarioAutenticado.rol === 'Cliente' && (
                                            <button type="button" role="menuitem" onClick={() => { liberarTiendaBloqueada(); onSelectView('cliente'); setMenuAbierto(false); }}>
                                                <UserCircle size={15} /> Mi Cuenta B2B
                                            </button>
                                        )}
                                        {usuarioAutenticado.rol === 'Administrador' && (
                                            <button type="button" role="menuitem" onClick={() => { onSelectView('admin'); setMenuAbierto(false); }}>
                                                <UserCircle size={15} /> Panel Admin
                                            </button>
                                        )}
                                        {usuarioAutenticado.rol === 'Comisionista' && (
                                            <button type="button" role="menuitem" onClick={() => window.location.assign('/commissioner/dashboard')}>
                                                <UserCircle size={15} /> Mi Panel de Comisionista
                                            </button>
                                        )}
                                        {usuarioAutenticado.rol === 'Cliente' && usuarioAutenticado.tienda && (
                                            <button type="button" role="menuitem" onClick={() => {
                                                const slug = usuarioAutenticado.tienda?.slug;
                                                if (slug) window.location.assign(`/${encodeURIComponent(slug)}`);
                                                setMenuAbierto(false);
                                            }}>
                                                <Store size={15} /> Mi tienda
                                            </button>
                                        )}
                                        {!esComisionista && (onOpenOrders || usuarioAutenticado.rol === 'Cliente Ordinario') && (
                                            <button type="button" role="menuitem" onClick={() => { onOpenOrders?.(); setMenuAbierto(false); }}>
                                                <FileText size={15} /> Mis Compras / Mi Cuenta
                                            </button>
                                        )}
                                        {esComisionista && (
                                            <button type="button" role="menuitem" onClick={() => { window.location.assign(rutaInventarioComisionista); setMenuAbierto(false); }}>
                                                <Store size={15} /> Ver Inventario Oficial
                                            </button>
                                        )}
                                        {!esComisionista && !esMayorista && !tiendaPublicaBloqueada && (
                                            <button type="button" role="menuitem" onClick={() => { window.location.assign('/#tiendas-oficiales'); setMenuAbierto(false); }}>
                                                <Store size={15} /> Tiendas Oficiales
                                            </button>
                                        )}
                                        <button type="button" role="menuitem" className="es-salir" onClick={() => { setMenuAbierto(false); onLogout(); }}>
                                            <LogOut size={15} /> Cerrar sesión
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <button className="header-action-btn btn-login-header" onClick={onGoToLogin}>
                                Iniciar sesión
                            </button>
                        )}

                        {!esComisionista && (
                            <button className="header-action-btn btn-cart-header" onClick={onOpenCart}>
                                <ShoppingCart size={16} aria-hidden="true" /> {tiendaB2B ? 'Mi carrito' : 'Carrito'}{' '}
                                <motion.span
                                    key={totalCartCount}
                                    initial={reduceMotion ? false : { scale: 0.8, opacity: 0.6 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    transition={{ duration: 0.18 }}
                                >
                                    ({totalCartCount})
                                </motion.span>
                            </button>
                        )}
                    </div>
                </motion.div>

                <motion.div className="header-controls-row" variants={reduceMotion ? undefined : fadeUpVariants}>
                    {onPaisChange && !esComisionista && (
                        <label className="header-country-select" title="País y moneda de tu vitrina">
                            <span aria-hidden="true">🌎</span>
                            <select
                                aria-label="País y moneda"
                                value={pais}
                                onChange={evento => onPaisChange(evento.target.value as 'Colombia' | 'Venezuela' | 'Ecuador' | 'Panamá')}
                            >
                                <option value="Colombia">Colombia · COP</option>
                                <option value="Ecuador">Ecuador · USD</option>
                                <option value="Panamá">Panamá · USD</option>
                                <option value="Venezuela">Venezuela · VES</option>
                            </select>
                        </label>
                    )}
                    <motion.form
                        className="search-bar-box"
                        variants={reduceMotion ? undefined : fadeUpVariants}
                        onSubmit={onSearchSubmit}
                        role="search"
                    >
                        <span className="search-icon" aria-hidden="true"><Search size={18} /></span>
                        <input
                            type="search"
                            aria-label="Buscar productos por nombre, referencia o categoría"
                            aria-autocomplete="list"
                            aria-controls="product-search-suggestions"
                            aria-expanded={buscadorEnfocado && sugerenciasBusqueda.length > 0}
                            placeholder="Buscar productos, referencias..."
                            value={busqueda}
                            onFocus={() => onBuscadorEnfocadoChange(true)}
                            onChange={e => onBusquedaChange(e.target.value)}
                        />
                        <button className="search-btn-icon" type="submit">Buscar</button>
                        {buscadorEnfocado && sugerenciasBusqueda.length > 0 && (
                            <div id="product-search-suggestions" className="search-suggestions" role="listbox" aria-label="Sugerencias de productos">
                                {sugerenciasBusqueda.map(producto => (
                                    <button
                                        key={producto.id}
                                        type="button"
                                        role="option"
                                        className="search-suggestion-item"
                                        onMouseDown={event => event.preventDefault()}
                                        onClick={() => onSelectSugerencia(producto)}
                                    >
                                        <img src={producto.imagen} alt="" onError={event => recuperarImagenProducto(event, producto)} />
                                        <span><strong>{producto.nombre}</strong><small>{producto.referencia} · {producto.categoria}</small></span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </motion.form>
                </motion.div>

                <div className="header-navigation-row">
                    <motion.nav className="header-sub-nav" aria-label="Categorías de productos" variants={reduceMotion ? undefined : fadeUpVariants}>
                        {[
                            { id: 'Todas', icon: '🏠', label: `Todo el Catálogo (${listaProductos.length})` },
                            ...categoriasProducto.map(category => ({
                                id: category.name,
                                icon: category.icon,
                                label: category.name,
                            })),
                        ].map(cat => (
                            <button
                                key={cat.id}
                                className={`nav-link-btn category-nav-btn ${categoriaFiltro === cat.id ? 'active' : ''}`}
                                aria-pressed={categoriaFiltro === cat.id}
                                onClick={() => { onSelectCategoria(cat.id); onSelectView('tienda'); }}
                            >
                                <span aria-hidden="true">{cat.icon}</span> {cat.label}
                                {categoriaFiltro === cat.id && (
                                    <motion.span
                                        className="nav-active-indicator"
                                        layoutId="category-active-indicator"
                                        transition={{ duration: reduceMotion ? 0 : 0.22 }}
                                    />
                                )}
                            </button>
                        ))}
                    </motion.nav>
                </div>
            </motion.div>
        </motion.header>
    );
}
