import { useMemo, useRef, useState, type RefObject } from 'react';
import {
    Bell, Boxes, ChevronDown, ClipboardList, CreditCard, LayoutDashboard,
    Menu, PackagePlus, Search, Settings, ShieldCheck, Store, UserCircle, Users, X,
} from 'lucide-react';
import type { AdminSection, DashboardAdmin } from '../../types';
import { AdminDrawerGroup } from './AdminDrawerGroup';
import { useBranding } from '../../store/BrandingContext';
import { NotificationCenter, type NotificacionCentro } from '../common/NotificationCenter';

interface AdminShellProps {
    drawerAbierto: boolean;
    perfilMenuAbierto: boolean;
    perfilMenuRef: RefObject<HTMLDivElement>;
    adminSection: AdminSection;
    dashboardAdmin: DashboardAdmin | null;
    solicitudesCount: number;
    commissionerExists: boolean;
    notificaciones: NotificacionCentro[];
    unreadCount: number;
    readCount: number;
    notificacionesAbiertas: boolean;
    onToggleNotificaciones: () => void;
    onCloseNotificaciones: () => void;
    onChangeNotificaciones: (items: NotificacionCentro[], unread: number, read: number) => void;
    onNotificationNavigate: (module: string, notification?: NotificacionCentro) => void;
    onAbrirDrawer: () => void;
    onCerrarDrawer: () => void;
    onTogglePerfil: () => void;
    onLogout: () => void;
    onNavegar: (section: AdminSection) => void;
}

const MODULOS: { id: AdminSection; etiqueta: string; keywords?: string }[] = [
    { id: 'dashboard', etiqueta: 'Resumen' },
    { id: 'customers', etiqueta: 'Solicitudes B2B', keywords: 'clientes mayoristas' },
    { id: 'commissioners', etiqueta: 'Comisionista ORVEX' },
    { id: 'inventory', etiqueta: 'Catálogo', keywords: 'productos inventario stock' },
    { id: 'dispatch', etiqueta: 'Pedidos y Despacho', keywords: 'ventas pedidos logística' },
    { id: 'campaigns', etiqueta: 'Campañas y Carrusel' },
    { id: 'payments', etiqueta: 'White-Label y Pagos', keywords: 'marca métodos de pago' },
];

export function AdminShell({
    drawerAbierto, perfilMenuAbierto,
    perfilMenuRef, adminSection, dashboardAdmin, solicitudesCount, commissionerExists,
    notificaciones, unreadCount, readCount, notificacionesAbiertas, onToggleNotificaciones,
    onCloseNotificaciones, onChangeNotificaciones, onNotificationNavigate,
    onAbrirDrawer, onCerrarDrawer, onTogglePerfil, onLogout, onNavegar,
}: AdminShellProps) {
    const { logoUrl, settings } = useBranding();
    const [buscar, setBuscar] = useState('');
    const [resultadosAbiertos, setResultadosAbiertos] = useState(false);
    const buscarRef = useRef<HTMLInputElement>(null);
    const busqueda = buscar.trim().toLowerCase();
    const resultadosModulos = useMemo(() => MODULOS.filter(item =>
        !busqueda || `${item.etiqueta} ${item.keywords ?? ''}`.toLowerCase().includes(busqueda),
    ), [busqueda]);
    const resultadosProductos = useMemo(() => busqueda.length >= 2
        ? (dashboardAdmin?.inventory ?? []).filter(product => `${product.name} ${product.reference} ${product.category}`.toLowerCase().includes(busqueda)).slice(0, 5)
        : [], [dashboardAdmin?.inventory, busqueda]);
    const ordenesPendientes = dashboardAdmin?.stats.to_dispatch ?? dashboardAdmin?.stats.pending_orders ?? 0;

    const navegar = (section: AdminSection) => {
        setBuscar('');
        setResultadosAbiertos(false);
        onNavegar(section);
    };

    const saltarAProducto = () => {
        navegar('inventory');
        window.setTimeout(() => buscarRef.current?.focus(), 130);
        window.setTimeout(() => document.getElementById('admin-section-inventory')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    };

    return (
        <>
            <aside className="admin-fixed-sidebar no-print" aria-label="Navegación del administrador">
                <button type="button" className="admin-sidebar-brand" onClick={() => navegar('dashboard')}>
                    <img src={logoUrl} alt={`${settings.brand_name} ${settings.brand_suffix}`} /><span><b>ORVEX</b><small>· PANEL CENTRAL</small></span>
                </button>
                <nav className="admin-sidebar-nav">
                    <AdminDrawerGroup label="OPERACIÓN" items={[
                        { id: 'dashboard', label: 'Resumen', icon: <LayoutDashboard size={17} /> },
                        { id: 'customers', label: 'Solicitudes B2B', icon: <Users size={17} />, badge: solicitudesCount },
                        { id: 'commissioners', label: 'Comisionista ORVEX', icon: <UserCircle size={17} />, badge: commissionerExists ? 1 : undefined },
                        { id: 'inventory', label: 'Catálogo', icon: <Boxes size={17} />, badge: dashboardAdmin?.stats.products },
                        { id: 'dispatch', label: 'Pedidos y Despacho', icon: <ClipboardList size={17} />, badge: ordenesPendientes },
                        { id: 'campaigns', label: 'Campañas y Carrusel', icon: <PackagePlus size={17} /> },
                        { id: 'payments', label: 'White-Label y Pagos', icon: <CreditCard size={17} /> },
                    ]} active={adminSection} onSelect={navegar} />
                </nav>
                <div className="admin-sidebar-shortcuts">
                    <button type="button" onClick={() => navegar('2fa')}><ShieldCheck size={17} />Seguridad 2FA</button>
                    <button type="button" onClick={() => navegar('pricing')}><Settings size={17} />Tarifas e Impuestos</button>
                </div>
            </aside>

            {drawerAbierto && <>
                <button type="button" className="admin-drawer-backdrop no-print" onClick={onCerrarDrawer} aria-label="Cerrar menú" />
                <aside className="admin-mobile-drawer no-print" aria-label="Navegación del panel">
                    <div className="admin-drawer-heading"><span className="admin-sidebar-brand"><img src={logoUrl} alt="ORVEX" /><b>ORVEX</b><small>PANEL CENTRAL</small></span><button type="button" className="admin-close-button" onClick={onCerrarDrawer} aria-label="Cerrar menú"><X size={18} /></button></div>
                    <AdminDrawerGroup label="MÓDULOS" items={[
                        { id: 'dashboard', label: 'Resumen', icon: <LayoutDashboard size={17} /> },
                        { id: 'customers', label: 'Solicitudes B2B', icon: <Users size={17} />, badge: solicitudesCount },
                        { id: 'commissioners', label: 'Comisionista ORVEX', icon: <UserCircle size={17} /> },
                        { id: 'inventory', label: 'Catálogo', icon: <Boxes size={17} />, badge: dashboardAdmin?.stats.products },
                        { id: 'dispatch', label: 'Pedidos y Despacho', icon: <ClipboardList size={17} />, badge: ordenesPendientes },
                        { id: 'campaigns', label: 'Campañas y Carrusel', icon: <PackagePlus size={17} /> },
                        { id: 'payments', label: 'White-Label y Pagos', icon: <CreditCard size={17} /> },
                        { id: '2fa', label: 'Seguridad 2FA', icon: <ShieldCheck size={17} /> },
                        { id: 'pricing', label: 'Tarifas e Impuestos', icon: <Settings size={17} /> },
                    ]} active={adminSection} onSelect={navegar} />
                </aside>
            </>}

            <header className="admin-topbar no-print">
                <div className="admin-topbar-left">
                    <button type="button" className="admin-icon-button admin-mobile-menu-button" onClick={onAbrirDrawer} aria-label="Abrir navegación"><Menu size={20} /></button>
                    <div className="admin-live-search">
                        <Search size={17} aria-hidden="true" />
                        <input ref={buscarRef} value={buscar} onFocus={() => setResultadosAbiertos(true)} onChange={event => { setBuscar(event.target.value); setResultadosAbiertos(true); }} onKeyDown={event => { if (event.key === 'Escape') setResultadosAbiertos(false); if (event.key === 'Enter' && resultadosModulos[0]) navegar(resultadosModulos[0].id); }} placeholder="Buscar módulo o producto..." aria-label="Buscar módulo o producto" />
                        {resultadosAbiertos && buscar && <div className="admin-search-results">
                            {resultadosModulos.map(result => <button key={result.id} type="button" onMouseDown={event => event.preventDefault()} onClick={() => navegar(result.id)}><LayoutDashboard size={15} />{result.etiqueta}<span>Módulo</span></button>)}
                            {resultadosProductos.map(product => <button key={`product-${product.id}`} type="button" onMouseDown={event => event.preventDefault()} onClick={() => saltarAProducto()}><Boxes size={15} />{product.name}<span>Catálogo</span></button>)}
                            {!resultadosModulos.length && !resultadosProductos.length && <p>No hay coincidencias en módulos o productos.</p>}
                        </div>}
                    </div>
                </div>
                <div className="admin-topbar-actions">
                    <div className="header-notification-wrap">
                        <button type="button" className="admin-icon-button notification-trigger" aria-label={`Notificaciones${unreadCount ? `, ${unreadCount} sin leer` : ''}`} aria-expanded={notificacionesAbiertas} onClick={onToggleNotificaciones}>
                            <Bell size={18} />{unreadCount > 0 && <span className="nc-badge">{unreadCount}</span>}
                        </button>
                        {notificacionesAbiertas && <NotificationCenter open notificaciones={notificaciones} unreadCount={unreadCount} readCount={readCount} onClose={onCloseNotificaciones} onChange={onChangeNotificaciones} onNavigate={onNotificationNavigate} />}
                    </div>
                    <div className={`admin-profile-menu ${perfilMenuAbierto ? 'is-open' : ''}`} ref={perfilMenuRef}>
                        <button type="button" className="admin-profile-trigger" onClick={onTogglePerfil} aria-haspopup="menu" aria-expanded={perfilMenuAbierto}><UserCircle size={19} /><span>Administrador</span><ChevronDown size={15} /></button>
                        {perfilMenuAbierto && <div className="admin-profile-dropdown" role="menu">
                            <button type="button" role="menuitem" onClick={() => navegar('2fa')}><ShieldCheck size={16} />Configurar Seguridad 2FA</button>
                            <button type="button" role="menuitem" onClick={() => { window.location.assign('/'); }}><Store size={16} />Ir a Tienda Pública</button>
                            <button type="button" role="menuitem" onClick={onLogout}><X size={16} />Cerrar sesión</button>
                        </div>}
                    </div>
                </div>
            </header>
            {resultadosAbiertos && <button type="button" className="admin-search-dismiss" aria-label="Cerrar búsqueda" onClick={() => setResultadosAbiertos(false)} />}
        </>
    );
}
