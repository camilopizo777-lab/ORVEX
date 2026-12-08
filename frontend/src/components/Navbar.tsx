import { useState } from 'react';
import { motion } from 'motion/react';
import { ChevronDown, FileText, LogIn, LogOut, Search, ShoppingCart, Store, UserCircle } from 'lucide-react';
import { useBranding } from '../store/BrandingContext';
import { liberarTiendaBloqueada, leerTiendaBloqueada } from '../utils/storefrontTenantLock';
import { useOfficialStores } from '../hooks/useOfficialStores';
import { OfficialStoresPopover } from './store/OfficialStoresPopover';

interface NavbarProps {
    /** Logo de la tienda B2B en su storefront; si se da, reemplaza al global ORVEX. */
    logoUrlOverride?: string | null;
    cartCount: number;
    search: string;
    categorias?: { id: string; label: string }[];
    categoriaActiva?: string;
    onSelectCategoria?: (id: string) => void;
    authenticated: boolean;
    /** Rol del usuario, para mostrar accesos directos dentro del menú. */
    rol?: string | null;
    tieneTienda?: boolean;
    esTiendaB2B?: boolean;
    commissionerStoreSlug?: string | null;
    storeOwnerMode?: boolean;
    onBackToDashboard?: () => void;
    onSearchChange: (value: string) => void;
    onSearchSubmit: () => void;
    onLogo: () => void;
    onLogin: () => void;
    onCart: () => void;
    nombreUsuario?: string | null;
    onOpenOrders?: () => void;
    onLogout?: () => void;
    pais?: 'Colombia' | 'Venezuela' | 'Ecuador' | 'Panamá';
    onPaisChange?: (pais: 'Colombia' | 'Venezuela' | 'Ecuador' | 'Panamá') => void;
    onOpenStore?: (slug: string) => void;
}

export function Navbar({ logoUrlOverride, cartCount, search, categorias = [], categoriaActiva, onSelectCategoria, authenticated, rol, tieneTienda, esTiendaB2B = false, commissionerStoreSlug, storeOwnerMode, onBackToDashboard, onSearchChange, onSearchSubmit, onLogo, onLogin, onCart, nombreUsuario, onOpenOrders, onLogout, pais = 'Colombia', onPaisChange, onOpenStore }: NavbarProps) {
    const { settings, logoUrl } = useBranding();
    const [menuAbierto, setMenuAbierto] = useState(false);
    const { stores: officialStores } = useOfficialStores();
    const irATienda = (slug: string) => {
        if (onOpenStore) { onOpenStore(slug); return; }
        window.history.pushState({ orvexView: 'tienda' }, '', `/tienda/${encodeURIComponent(slug)}`);
        window.location.reload();
    };
    const exploreAll = () => document.getElementById('tiendas-oficiales')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const logo = logoUrlOverride || logoUrl;
    const esB2C = authenticated && (rol === 'Cliente Ordinario' || rol === 'Cliente');
    const esComisionista = authenticated && rol === 'Comisionista';
    const esMayorista = authenticated && rol === 'Cliente';
    const tiendaPublicaBloqueada = esTiendaB2B
        && !['Administrador', 'Cliente', 'Comisionista'].includes(rol ?? '');
    const rutaInventarioComisionista = commissionerStoreSlug
        ? `/${encodeURIComponent(commissionerStoreSlug)}`
        : '/';
    const nombreCorto = (nombreUsuario ?? '').trim().split(/\s+/)[0] || 'Cliente';
    const manejarLogo = () => {
        const slugBloqueado = leerTiendaBloqueada();
        if (slugBloqueado) {
            window.location.assign(`/tienda/${encodeURIComponent(slugBloqueado)}`);
            return;
        }
        onLogo();
    };

    return (
        <motion.header className="sticky top-0 z-50 border-b border-gray-200/80 bg-white/80 backdrop-blur-md" initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
            <div className="flex w-full flex-wrap items-center gap-2 px-2 py-2 sm:px-4 lg:px-6">
                <button type="button" className="group flex shrink-0 items-center rounded-xl transition hover:scale-[1.02]" onClick={manejarLogo} aria-label={`${settings.brand_name} ${settings.brand_suffix}, ir al inicio`}>
                    <img src={logo} alt={`${settings.brand_name} ${settings.brand_suffix}`} className="h-11 w-auto" />
                </button>
                {onPaisChange && !esComisionista && (
                    <label className="hidden shrink-0 items-center gap-1 rounded-lg border border-gray-200 bg-white px-2 py-2 lg:inline-flex" title="País y moneda">
                        <span aria-hidden="true">🌎</span>
                        <select
                            className="nav-country-select text-xs font-bold text-gray-700 outline-none"
                            aria-label="País y moneda"
                            value={pais}
                            onChange={event => onPaisChange(event.target.value as 'Colombia' | 'Venezuela' | 'Ecuador' | 'Panamá')}
                        >
                            <option value="Colombia">CO · COP</option>
                            <option value="Ecuador">EC · USD</option>
                            <option value="Panamá">PA · USD</option>
                            <option value="Venezuela">VE · VES</option>
                        </select>
                    </label>
                )}
                <label className="order-3 flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 sm:order-none">
                    <Search size={16} className="shrink-0 text-gray-400" aria-hidden="true" />
                    {categorias.length > 0 ? (
                        <select
                            className="nav-search-category shrink-0 rounded-md border-r border-gray-200 bg-transparent pr-2 text-xs font-bold text-gray-700 outline-none"
                            value={categoriaActiva ?? ''}
                            onChange={event => onSelectCategoria?.(event.target.value)}
                            aria-label="Filtrar por categoría"
                        >
                            <option value="">Categorías</option>
                            {categorias.map(cat => <option key={cat.id} value={cat.id}>{cat.label}</option>)}
                        </select>
                    ) : null}
                    {!esComisionista && !esMayorista && !tiendaPublicaBloqueada && (
                        <OfficialStoresPopover stores={officialStores} onSelectStore={irATienda} onExploreAll={exploreAll} />
                    )}
                    <input className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-gray-400" type="search" value={search} onChange={event => onSearchChange(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') onSearchSubmit(); }} placeholder={`Buscar ${settings.product_label.toLowerCase()}, referencias o lotes...`} aria-label="Buscar en el catálogo" />
                </label>
                {esComisionista && (
                    <button
                        type="button"
                        className="nav-role-chip"
                        onClick={() => window.location.assign(rutaInventarioComisionista)}
                    >
                        <Store size={15} /> <span>Ver inventario activo</span>
                    </button>
                )}
                {authenticated && rol === 'Cliente' && tieneTienda && storeOwnerMode && (
                    <button type="button" className="nav-role-chip nav-back-dashboard" onClick={() => { liberarTiendaBloqueada(); onBackToDashboard?.(); }} aria-label="Volver al panel de mi tienda">
                        ← <span className="hidden md:inline">Volver a mi panel</span>
                    </button>
                )}
                {authenticated && rol === 'Cliente' && (
                    <a href="/" className="nav-role-chip" onClick={event => { event.preventDefault(); liberarTiendaBloqueada(); window.location.assign('/'); }} aria-label="Volver al catálogo mayorista de ORVEX para comprar inventario">
                        🛒 <span className="hidden md:inline">Comprar a ORVEX</span>
                    </a>
                )}
                {authenticated && rol === 'Cliente' && (
                    <button type="button" className="nav-role-chip" onClick={() => { liberarTiendaBloqueada(); onLogin(); }}>
                        👤 <span className="hidden md:inline">Mi Cuenta B2B</span>
                    </button>
                )}
                {authenticated && rol === 'Administrador' && (
                    <button type="button" className="nav-role-chip" onClick={onLogin}>⚙️ <span className="hidden md:inline">Panel Admin</span></button>
                )}
                {esB2C || esComisionista ? (
                    <div className="nav-user-menu">
                        <button
                            type="button"
                            className="nav-user-trigger flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-2 text-xs font-bold text-gray-800 transition hover:border-[#D4AF37] sm:px-3"
                            onClick={() => setMenuAbierto(a => !a)}
                            aria-label={`Menú de ${nombreCorto}`}
                            aria-expanded={menuAbierto}
                        >
                            <UserCircle size={16} />
                            <span className="hidden sm:inline">{nombreCorto}</span>
                            <ChevronDown size={13} className={menuAbierto ? 'rotate-180' : ''} />
                        </button>
                        {menuAbierto && (
                            <div className="nav-user-dropdown" role="menu">
                                {esComisionista ? (
                                    <>
                                        <button type="button" role="menuitem" onClick={() => { window.location.assign('/commissioner/dashboard'); setMenuAbierto(false); }}>
                                            <UserCircle size={15} /> Mi Panel de Comisionista
                                        </button>
                                        <button type="button" role="menuitem" onClick={() => { window.location.assign(rutaInventarioComisionista); setMenuAbierto(false); }}>
                                            <Store size={15} /> Ver Inventario Oficial
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button type="button" role="menuitem" onClick={() => { onOpenOrders?.(); setMenuAbierto(false); }}>
                                            <FileText size={15} /> Mis Compras / Mi Cuenta
                                        </button>
                                        {!esMayorista && !tiendaPublicaBloqueada && <button type="button" role="menuitem" onClick={() => { window.location.assign('/#tiendas-oficiales'); setMenuAbierto(false); }}>
                                            <Store size={15} /> Tiendas Oficiales
                                        </button>}
                                    </>
                                )}
                                <button type="button" role="menuitem" className="es-salir" onClick={() => { liberarTiendaBloqueada(); onLogout?.(); setMenuAbierto(false); }}>
                                    <LogOut size={15} /> Cerrar sesión
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <button type="button" className="flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-2 text-xs font-bold text-gray-800 transition hover:border-[#D4AF37] sm:px-3" onClick={onLogin} aria-label={authenticated ? 'Mi cuenta' : 'Ingresar'}>
                        {authenticated ? <UserCircle size={16} /> : <LogIn size={16} />}
                        <span className="hidden sm:inline">{authenticated ? 'Mi cuenta' : 'Ingresar'}</span>
                    </button>
                )}
                {!esComisionista && !storeOwnerMode && (
                    <button type="button" className="flex items-center gap-1 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-black text-gray-950 transition hover:bg-yellow-300" onClick={onCart}>
                        <ShoppingCart size={16} /> <span className="hidden sm:inline">Carrito</span> ({cartCount})
                    </button>
                )}
            </div>
        </motion.header>
    );
}
