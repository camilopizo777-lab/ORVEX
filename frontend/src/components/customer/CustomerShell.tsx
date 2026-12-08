import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import {
    Bell, Boxes, ChevronDown, ClipboardList, CreditCard, LayoutDashboard,
    Menu, PackageSearch, Search, ShoppingCart, UserCircle, X,
} from 'lucide-react';
import { CustomerDrawerGroup } from './CustomerDrawerGroup';
import type { CustomerSection, NotificacionActividad, Usuario } from '../../types';

const MODULOS_CLIENTE: { id: CustomerSection; etiqueta: string }[] = [
    { id: 'overview', etiqueta: 'Resumen de mi cuenta' },
    { id: 'orders', etiqueta: 'Pedidos y comprobantes' },
    { id: 'cartera', etiqueta: 'Mi cartera y cupo' },
    { id: 'quotes', etiqueta: 'Mis cotizaciones' },
    { id: 'saved', etiqueta: 'Listas guardadas' },
    { id: 'store', etiqueta: 'Gestionar mi tienda' },
];

interface CustomerShellProps {
    usuario: Usuario;
    notificaciones: NotificacionActividad[];
    notificacionesAbiertas: boolean;
    drawerAbierto: boolean;
    perfilMenuAbierto: boolean;
    perfilMenuRef: RefObject<HTMLDivElement>;
    customerSection: CustomerSection;
    onAbrirDrawer: () => void;
    onCerrarDrawer: () => void;
    onToggleNotificaciones: () => void;
    onTogglePerfil: () => void;
    onLogout: () => void;
    onNavegar: (section: CustomerSection) => void;
    onVolverAlCatalogo: () => void;
}

/** Topbar y drawer de la cuenta B2B, extraídos de App.tsx sin lógica propia. */
export function CustomerShell({
    usuario,
    notificaciones,
    notificacionesAbiertas,
    drawerAbierto,
    perfilMenuAbierto,
    perfilMenuRef,
    customerSection,
    onAbrirDrawer,
    onCerrarDrawer,
    onToggleNotificaciones,
    onTogglePerfil,
    onLogout,
    onNavegar,
    onVolverAlCatalogo,
}: CustomerShellProps) {
    const sinLeer = notificaciones.filter(item => !item.read_at).length;
    const nombreTienda = usuario.rol === 'Cliente Ordinario'
        ? 'Mi Cuenta'
        : (usuario.tienda?.name ?? 'Cuenta mayorista');
    const [paletaAbierta, setPaletaAbierta] = useState(false);
    const [buscarModulo, setBuscarModulo] = useState('');
    const inputPaleta = useRef<HTMLInputElement>(null);
    const resultados = useMemo(() => {
        const texto = buscarModulo.trim().toLowerCase();
        return MODULOS_CLIENTE.filter(m => !texto || m.etiqueta.toLowerCase().includes(texto)).slice(0, 8);
    }, [buscarModulo]);

    useEffect(() => {
        const onTecla = (evento: KeyboardEvent) => {
            if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'k') {
                evento.preventDefault();
                setPaletaAbierta(true);
            }
            if (evento.key === 'Escape') setPaletaAbierta(false);
        };
        window.addEventListener('keydown', onTecla);
        return () => window.removeEventListener('keydown', onTecla);
    }, []);
    useEffect(() => { if (paletaAbierta) inputPaleta.current?.focus(); }, [paletaAbierta]);

    return (
        <>
            <header className="admin-topbar customer-topbar no-print">
                <div className="admin-topbar-left">
                    <button type="button" className="admin-icon-button" onClick={onAbrirDrawer} aria-label="Abrir navegación de mi cuenta B2B"><Menu size={21} aria-hidden="true" /></button>
                    <button type="button" className="admin-brand" onClick={() => onNavegar('overview')} aria-label="ORVEX B2B, mi cuenta"><span>ORVEX</span><small>B2B</small></button>
                    <span className="customer-topbar-context">{nombreTienda}</span>
                </div>
                <div className="admin-topbar-actions">
                    <button type="button" className="command-palette-trigger" onClick={() => setPaletaAbierta(true)} aria-label="Buscar módulo (Ctrl+K)">
                        <Search size={16} aria-hidden="true" />
                        <span>Buscar módulo…</span>
                        <kbd>Ctrl K</kbd>
                    </button>
                    <div className="admin-notification-wrap">
                        <button type="button" className="admin-icon-button admin-notification-button" onClick={onToggleNotificaciones} aria-expanded={notificacionesAbiertas} aria-label="Abrir notificaciones">
                            <Bell size={19} />
                            {sinLeer > 0 && <span className="admin-notification-dot">{sinLeer}</span>}
                        </button>
                {/* Panel unificado: NotificationCenter (App.tsx). */}
                    </div>
                    <div className={`admin-profile-menu ${perfilMenuAbierto ? 'is-open' : ''}`} ref={perfilMenuRef}>
                        <button
                            type="button"
                            className="admin-profile-trigger"
                            onClick={onTogglePerfil}
                            aria-haspopup="menu"
                            aria-expanded={perfilMenuAbierto}
                            aria-label="Abrir menú de perfil"
                        >
                            <UserCircle size={20} aria-hidden="true" />
                            <span>{usuario.nombre.split(/\s+/)[0]}</span>
                            <ChevronDown size={15} aria-hidden="true" className={perfilMenuAbierto ? 'rotate-180 transition-transform' : 'transition-transform'} />
                        </button>
                        <button type="button" role="menuitem" className="admin-profile-logout" onClick={onLogout}>Cerrar sesión</button>
                    </div>
                </div>
            </header>

            {drawerAbierto && (
                <>
                    <button type="button" className="admin-drawer-backdrop no-print" onClick={onCerrarDrawer} aria-label="Cerrar menú" />
                    <aside className="admin-drawer no-print" aria-label="Navegación de la cuenta B2B">
                        <div className="admin-drawer-heading">
                            <div className="admin-brand"><span>ORVEX</span><small>B2B</small></div>
                            <button type="button" className="admin-close-button" onClick={onCerrarDrawer} aria-label="Cerrar navegación"><X size={18} /></button>
                        </div>
                        <p className="admin-drawer-caption">Centro de gestión · {usuario.tienda?.name ?? 'Mi cuenta'}</p>
                        <nav className="admin-drawer-nav">
                            <CustomerDrawerGroup label="Resumen comercial" active={customerSection} onSelect={onNavegar} items={[
                                { id: 'overview', label: 'Resumen de mi cuenta', icon: <LayoutDashboard size={17} /> },
                                { id: 'orders', label: 'Pedidos y comprobantes', icon: <ClipboardList size={17} /> },
                                { id: 'cartera', label: 'Mi cartera y cupo', icon: <CreditCard size={17} /> },
                            ]} />
                            <CustomerDrawerGroup label="Negociación y recompra" active={customerSection} onSelect={onNavegar} items={[
                                { id: 'quotes', label: 'Mis cotizaciones', icon: <CreditCard size={17} /> },
                                { id: 'saved', label: 'Listas guardadas', icon: <PackageSearch size={17} /> },
                            ]} />
                            <CustomerDrawerGroup label="Mi tienda B2B" active={customerSection} onSelect={onNavegar} items={[
                                { id: 'store', label: 'Gestionar mi tienda', icon: <Boxes size={17} /> },
                            ]} />
                        </nav>
                        <button type="button" className="admin-drawer-link customer-back-catalog" onClick={onVolverAlCatalogo}>
                            <ShoppingCart size={17} /><span>Comprar a ORVEX</span>
                        </button>
                    </aside>
                </>
            )}

            {paletaAbierta && (
                <div className="command-palette-backdrop" onMouseDown={evento => { if (evento.target === evento.currentTarget) setPaletaAbierta(false); }}>
                    <div className="command-palette" role="dialog" aria-modal="true" aria-label="Paleta de comandos">
                        <label className="command-palette-search">
                            <Search size={17} aria-hidden="true" />
                            <input
                                ref={inputPaleta}
                                value={buscarModulo}
                                onChange={evento => setBuscarModulo(evento.target.value)}
                                placeholder="Buscar módulo: pedidos, cartera, tienda…"
                                aria-label="Buscar módulo"
                            />
                            <button type="button" onClick={() => setPaletaAbierta(false)} aria-label="Cerrar paleta">Esc</button>
                        </label>
                        <div className="command-palette-list">
                            {resultados.length === 0 ? (
                                <p className="admin-empty-state">Sin coincidencias.</p>
                            ) : resultados.map(modulo => (
                                <button key={modulo.id} type="button" onClick={() => { onNavegar(modulo.id); setPaletaAbierta(false); setBuscarModulo(''); }}>
                                    <LayoutDashboard size={15} aria-hidden="true" />
                                    <span>{modulo.etiqueta}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
