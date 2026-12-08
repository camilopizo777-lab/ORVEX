import React, { Suspense, lazy, useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Filter, Link2, X } from 'lucide-react';
import {
    cardVariants,
    pageVariants,
} from './motion';
import { Campaign } from './components/OrvexCampaignCarousel';
import { AdminShell } from './components/admin/AdminShell';
const AdminDashboardView = lazy(() => import('./components/admin/AdminDashboardView').then(modulo => ({ default: modulo.AdminDashboardView })));
import { SettingsView } from './components/admin/SettingsView';
import { DispatchView } from './components/admin/DispatchView';
import { TwoFactorView } from './components/admin/TwoFactorView';
import { PricingSettingsView } from './components/admin/PricingSettingsView';
import type { ResumenTienda } from './components/store/StoreOwnerView';
const StoreOwnerView = lazy(() => import('./components/store/StoreOwnerView').then(modulo => ({ default: modulo.StoreOwnerView })));
import { StorefrontShell } from './components/store/StorefrontShell';
import { WorkspacePanels } from './components/common/WorkspacePanels';
import { NotificationCenter } from './components/common/NotificationCenter';
import { CustomizerHost } from './components/customizer/CustomizerHost';
import { StoreOrderTrackingView } from './components/store/StoreOrderTrackingView';
import type { StoreBrandSettings } from './components/store/StoreBrandingPanel';
import type { ResumenCredito, AdminSection, CustomerSection, DatosEntrega, MunicipioDane, Carrier99 } from './types';
import { ReceiptView } from './components/receipt/ReceiptView';
import { StoreCheckoutView } from './components/store/StoreCheckoutView';
import { StoreConfirmationView } from './components/store/StoreConfirmationView';
const CommissionerDashboardView = lazy(() => import('./components/commissioner/CommissionerDashboardView').then(modulo => ({ default: modulo.CommissionerDashboardView })));
import { Footer } from './components/common/Footer';
import { LoginView } from './components/auth/LoginView';
import { AddProductModal } from './components/admin/AddProductModal';
import { InventoryModal } from './components/admin/InventoryModal';
import { Header } from './components/common/Header';
import { CustomerShell } from './components/customer/CustomerShell';
const CustomerDashboardView = lazy(() => import('./components/customer/CustomerDashboardView').then(modulo => ({ default: modulo.CustomerDashboardView })));
const OrdinaryCustomerView = lazy(() => import('./components/customer/OrdinaryCustomerView').then(modulo => ({ default: modulo.OrdinaryCustomerView })));
import type { FilterCategory, FilterPriceMode, FilterSort, FilterState } from './components/AdvancedFilterBar';
import { CategoryGrid } from './components/CategoryGrid';
import { HeroSlider } from './components/HeroSlider';
import { Home } from './components/Home';
import { Navbar } from './components/Navbar';
import type { WholesaleProduct } from './components/ProductGrid';
import type { WompiCheckoutData } from './components/WompiCheckout';
import { LocalPaymentModal, type LocalPaymentData } from './components/LocalPaymentModal';
import { CheckoutSuccessView, type ConfirmacionPago } from './components/checkout/CheckoutSuccessView';
import { AIChatWidget } from './components/common/AIChatWidget';
import { useStore, type StoreFilters } from './store/StoreContext';
import { useCartStorage } from './hooks/useCartStorage';
import { useNotificationsCenter } from './hooks/useNotificationsCenter';
import { useBranding, type BrandSettings } from './store/BrandingContext';
import { coloresB2B } from './utils/brandColor';
import { useConfirm } from './components/common/ConfirmDialog';
import { advancedCategoryMap } from './utils/constants';
import { api, ApiError, apiFetch, mensajeDeError, type RespuestaVerificacion } from './services/api';
import { WompiCheckout, type WompiResultado } from './components/WompiCheckout';
import { MobileB2CAppShell, esModoAppB2C, type PaisApp } from './components/mobile/MobileB2CAppShell';
import { AlliedStoresSection } from './components/store/AlliedStoresSection';
import { ShareStoreLink } from './components/store/ShareStoreLink';
import { MobileStorefrontView } from './components/mobile/MobileStorefrontView';
import { LegalCenterView, type LegalSlug } from './components/legal/LegalCenterView';
import { esSlugTienda, fijarPartnerStore, limpiarPartnerStore } from './utils/partnerStore';
import { redireccionPorTiendaBloqueada, resolverDestinoPorRol } from './utils/routeResolver';
import { limpiarSesionLocal } from './utils/authRouting';
import {
    fijarTiendaBloqueada,
    leerTiendaBloqueada,
    limpiarLockLocalLegacy,
    registrarCierreSesion,
} from './utils/storefrontTenantLock';
import {
    formatearMontoMercado,
    mapearProductoCatalogo,
    mapearRol,
    normalizarTexto,
    recuperarImagenProducto,
} from './utils/format';

import { esRutaDeTiendaPublica, esRolInterno, legalSlugFromPath, slugDeRuta, VISTAS_VALIDAS, type VistaApp } from './router/routes';

import type {
  Producto, CategoriaProducto, Factura, Usuario, TiendaB2B, MetodoPagoConfigurado, InventarioTiendaAdmin, GestionTienda, MetodoPagoDraft, SolicitudB2B, PedidoAdmin, CotizacionCliente, ListaGuardada, DevolucionAdmin, ReceiptSnapshot, DashboardAdmin, ComisionistaAdmin, DashboardComisionista, HistorialInventarioAdmin,
} from './types';

interface PedidoTiendaCliente {
    id: number;
    number: string;
    store_name: string;
    total: number;
    currency: string;
    created_at: string;
    status: string;
    payment_status: string | null;
    tracking_token: string | null;
    tracking_number: string | null;
}
export default function App() {
    const reduceMotion = useReducedMotion() ?? false;
    const tieneSesionLocal = (() => {
        try { return Boolean(localStorage.getItem('orvex_token') || localStorage.getItem('orvex_user')); }
        catch { return false; }
    })();
    const confirmar = useConfirm();
    const raizRef = useRef<HTMLDivElement>(null);
    const { state: storeState, dispatch: storeDispatch } = useStore();
    const { settings: brandSettings, refresh: refreshBranding } = useBranding();
    const [legalSlug, setLegalSlug] = useState<LegalSlug>(() => legalSlugFromPath(window.location.pathname) ?? 'terminos-y-condiciones');
    const [legalOpen, setLegalOpen] = useState<boolean>(() => legalSlugFromPath(window.location.pathname) !== null);
    const [legalReturnPath, setLegalReturnPath] = useState(() => new URLSearchParams(window.location.search).get('app') === 'b2c' ? '/?app=b2c' : '/');
    const [settingsSaving, setSettingsSaving] = useState(false);
    const [settingsMessage, setSettingsMessage] = useState('');
    const [restaurandoSesion, setRestaurandoSesion] = useState(tieneSesionLocal);
    const [listaProductos, setListaProductos] = useState<Producto[]>([]);
    const [categoriasProducto, setCategoriasProducto] = useState<CategoriaProducto[]>([]);
    const [creandoCategoriaAdmin, setCreandoCategoriaAdmin] = useState(false);
    const [errorCategoriaAdmin, setErrorCategoriaAdmin] = useState('');
    const [campaigns, setCampaigns] = useState<Campaign[]>([]);
    const [cargandoCatalogo, setCargandoCatalogo] = useState<boolean>(true);
    const [errorCatalogo, setErrorCatalogo] = useState<string>('');
    const [recargaCatalogo, setRecargaCatalogo] = useState<number>(0);
    
    const [vistaActual, setVistaActualState] = useState<VistaApp>(() => {
        const params = new URLSearchParams(window.location.search);
        if (window.location.pathname === '/admin') return 'admin';
        if (window.location.pathname === '/commissioner/dashboard') return 'comisionista';
        if (window.location.pathname.startsWith('/account')) return 'cliente';
        if (window.location.pathname === '/my-store' || window.location.pathname === '/mi-tienda' || window.location.pathname === '/store-admin') return 'cliente';
        if (params.has('checkout')) return 'store-checkout';
        if (params.get('auth') === 'login') return 'login';
        let saved: string | null = null;
        try { saved = localStorage.getItem('orvex_last_view'); } catch { /* almacenamiento opcional */ }
        const validViews = VISTAS_VALIDAS;
        return params.has('invite') || ['login', 'register'].includes(params.get('auth') ?? '') ? 'login' : validViews.includes(saved as VistaApp) ? saved as VistaApp : 'tienda';
    });
    const sincronizarVistaDesdeUrl = (url: URL): void => {
        const tab = url.searchParams.get('tab');
        if (url.pathname === '/admin') {
            setVistaActualState('admin');
            if (tab && ['dashboard', 'customers', 'commissioners', 'inventory', 'dispatch', 'campaigns', 'payments', '2fa', 'pricing'].includes(tab)) setAdminSection(tab as AdminSection);
        } else if (url.pathname === '/commissioner/dashboard') setVistaActualState('comisionista');
        else if (url.pathname === '/account' || url.pathname.startsWith('/account/')) {
            setVistaActualState('cliente');
            const section = url.pathname.split('/')[2];
            if (section === 'orders') setCustomerSection('orders');
            else if (section === 'quotes') setCustomerSection('quotes');
        }
        else if (url.pathname === '/my-store' || url.pathname === '/mi-tienda' || url.pathname === '/store-admin') setVistaActualState('cliente');
        else if (url.searchParams.get('auth') === 'login') setVistaActualState('login');
        else if (url.searchParams.has('checkout')) setVistaActualState('store-checkout');
        else setVistaActualState('tienda');
        // Si la URL apunta a una tienda pública, cargar SIEMPRE su catálogo/branding.
        const slugUrl = slugDeRuta(url.pathname);
        if (slugUrl && slugUrl !== tiendaB2B?.slug) {
            void cargarTiendaPorSlug(slugUrl);
        } else if (!slugUrl && tiendaB2B) {
            setTiendaB2B(null);
            setSettingsTienda(null);
            void cargarCatalogoGeneral();
        }
        const productId = Number(url.searchParams.get('product'));
        if (url.searchParams.get('product') && Number.isFinite(productId) && productId > 0) {
            const product = listaProductos.find(item => item.id === productId);
            setProductoSeleccionado(product ?? null);
        } else setProductoSeleccionado(null);
        setCarritoAbierto(url.searchParams.get('cart') === '1');
    };
    const setVistaActual: typeof setVistaActualState = next => {
        setVistaActualState(current => {
            const resolved = typeof next === 'function' ? next(current) : next;
            try { localStorage.setItem('orvex_last_view', resolved); } catch { /* almacenamiento opcional */ }
            const url = new URL(window.location.href);
            if (resolved === 'tienda') {
                const slugActual = slugDeRuta(url.pathname);
                if (url.pathname === '/commissioner/dashboard' || url.pathname === '/admin' || url.pathname === '/account' || url.pathname === '/my-store' || url.pathname === '/mi-tienda' || url.pathname === '/store-admin') {
                    url.pathname = slugActual ? `/tienda/${slugActual}` : '/';
                }
                url.searchParams.delete('tab');
            } else if (resolved === 'admin') {
                url.pathname = '/admin';
            } else if (resolved === 'comisionista') {
                url.pathname = '/commissioner/dashboard';
            } else if (resolved === 'cliente') {
                const customerTab = customerSection === 'overview' ? '' : `/${customerSection}`;
                url.pathname = `/account${customerTab}`;
            } else if (resolved === 'store-owner') {
                url.pathname = '/my-store';
            } else if (resolved === 'login') {
                url.pathname = '/'; url.searchParams.set('auth', 'login');
            } else if ((resolved as VistaApp) === 'tienda' && ['/admin', '/account', '/commissioner/dashboard', '/my-store', '/proveedor', '/vendedor'].includes(url.pathname)) {
                url.pathname = '/';
            } else if (resolved === 'store-checkout') {
                url.searchParams.set('checkout', '1');
            } else if (resolved === 'store-confirmation') {
                url.searchParams.set('order', 'confirmed');
            } else if (['proveedor', 'vendedor'].includes(resolved)) {
                url.pathname = `/${resolved}`;
            }
            if (productoSeleccionado) url.searchParams.set('product', String(productoSeleccionado.id));
            else url.searchParams.delete('product');
            if (carritoAbierto) url.searchParams.set('cart', '1');
            else url.searchParams.delete('cart');
            if (resolved === 'store-checkout' || resolved === 'store-confirmation') url.searchParams.delete('checkout');
            if ((resolved as VistaApp) !== 'login') url.searchParams.delete('auth');
            if (resolved === 'admin') url.searchParams.set('tab', adminSection);
            window.history.pushState({ orvexView: resolved, adminSection: resolved === 'admin' ? adminSection : undefined }, '', `${url.pathname}${url.search}${url.hash}`);
            return resolved;
        });
    };
    const abrirFichaProducto = (producto: Producto) => {
        setProductoSeleccionado(producto);
        const url = new URL(window.location.href);
        url.searchParams.set('product', String(producto.id));
        window.history.pushState({ ...window.history.state, productId: producto.id }, '', `${url.pathname}${url.search}${url.hash}`);
    };
    const abrirCarrito = () => {
        setCarritoAbierto(true);
        const url = new URL(window.location.href);
        url.searchParams.set('cart', '1');
        window.history.pushState({ ...window.history.state, cartOpen: true }, '', `${url.pathname}${url.search}${url.hash}`);
    };
    const cerrarFichaProducto = () => {
        setProductoSeleccionado(null);
        if (new URLSearchParams(window.location.search).has('product')) window.history.back();
    };
    const cerrarCarrito = () => {
        setCarritoAbierto(false);
        if (new URLSearchParams(window.location.search).has('cart')) window.history.back();
    };
    const abrirCrearProducto = () => {
        if (vistaActual !== 'admin' || adminSection !== 'inventory') {
            setAdminSection('inventory');
            setVistaActual('admin');
            window.setTimeout(() => {
                const url = new URL('/admin?tab=inventory&create=product', window.location.origin);
                window.history.replaceState({ orvexView: 'admin', adminSection: 'inventory' }, '', `${url.pathname}${url.search}`);
            }, 0);
        }
        setMostrarModalAgregarProd(true);
        window.setTimeout(() => document.getElementById('admin-section-inventory')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
    };
    const abrirNuevaCampana = () => {
        navegarPanelAdmin('campaigns');
        setCampaignDraft({ status: 'draft', destination_type: 'category', position: campaignAdminList.length, button_text: 'Explorar' });
        setCampaignImageFile(null);
        window.setTimeout(() => {
            document.querySelector('.campaign-admin-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            document.querySelector<HTMLInputElement>('.campaign-admin-form input[placeholder="Título del banner"]')?.focus({ preventScroll: true });
        }, 80);
    };
    useEffect(() => {
        const handlePopState = () => {
            setSlugComisionistaActual(slugDeRuta(window.location.pathname));
            sincronizarVistaDesdeUrl(new URL(window.location.href));
        };
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);
    const [comisionistaAsignado, setComisionistaAsignado] = useState<{
        id: number;
        name: string;
        code: string;
        ref_code: string;
        commission_rate: number;
        store_name: string;
    } | null>(null);
    const [comisionistasOrvex, setComisionistasOrvex] = useState<Array<{ id: number; name: string; ref_code: string }>>([]);
    const [slugComisionistaActual, setSlugComisionistaActual] = useState<string | null>(() => slugDeRuta(window.location.pathname));
    const [refCode, setRefCode] = useState<string | null>(() => {
        const params = new URLSearchParams(window.location.search);
        return (params.get('ref') ?? sessionStorage.getItem('orvex_ref_code') ?? localStorage.getItem('orvex_ref_code') ?? '').trim().toUpperCase() || null;
    });
    const [codigoComisionistaIngresado, setCodigoComisionistaIngresado] = useState(() => {
        const params = new URLSearchParams(window.location.search);
        return (params.get('ref') ?? sessionStorage.getItem('orvex_ref_code') ?? localStorage.getItem('orvex_ref_code') ?? '').trim().toUpperCase();
    });

    useEffect(() => {
        const storeSlug = slugDeRuta(window.location.pathname);
        const query = new URLSearchParams();
        if (storeSlug) query.set('store_slug', storeSlug);
        const queryString = query.toString();
        apiFetch(`/api/public/commissioner${queryString ? `?${queryString}` : ''}`, {
            headers: { Accept: 'application/json' },
        })
            .then(async response => {
                if (!response.ok) throw new Error('No fue posible consultar el asesor de esta tienda.');
                const data = await response.json() as { commissioner: typeof comisionistaAsignado; commissioners?: Array<{ id: number; name: string; ref_code: string; code?: string; store_name?: string; commission_rate?: number }> };
                const assignedRaw = data.commissioner;
                // Normalizar `code` (endpoint de tienda) a `ref_code` (usado por el widget/checkout).
                const assigned = assignedRaw
                    ? { ...assignedRaw, ref_code: (assignedRaw.ref_code || assignedRaw.code || '').toUpperCase() }
                    : null;
                const commissioners = (data.commissioners ?? (assigned ? [{ id: assigned.id, name: assigned.name, ref_code: assigned.ref_code }] : [])) as Array<{ id: number; name: string; ref_code: string }>;
                setComisionistasOrvex(commissioners);
                setComisionistaAsignado(assigned);
                const requestedRef = new URLSearchParams(window.location.search).get('ref')?.trim().toUpperCase()
                    || sessionStorage.getItem('orvex_ref_code')?.trim().toUpperCase()
                    || localStorage.getItem('orvex_ref_code')?.trim().toUpperCase();
                if (requestedRef) {
                    setRefCode(requestedRef);
                    setCodigoComisionistaIngresado(requestedRef);
                } else if (assigned) {
                    const code = assigned.ref_code.toUpperCase();
                    setRefCode(code);
                    setCodigoComisionistaIngresado(code);
                }
            })
            .catch(error => {
                console.error('Error consultando el comisionista asignado:', error);
                setComisionistaAsignado(null);
                setComisionistasOrvex([]);
            });
    }, [slugComisionistaActual]);

    /** Modo App Móvil B2C: TWA/WebView o ?app=b2c (persistido en sesión para pruebas). */
    const [modoApp, setModoApp] = useState<boolean>(() => esModoAppB2C());
    /** Candado B2C: se activa si la sesión restaurada pertenece a admin/B2B. */
    const [bloqueoApp, setBloqueoApp] = useState(false);
    const [pedidosAppAbiertos, setPedidosAppAbiertos] = useState(false);
    const [pedidosApp, setPedidosApp] = useState<PedidoAdmin[]>([]);
    /** Vista desde la que se abrió el configurador, para volver sin perder el contexto. */
    const [origenCustomizer, setOrigenCustomizer] = useState<'tienda' | 'store-owner' | 'cliente'>('tienda');

    const abrirCustomizer = (origen: 'tienda' | 'store-owner' | 'cliente' = 'tienda') => {
        setOrigenCustomizer(origen);
        setVistaActual('customizer');
    };
    const [productoSeleccionado, setProductoSeleccionado] = useState<Producto | null>(null);
    const [carritoAbierto, setCarritoAbierto] = useState<boolean>(false);
    /** Carrito persistido: sobrevive a recargas y al inicio de sesión. */
    const { carrito, setCarrito, carritoScope, setCarritoScope } = useCartStorage();
    const busqueda = storeState.filters.search;
    const patchFilters = (patch: Partial<StoreFilters>) => storeDispatch({ type: 'patch-filters', patch });
    const setBusqueda = (value: string) => patchFilters({ search: value });
    const [buscadorEnfocado, setBuscadorEnfocado] = useState(false);
    const categoriaFiltro = storeState.filters.category === 'Todas' ? 'Todas' : advancedCategoryMap[storeState.filters.category];
    const marcaFiltro = storeState.filters.brand;
    const colorFiltro = storeState.filters.color;
    const favoritos = storeState.favorites;
    const setCategoriaFiltro = (value: string) => {
        const category = (Object.keys(advancedCategoryMap) as FilterCategory[]).find(key => advancedCategoryMap[key] === value) ?? 'Todas';
        patchFilters({ category });
    };
    const setMarcaFiltro = (value: string) => patchFilters({ brand: value });
    const setFavoritos = (value: number[] | ((current: number[]) => number[])) => {
        const next = typeof value === 'function' ? value(storeState.favorites) : value;
        const current = new Set(storeState.favorites);
        const productId = next.find(id => !current.has(id)) ?? storeState.favorites.find(id => !next.includes(id));
        if (productId !== undefined) storeDispatch({ type: 'toggle-favorite', productId });
    };
    const [filtrosMovilesAbiertos, setFiltrosMovilesAbiertos] = useState(false);

    const [precioMin, setPrecioMin] = useState<number>(0);
    const [precioMax, setPrecioMax] = useState<number>(15000000);
    const [soloDisponibles, setSoloDisponibles] = useState<boolean>(false);
    const ordenamiento: string = storeState.filters.sort;
    const modalidadFiltro = storeState.filters.priceMode;
    const setOrdenamiento = (value: string) => patchFilters({ sort: value as FilterSort });
    const setModalidadFiltro = (value: FilterPriceMode) => patchFilters({ priceMode: value });

    const [paisSeleccionado, setPaisSeleccionado] = useState<'Colombia' | 'Venezuela' | 'Ecuador' | 'Panamá'>(() => {
        try {
            const guardado = localStorage.getItem('orvex_pais');
            if (guardado === 'Venezuela' || guardado === 'Ecuador' || guardado === 'Panamá' || guardado === 'Colombia') {
                return guardado;
            }
        } catch { /* almacenamiento no disponible */ }
        return 'Colombia'; // CO · COP por defecto en la portada.
    });
    const [mensajeAutenticacion, setMensajeAutenticacion] = useState('');
    const [usuarioAutenticado, setUsuarioAutenticado] = useState<Usuario | null>(null);

    useLayoutEffect(() => {
        limpiarLockLocalLegacy();
        const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
        const tenantPath = pathname.match(/^\/tienda\/([a-z0-9][a-z0-9-]{2,63})$/i);
        if (tenantPath && !leerTiendaBloqueada()) {
            fijarTiendaBloqueada(tenantPath[1]);
        }
        const destinoTenant = redireccionPorTiendaBloqueada(pathname, leerTiendaBloqueada());
        if (destinoTenant) window.location.replace(destinoTenant);
    }, []);

    useEffect(() => {
        const manejarSesionExpirada = (event: Event) => {
            const mensaje = (event as CustomEvent<{ message?: string }>).detail?.message
                ?? 'Tu sesión ha expirado. Inicia sesión nuevamente.';
            try {
                localStorage.removeItem('orvex_tienda_id');
                limpiarSesionLocal();
            } catch { /* almacenamiento opcional */ }
            setUsuarioAutenticado(null);
            setMensajeAutenticacion(mensaje);
            setVistaActualState('tienda');
            window.history.replaceState(null, '', '/');
        };
        window.addEventListener('orvex:session-expired', manejarSesionExpirada);
        return () => window.removeEventListener('orvex:session-expired', manejarSesionExpirada);
    }, []);

    useEffect(() => {
        const privadas = ['/admin', '/mi-tienda', '/my-store', '/store-admin', '/mayorista', '/comisionista', '/commissioner/dashboard', '/cuenta', '/account'];
        const rutaPrivada = privadas.some(path => window.location.pathname === path || window.location.pathname.startsWith(`${path}/`));
        if (!restaurandoSesion && !usuarioAutenticado && rutaPrivada) {
            limpiarSesionLocal();
            setUsuarioAutenticado(null);
            setVistaActualState('tienda');
            window.history.replaceState(null, '', '/');
        }
    }, [restaurandoSesion, usuarioAutenticado]);

    useEffect(() => {
        if (!usuarioAutenticado) return;
        try {
            if (usuarioAutenticado.rol === 'Comisionista') {
                localStorage.removeItem('orvex_cart_checkout_pending');
                return;
            }
            if (localStorage.getItem('orvex_cart_checkout_pending') !== '1') return;
            const guardado = localStorage.getItem('orvex_cart');
            const tieneItems = !!guardado && Array.isArray((JSON.parse(guardado) as { items?: unknown[] }).items)
                && ((JSON.parse(guardado) as { items?: unknown[] }).items?.length ?? 0) > 0;
            if (!tieneItems && carrito.length === 0) return;
            localStorage.removeItem('orvex_cart_checkout_pending');
            setVistaActual('tienda');
            setCarritoAbierto(true);
        } catch {
            // Sin persistencia no se restaura el flujo pendiente.
        }
    }, [usuarioAutenticado, carrito.length]);

    const [mostrarModalAgregarProd, setMostrarModalAgregarProd] = useState(false);
    const [nuevoProdNombre, setNuevoProdNombre] = useState('');
    const [nuevoProdReferencia, setNuevoProdReferencia] = useState('');
    const [nuevoProdCat, setNuevoProdCat] = useState('Electrodomésticos');
    const [nuevoProdPrecio, setNuevoProdPrecio] = useState('');
    const [nuevoProdPreciosPais, setNuevoProdPreciosPais] = useState({
        Venezuela: '',
        Ecuador: '',
        Panamá: '',
    });
    const [nuevoProdStock, setNuevoProdStock] = useState('');
    const [nuevoProdImg, setNuevoProdImg] = useState('');
    const [nuevoProdImgFile, setNuevoProdImgFile] = useState<File | null>(null);
    const [nuevoProdImgPreview, setNuevoProdImgPreview] = useState('');
    const [publicandoProducto, setPublicandoProducto] = useState(false);
    const [nuevoProdDesc, setNuevoProdDesc] = useState('');
    const [nuevoProdGarantia, setNuevoProdGarantia] = useState('');
    const [nuevoProdOrigen, setNuevoProdOrigen] = useState('');

    const [historialVentas] = useState<Factura[]>([]);
    const [tiendaB2B, setTiendaB2B] = useState<TiendaB2B | null>(null);
    const [solicitudesB2B, setSolicitudesB2B] = useState<SolicitudB2B[]>([]);
    const [mensajeAdmin, setMensajeAdmin] = useState('');
    const [dashboardAdmin, setDashboardAdmin] = useState<DashboardAdmin | null>(null);
    const [campaignAdminList, setCampaignAdminList] = useState<Campaign[]>([]);
    const [campaignDraft, setCampaignDraft] = useState<Partial<Campaign> & { internal_name?: string; status?: string; position?: number; destination_type?: 'category' | 'url'; product_category_id?: number | null; starts_at?: string | null; ends_at?: string | null }>({ status: 'draft', destination_type: 'category', position: 0, button_text: 'Explorar' });
    const [campaignImageFile, setCampaignImageFile] = useState<File | null>(null);
    const [campaignSaving, setCampaignSaving] = useState(false);
    const [campaignMessage, setCampaignMessage] = useState('');
    const [campaignError, setCampaignError] = useState('');
    const [mensajePedido, setMensajePedido] = useState('');
    const [pedidoConfirmado, setPedidoConfirmado] = useState('');
    const [pedidoEnviando, setPedidoEnviando] = useState(false);
    const [requiereLoginPedido, setRequiereLoginPedido] = useState(false);
    const [wompiCheckout, setWompiCheckout] = useState<WompiCheckoutData | null>(null);
    const [wompiOrderId, setWompiOrderId] = useState<number | null>(null);
    const [wompiAviso, setWompiAviso] = useState('');
    const wompiAvisoTimerRef = useRef<number | null>(null);
    const [localPayment, setLocalPayment] = useState<LocalPaymentData | null>(null);
    const [confirmacionPago, setConfirmacionPago] = useState<ConfirmacionPago | null>(null);

    const abrirConfirmacionPago = async (orderId: number, numero: string, transaccion: string, monto: number, moneda: string) => {
        let eta: string | null = null;
        try {
            const respuesta = await apiFetch(`/api/orders/${orderId}/tracking`, { headers: { Accept: 'application/json' } });
            if (respuesta.ok) {
                const datos: unknown = await respuesta.json();
                if (datos && typeof datos === 'object' && 'estimated_arrival' in datos) {
                    const valor = (datos as { estimated_arrival?: string | null }).estimated_arrival;
                    eta = valor ?? null;
                }
            }
        } catch { /* el ETA es opcional */ }
        setConfirmacionPago({
            orderId,
            numeroPedido: numero,
            transaccionId: transaccion,
            codigoRastreo: transaccion || numero,
            estimatedArrival: eta,
            monto,
            moneda,
        });
    };
    const [pedidoReciboAdminId, setPedidoReciboAdminId] = useState<number | null>(null);
    const [pedidosCliente, setPedidosCliente] = useState<PedidoAdmin[]>([]);
    const [pedidosTiendaCliente, setPedidosTiendaCliente] = useState<PedidoTiendaCliente[]>([]);
    const [creditoB2B, setCreditoB2B] = useState<ResumenCredito | null>(null);
    const [cargandoPedidosCliente, setCargandoPedidosCliente] = useState(false);
    const [errorPedidosCliente, setErrorPedidosCliente] = useState('');
    const [cotizacionesCliente, setCotizacionesCliente] = useState<CotizacionCliente[]>([]);
    const [cotizacionesAdmin, setCotizacionesAdmin] = useState<CotizacionCliente[]>([]);
    const [preciosCotizacionesAdmin, setPreciosCotizacionesAdmin] = useState<Record<number, Record<string, string>>>({});
    const [guardandoCotizacionAdmin, setGuardandoCotizacionAdmin] = useState<number | null>(null);
    const [cargandoCotizaciones, setCargandoCotizaciones] = useState(false);
    const [errorCotizaciones, setErrorCotizaciones] = useState('');
    const [cotizacionEnviando, setCotizacionEnviando] = useState(false);
    const [listasGuardadas, setListasGuardadas] = useState<ListaGuardada[]>([]);
    const {
        notificaciones,
        unreadNotificaciones,
        readNotificaciones,
        notificacionesAbiertas,
        setNotificaciones,
        setUnreadNotificaciones,
        setReadNotificaciones,
        setNotificacionesAbiertas,
    } = useNotificationsCenter(Boolean(usuarioAutenticado));
    const [adminDrawerOpen, setAdminDrawerOpen] = useState(false);
    const [perfilMenuAbierto, setPerfilMenuAbierto] = useState(false);
    const perfilMenuRef = useRef<HTMLDivElement>(null);
    const [adminSection, setAdminSection] = useState<AdminSection>('dashboard');
    const [customerDrawerOpen, setCustomerDrawerOpen] = useState(false);
    const [customerSection, setCustomerSection] = useState<CustomerSection>('overview');
    const [devolucionesAdmin, setDevolucionesAdmin] = useState<DevolucionAdmin[]>([]);
    const [devolucionActualizando, setDevolucionActualizando] = useState<number | null>(null);
    const [reciboActivo, setReciboActivo] = useState<ReceiptSnapshot | null>(null);
    const [cargandoRecibo, setCargandoRecibo] = useState(false);
    const [errorRecibo, setErrorRecibo] = useState('');
    const [ordenProcesandose, setOrdenProcesandose] = useState<number | null>(null);
    const [filtroInventario, setFiltroInventario] = useState('');
    const [productoAdminActivo, setProductoAdminActivo] = useState<DashboardAdmin['inventory'][number] | null>(null);
    const [cantidadRestock, setCantidadRestock] = useState('');
    const [motivoRestock, setMotivoRestock] = useState('');
    const [preciosAdmin, setPreciosAdmin] = useState({ COP: '', Venezuela: '', Ecuador: '', Panamá: '' });
    const [confirmarProductoReal, setConfirmarProductoReal] = useState(false);
    const [historialInventarioAdmin, setHistorialInventarioAdmin] = useState<HistorialInventarioAdmin | null>(null);
    const [guardandoInventarioAdmin, setGuardandoInventarioAdmin] = useState(false);
    const [imagenProductoSubiendoId, setImagenProductoSubiendoId] = useState<number | null>(null);
    const [mensajeImagenTienda, setMensajeImagenTienda] = useState('');
    const [metodosPago, setMetodosPago] = useState<MetodoPagoConfigurado[]>([]);
    const [metodoPagoSeleccionadoId, setMetodoPagoSeleccionadoId] = useState<number | null>(null);
    const [ciudadEntrega, setCiudadEntrega] = useState('');
    const [datosEntrega, setDatosEntrega] = useState<DatosEntrega>({
        recipient: '', phone: '', department: '', city: '', address: '', notes: '', dane_code: '',
    });
    const [municipios99, setMunicipios99] = useState<MunicipioDane[]>([]);
    const [carriers99, setCarriers99] = useState<Carrier99[]>([]);
    const [carrier99, setCarrier99] = useState<{ code: string; quoteId: string } | null>(null);
    const [shippingCostCents, setShippingCostCents] = useState(0);
    const [cotizandoEnvio, setCotizandoEnvio] = useState(false);
    const [errorEnvio99, setErrorEnvio99] = useState('');
    const [datosComprador, setDatosComprador] = useState({
        name: '',
        email: '',
        phone: '',
        line1: '',
        line2: '',
        city: '',
        region: '',
        postal_code: '',
    });
    const [mensajePedidoTienda, setMensajePedidoTienda] = useState('');
    const [pedidoTiendaConfirmado, setPedidoTiendaConfirmado] = useState<{ number: string; trackingToken?: string | null; paymentInstructions: string; destinationCity?: string | null; estimatedArrival?: string | null; destination?: { lat: number; lng: number; etiqueta: string }; origin?: { lat: number; lng: number; etiqueta: string } } | null>(null);
    const [tokenSeguimientoB2C, setTokenSeguimientoB2C] = useState<string | null>(null);
    const [pedidoTiendaEnviando, setPedidoTiendaEnviando] = useState(false);
    const [gestionTienda, setGestionTienda] = useState<GestionTienda | null>(null);
    const [settingsTienda, setSettingsTienda] = useState<StoreBrandSettings | null>(null);
    const [campañasTienda, setCampañasTienda] = useState<Campaign[]>([]);
    const [campañaTiendaDraft, setCampañaTiendaDraft] = useState<Partial<Campaign>>({ status: 'draft', position: 0, button_text: 'Explorar', destination_type: 'category' });
    const [campañaTiendaImagen, setCampañaTiendaImagen] = useState<File | null>(null);
    const [campañaTiendaMensaje, setCampañaTiendaMensaje] = useState('');
    const [resumenTienda, setResumenTienda] = useState<ResumenTienda | null>(null);
    const [cargandoGestionTienda, setCargandoGestionTienda] = useState(false);
    const [mensajeGestionTienda, setMensajeGestionTienda] = useState('');
    const [preciosTiendaDraft, setPreciosTiendaDraft] = useState<Record<number, Record<string, string>>>({});
    const [nuevoMetodoPago, setNuevoMetodoPago] = useState<MetodoPagoDraft>({
        country: 'Colombia',
        method: 'bank_transfer',
        label: '',
        instructions: '',
        enabled: true,
    });
    const [guardandoMetodosPago, setGuardandoMetodosPago] = useState(false);
    const [metodosPagoOrvex, setMetodosPagoOrvex] = useState<MetodoPagoConfigurado[]>([]);
    const [mensajeMetodosPagoOrvex, setMensajeMetodosPagoOrvex] = useState('');
    const [commissionersAdmin, setCommissionersAdmin] = useState<ComisionistaAdmin[]>([]);
    const [commissionerNameDraft, setCommissionerNameDraft] = useState('');
    const [commissionerEmailDraft, setCommissionerEmailDraft] = useState('');
    const [commissionerDocumentDraft, setCommissionerDocumentDraft] = useState('');
    const [commissionerCredential, setCommissionerCredential] = useState<{ name: string; email: string; storeUrl: string } | null>(null);
    const [commissionerAdminMessage, setCommissionerAdminMessage] = useState('');
    const [savingCommissioner, setSavingCommissioner] = useState(false);
    const [commissionerDashboard, setCommissionerDashboard] = useState<DashboardComisionista | null>(null);
    const [commissionerDashboardError, setCommissionerDashboardError] = useState('');
    const [commissionerCurrentPassword, setCommissionerCurrentPassword] = useState('');
    const [commissionerNewPassword, setCommissionerNewPassword] = useState('');
    const [commissionerNewPasswordConfirmation, setCommissionerNewPasswordConfirmation] = useState('');
    const [commissionerPasswordError, setCommissionerPasswordError] = useState('');
    const [commissionerPasswordSaving, setCommissionerPasswordSaving] = useState(false);

    useEffect(() => {
        const alPagoNoCompletado = (): void => {
            setWompiAviso("Pago no completado · Tu pedido quedó guardado en 'Mis Compras' como Pendiente de pago.");
            if (wompiAvisoTimerRef.current !== null) window.clearTimeout(wompiAvisoTimerRef.current);
            wompiAvisoTimerRef.current = window.setTimeout(() => setWompiAviso(''), 8000);
        };
        window.addEventListener('orvex:wompi-pago-no-completado', alPagoNoCompletado);
        return () => {
            window.removeEventListener('orvex:wompi-pago-no-completado', alPagoNoCompletado);
            if (wompiAvisoTimerRef.current !== null) window.clearTimeout(wompiAvisoTimerRef.current);
        };
    }, []);

    useEffect(() => {
        if (!nuevoProdImgPreview) return;
        return () => URL.revokeObjectURL(nuevoProdImgPreview);
    }, [nuevoProdImgPreview]);

    // Branding aislado: se aplica SOLO al nodo de la storefront B2B para no
    // contaminar el resto de la app. Colores saneados + contraste automático.
    useEffect(() => {
        const nodo = raizRef.current;
        if (!nodo) return;
        if (tiendaB2B && settingsTienda && vistaActual === 'tienda') {
            const colores = coloresB2B(settingsTienda.primary_color, settingsTienda.accent_color);
            nodo.style.setProperty('--tienda-primary', colores.primary);
            nodo.style.setProperty('--tienda-accent', colores.accent);
            nodo.style.setProperty('--orvex-gold', colores.primary);
            nodo.style.setProperty('--orvex-gold-bright', colores.accent);
            nodo.style.setProperty('--orvex-gold-fg', colores.foreground);
        } else {
            for (const variable of ['--tienda-primary', '--tienda-accent', '--orvex-gold', '--orvex-gold-bright', '--orvex-gold-fg']) {
                nodo.style.removeProperty(variable);
            }
        }
    }, [tiendaB2B, settingsTienda, vistaActual]);

    useEffect(() => {
        const cerrarConEscape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            setProductoSeleccionado(null);
            setCarritoAbierto(false);
            setFiltrosMovilesAbiertos(false);
            setBuscadorEnfocado(false);
            setPerfilMenuAbierto(false);
        };
        window.addEventListener('keydown', cerrarConEscape);
        return () => window.removeEventListener('keydown', cerrarConEscape);
    }, []);

    useEffect(() => {
        if (!perfilMenuAbierto) return;
        const cerrarAlHacerClicFuera = (event: PointerEvent) => {
            if (!perfilMenuRef.current?.contains(event.target as Node)) {
                setPerfilMenuAbierto(false);
            }
        };
        document.addEventListener('pointerdown', cerrarAlHacerClicFuera);
        return () => document.removeEventListener('pointerdown', cerrarAlHacerClicFuera);
    }, [perfilMenuAbierto]);

    useEffect(() => {
        const overlayOpen = Boolean(productoSeleccionado || carritoAbierto || mostrarModalAgregarProd || productoAdminActivo);
        if (!overlayOpen) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [productoSeleccionado, carritoAbierto, mostrarModalAgregarProd, productoAdminActivo]);

    const cargarCatalogoPorSlug = useCallback(async (slug: string | null) => {
        setCargandoCatalogo(true);
        setErrorCatalogo('');
        try {

            setCargandoCatalogo(true);
            setErrorCatalogo('');
            try {
                const response = await apiFetch(slug
                    ? `/api/stores/${encodeURIComponent(slug)}`
                    : '/api/products');
                if (response.ok) {
                    const data = await response.json();
                    setCategoriasProducto(data.categories ?? []);
                    setMetodosPago(data.payment_methods ?? []);
                    if (slug) {
                        setTiendaB2B(data.store);
                        const slugTiendaConfirmado = data.store?.slug;
                        if (
                            typeof slugTiendaConfirmado === 'string'
                            && esSlugTienda(slugTiendaConfirmado)
                            && slugTiendaConfirmado.toLowerCase() === slug.toLowerCase()
                        ) {
                            fijarTiendaBloqueada(slugTiendaConfirmado);
                        }
                        const paisTienda = data.store?.country;
                        if (paisTienda && ['Colombia', 'Venezuela', 'Ecuador', 'Panamá'].includes(paisTienda)) {
                            cambiarPais(paisTienda as 'Colombia' | 'Venezuela' | 'Ecuador' | 'Panamá');
                        }
                        setListaProductos(data.products.map(mapearProductoCatalogo));
                        apiFetch(`/api/stores/${encodeURIComponent(slug)}/settings`)
                            .then(async r => r.ok ? r.json() : null)
                            .then(config => { if (config) setSettingsTienda(config); })
                            .catch(() => undefined);
                        apiFetch(`/api/stores/${encodeURIComponent(slug)}/campaigns`)
                            .then(async r => r.ok ? r.json() : null)
                            .then(dataCampañas => { if (dataCampañas) setCampañasTienda(dataCampañas.campaigns ?? []); })
                            .catch(() => undefined);
                    } else {
                        setListaProductos(data.products.map(mapearProductoCatalogo));
                    }
                } else if (slug) {
                    setTiendaB2B(null);
                    setErrorCatalogo(response.status === 404
                        ? 'La tienda que buscas no existe o no está activa.'
                        : 'No pudimos cargar esta tienda. Intenta nuevamente en unos minutos.');
                } else {
                    setErrorCatalogo('No pudimos cargar el catálogo. Intenta nuevamente en unos minutos.');
                }
            } catch (error) {
                console.error("Error conectando al catálogo:", error);
                setErrorCatalogo('No pudimos conectar con ORVEX. Revisa tu conexión e intenta de nuevo.');
            } finally {
                setCargandoCatalogo(false);
            }
        } finally {
            setCargandoCatalogo(false);
        }
    }, []);
    const cargarTiendaPorSlug = useCallback(async (slug: string) => { await cargarCatalogoPorSlug(slug); }, [cargarCatalogoPorSlug]);
    const abrirTiendaPublica = useCallback((slug: string) => {
        window.history.pushState({ orvexView: 'tienda' }, '', `/tienda/${encodeURIComponent(slug)}`);
        setVistaActualState('tienda');
        void cargarTiendaPorSlug(slug);
    }, [cargarTiendaPorSlug]);
    const cargarCatalogoGeneral = useCallback(async () => { await cargarCatalogoPorSlug(null); }, [cargarCatalogoPorSlug]);

    useEffect(() => {
        const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
        const storeSlug = slugDeRuta(pathname);
        void cargarCatalogoPorSlug(storeSlug);

        // Las campañas globales solo aplican al catálogo central; la storefront usa las suyas.
        if (!storeSlug) {
            apiFetch('/api/campaigns', { headers: { Accept: 'application/json' } })
                .then(async response => {
                    if (!response.ok) throw new Error('No fue posible cargar campañas.');
                    const data = await response.json();
                    setCampaigns(data.campaigns ?? []);
                })
                .catch(error => console.error('Error cargando campañas publicadas:', error));
        }
        apiFetch('/api/auth/me', { headers: { Accept: 'application/json' } })
                .then(async response => {
                    if (response.status === 401) {
                        localStorage.removeItem('orvex_token');
                        localStorage.removeItem('orvex_tienda_id');
                        localStorage.removeItem('orvex_user');
                        localStorage.removeItem('orvex_last_view');
                        const destinoTenant = redireccionPorTiendaBloqueada(pathname, leerTiendaBloqueada());
                        if (destinoTenant) {
                            window.location.replace(destinoTenant);
                            return;
                        }
                        return;
                    }
                    if (!response.ok) return;

                    const { user, redirect_to: redirectTo } = await response.json();
                    const rol = mapearRol(user.role);
                    if (modoApp && !['Cliente', 'Cliente Ordinario'].includes(rol)) {
                        setBloqueoApp(true);
                        setUsuarioAutenticado(null);
                        return;
                    }
                    const tiendaComisionista = user.commissioner_store
                        ? { name: user.commissioner_store.name, slug: user.commissioner_store.slug, url: user.commissioner_store.url }
                        : null;
                    const usuarioObj = {
                        nombre: user.name,
                        rol,
                        idCorporativo: `ID-${user.id}`,
                        email: user.email,
                        tienda: user.store ? { name: user.store.name, slug: user.store.slug, url: user.store.url } : null,
                        tiendaComisionista,
                        debeCambiarPassword: Boolean(user.must_change_password),
                        referred_store_slug: user.referred_store_slug ?? null,
                        approval_status: user.approval_status,
                    };
                    const currentStoreSlug = slugDeRuta(pathname);
                    const esRutaPanelComisionista = pathname === '/commissioner/dashboard';
                    const esRutaProtegidaComisionista = /^\/(?:account|orders|quotes|saved-lists|my-store|stores)(?:\/|$)/.test(pathname);
                    if (rol === 'Comisionista' && tiendaComisionista?.slug && currentStoreSlug !== tiendaComisionista.slug && pathname !== '/' && !esRutaPanelComisionista && !esRutaProtegidaComisionista) {
                        localStorage.removeItem('orvex_token');
                        setMensajeAutenticacion(`Esta cuenta solo puede iniciar sesión desde su tienda asignada: ${tiendaComisionista.url}`);
                        setVistaActual('login');
                        return;
                    }
                    const rutaParaResolver = rol === 'Cliente'
                        && pathname === '/'
                        && window.location.hash.toLowerCase() === '#tiendas-oficiales'
                        ? '/stores'
                        : pathname;
                    const destino = resolverDestinoPorRol(usuarioObj, rutaParaResolver, modoApp, redirectTo);
                    // Las rutas de tenant solo se permiten al comisionista o mayorista
                    // en su tienda asignada; otros destinos de subtienda no se autoabren.
                    const esRutaComisionista = rol === 'Comisionista'
                        && typeof destino.redirect === 'string'
                        && destino.redirect === (usuarioObj.tiendaComisionista?.url ?? '');
                    const esTiendaPropiaMayorista = rol === 'Cliente'
                        && Boolean(usuarioObj.tienda?.slug)
                        && destino.redirect === `/${encodeURIComponent(usuarioObj.tienda?.slug ?? '')}`;
                    const esDestinoSubtienda = typeof destino.redirect === 'string'
                        && /^\/(?:tienda\/)?[^/?#]+/.test(destino.redirect)
                        && !['/admin', '/comisionista', '/commissioner/dashboard', '/proveedor', '/vendedor'].includes(destino.redirect.split('?')[0])
                        && ! esRutaComisionista;
                    const redirigirPanelGlobal = destino.redirect === '/commissioner/dashboard'
                        && window.location.pathname !== '/commissioner/dashboard';
                    if (
                        destino.redirect
                        && (!esDestinoSubtienda || esRutaComisionista || esTiendaPropiaMayorista)
                        && (pathname !== '/' || redirigirPanelGlobal || rutaParaResolver !== pathname)
                    ) {
                        localStorage.removeItem('orvex_tienda_id');
                        window.location.replace(destino.redirect);
                        return;
                    }

                    setUsuarioAutenticado(usuarioObj);
                    try { localStorage.setItem('orvex_user', JSON.stringify(usuarioObj)); } catch { /* Persistencia opcional */ }
                    // El comprador B2C siempre queda en el catálogo ORVEX: no
                    // se fija partner lock aunque el backend informe tienda referida.
                    if (rol !== 'Cliente' && rol !== 'Cliente Ordinario'
                        && user.referred_store_slug && esSlugTienda(user.referred_store_slug)) {
                        fijarPartnerStore(user.referred_store_slug);
                    }
                    localStorage.removeItem('orvex_tienda_id');
                    let savedView: string | null = null;
                    try { savedView = localStorage.getItem('orvex_last_view'); } catch { /* Persistencia opcional */ }
                    const esRutaTiendaPublica = esRutaDeTiendaPublica(pathname);
                    const rutaExplícita = esRutaTiendaPublica || pathname === '/admin' || pathname === '/commissioner/dashboard' || pathname.startsWith('/account') || pathname === '/my-store'
                        || new URLSearchParams(window.location.search).has('checkout') || new URLSearchParams(window.location.search).get('auth') === 'login';
                    const restoredView = esRutaTiendaPublica ? 'tienda' : rutaExplícita ? destino.vista
                        : rol === 'Administrador' ? 'admin'
                            : rol === 'Comisionista' ? (usuarioObj.debeCambiarPassword ? 'commissioner-password' : 'comisionista')
                                : ['Cliente', 'Cliente Ordinario'].includes(rol) ? (savedView === 'store-owner' && usuarioObj.tienda ? 'store-owner' : 'cliente')
                                : savedView === 'store-owner' && usuarioObj.tienda ? 'store-owner'
                                : ['proveedor', 'vendedor'].includes(destino.vista) ? destino.vista
                                    : ['proveedor', 'vendedor'].includes(savedView ?? '') ? savedView as typeof destino.vista : destino.vista;
                    const targetPath = restoredView === 'admin' ? '/admin'
                        : restoredView === 'comisionista' || restoredView === 'commissioner-password' ? '/commissioner/dashboard'
                            : restoredView === 'cliente' ? (savedView === 'store-owner' && usuarioObj.tienda ? '/my-store' : '/account')
                        : restoredView === 'store-owner' ? '/my-store'
                        : (restoredView as string) === 'login' ? '/'
                                : restoredView === 'proveedor' ? '/proveedor'
                                    : restoredView === 'vendedor' ? '/vendedor' : window.location.pathname;
                    if (restoredView === 'cliente' && savedView === 'store-owner' && usuarioObj.tienda) {
                        setVistaActualState('store-owner');
                        window.history.replaceState({ orvexView: 'store-owner' }, '', '/my-store');
                    } else if (targetPath !== window.location.pathname) {
                        const query = (restoredView as string) === 'login' ? window.location.search : '';
                        window.history.replaceState({ orvexView: restoredView }, '', `${targetPath}${query}`);
                    }
                    if (restoredView !== 'cliente' || !(savedView === 'store-owner' && usuarioObj.tienda)) setVistaActualState(restoredView);
                })
                .catch(error => {
                    console.error('Error restaurando la sesión ORVEX:', error);
                    // Error de red/servidor: conservar sesión y permitir reintento posterior.
                })
                .finally(() => setRestaurandoSesion(false));
    }, [recargaCatalogo]);

    // Catálogo DANE de 99Envíos para el selector de entrega.
    useEffect(() => {
        api.shipping.municipalities()
            .then(datos => setMunicipios99(datos.municipalities ?? []))
            .catch(() => setMunicipios99([]));
    }, []);

    // Cotización real: cada cambio de municipio consulta tarifas de 99 Envíos.
    useEffect(() => {
        setCarriers99([]);
        setCarrier99(null);
        setShippingCostCents(0);
        setErrorEnvio99('');
        if (! datosEntrega.dane_code || paisSeleccionado !== 'Colombia' || carrito.length === 0) return;
        let cancelado = false;
        setCotizandoEnvio(true);
        const pesoKg = Math.max(0.1, carrito.reduce((sum, item) => sum + item.cantidad * 0.25, 0));
        api.shipping.quote({
            destination_city_code: datosEntrega.dane_code,
            weight_kg: pesoKg,
            length_cm: 25, width_cm: 20, height_cm: 12,
            declared_value: carrito.reduce((sum, item) => sum + item.precioFinal * item.cantidad, 0) / 100,
            recipient: { name: datosEntrega.recipient || 'Cliente ORVEX' },
            items: carrito.map(item => ({
                name: item.producto.nombre,
                quantity: item.cantidad,
                unit_price: item.precioFinal / 100,
            })),
        })
            .then(datos => { if (! cancelado) setCarriers99(datos.carriers ?? []); })
            .catch((error: unknown) => {
                if (cancelado) return;
                const status = error instanceof ApiError ? error.status : 0;
                if (status === 401 || status === 403) {
                    setErrorEnvio99('Cotización automática pendiente de credenciales 99 Envíos · El pedido continúa con envío estándar.');
                } else {
                    setErrorEnvio99('No fue posible cotizar el envío en este momento. El pedido continúa con envío estándar.');
                }
            })
            .finally(() => { if (! cancelado) setCotizandoEnvio(false); });
        return () => { cancelado = true; };
    }, [datosEntrega.dane_code, paisSeleccionado, carrito.length]); // eslint-disable-line react-hooks/exhaustive-deps

    // Autocompletado inteligente del checkout con los datos guardados en el perfil.
    useEffect(() => {
        if (!usuarioAutenticado || usuarioAutenticado.rol === 'Administrador') return;
        let cancelado = false;
        apiFetch('/api/profile', { headers: { Accept: 'application/json' } })
            .then(async r => r.ok ? r.json() : null)
            .then(perfil => {
                if (cancelado || !perfil) return;
                setDatosEntrega({
                    recipient: String(perfil.name ?? usuarioAutenticado.nombre ?? ''),
                    phone: String(perfil.phone ?? ''),
                    department: String(perfil.region ?? ''),
                    city: String(perfil.city ?? ''),
                    address: String(perfil.address ?? ''),
                    notes: String(perfil.postal_code ?? ''),
                });
                if (perfil.city) setCiudadEntrega(String(perfil.city));
                setDatosComprador({
                    name: String(perfil.name ?? usuarioAutenticado.nombre ?? ''),
                    email: String(perfil.email ?? usuarioAutenticado.email ?? ''),
                    phone: String(perfil.phone ?? ''),
                    line1: String(perfil.address ?? ''),
                    line2: '',
                    city: String(perfil.city ?? ''),
                    region: String(perfil.region ?? ''),
                    postal_code: String(perfil.postal_code ?? ''),
                });
            })
            .catch(() => undefined);

        // La dirección predeterminada de la libreta gana sobre el perfil.
        api.addresses.list()
            .then(datos => {
                if (cancelado) return;
                const predeterminada = (datos.addresses ?? []).find(a => a.is_default);
                if (! predeterminada) return;
                setDatosEntrega({
                    recipient: predeterminada.recipient,
                    phone: predeterminada.phone,
                    department: predeterminada.department,
                    city: predeterminada.city,
                    dane_code: predeterminada.dane_code,
                    address: predeterminada.address,
                    notes: predeterminada.label,
                });
                setCiudadEntrega(predeterminada.city);
                setDatosComprador(current => ({
                    ...current,
                    name: predeterminada.recipient,
                    phone: predeterminada.phone,
                    line1: predeterminada.address,
                    city: predeterminada.city,
                    region: predeterminada.department,
                    postal_code: predeterminada.dane_code,
                }));
            })
            .catch(() => undefined);
        return () => { cancelado = true; };
    }, [usuarioAutenticado?.email]); // eslint-disable-line react-hooks/exhaustive-deps

    /** Guarda la dirección del carrito en el perfil del cliente. */
    const guardarDireccionDesdeCarrito = async (): Promise<void> => {
        try {
            const respuesta = await apiFetch('/api/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    name: datosEntrega.recipient || undefined,
                    phone: datosEntrega.phone || undefined,
                    region: datosEntrega.department || undefined,
                    city: datosEntrega.city || undefined,
                    address: datosEntrega.address || undefined,
                    postal_code: datosEntrega.notes || undefined,
                }),
            });
            if (respuesta.ok) setMensajePedido('Dirección guardada para futuras compras.');
            // Si falla (401/422/red), no interrumpir checkout ni cerrar sesión.
        } catch {
            // Silencioso: no debe bloquear la compra.
        }
    };

    /**
     * Aplica al instante la sesión devuelta por verify-2fa / verify-email-otp.
     * El backend ya creó la cookie HttpOnly; aquí solo sincronizamos el estado
     * global y abrimos el panel correspondiente según el rol.
     */
    const aplicarSesionTrasVerificacion = (datos: RespuestaVerificacion): void => {
        const { user } = datos;
        const rol = mapearRol(user.role);
        const tiendaComisionista = user.commissioner_store
            ? { name: user.commissioner_store.name, slug: user.commissioner_store.slug, url: user.commissioner_store.url }
            : null;
        const usuarioObj = {
            nombre: user.name,
            rol,
            idCorporativo: `ID-${user.id}`,
            email: user.email,
            tienda: user.store ? { name: user.store.name, slug: user.store.slug, url: user.store.url } : null,
            tiendaComisionista,
            debeCambiarPassword: Boolean(user.must_change_password),
            referred_store_slug: user.referred_store_slug ?? null,
            approval_status: user.approval_status,
        };

        setUsuarioAutenticado(usuarioObj);
        try { localStorage.setItem('orvex_user', JSON.stringify(usuarioObj)); } catch { /* Persistencia opcional */ }
        if (rol !== 'Cliente' && rol !== 'Cliente Ordinario'
            && user.referred_store_slug && esSlugTienda(user.referred_store_slug)) {
            fijarPartnerStore(user.referred_store_slug);
        }
        setMensajeAutenticacion('');

        const rutaParaResolver = rol === 'Cliente'
            && window.location.pathname === '/'
            && window.location.hash.toLowerCase() === '#tiendas-oficiales'
            ? '/stores'
            : window.location.pathname;
        const destino = resolverDestinoPorRol(
            usuarioObj,
            rutaParaResolver,
            modoApp,
            datos.redirect_to ?? user.redirect_to,
            true,
        );
        const esRutaComisionista = rol === 'Comisionista'
            && typeof destino.redirect === 'string'
            && destino.redirect === (usuarioObj.tiendaComisionista?.url ?? '');
        const esTiendaPropiaMayorista = rol === 'Cliente'
            && Boolean(usuarioObj.tienda?.slug)
            && destino.redirect === `/${encodeURIComponent(usuarioObj.tienda?.slug ?? '')}`;
        const esDestinoSubtienda = typeof destino.redirect === 'string'
            && /^\/(?:tienda\/)?[^/?#]+/.test(destino.redirect)
            && !['/admin', '/comisionista', '/commissioner/dashboard', '/proveedor', '/vendedor'].includes(destino.redirect.split('?')[0])
            && ! esRutaComisionista;
        const redirigirPanelGlobal = destino.redirect === '/commissioner/dashboard'
            && window.location.pathname !== '/commissioner/dashboard';
        if (
            destino.redirect
            && (!esDestinoSubtienda || esRutaComisionista || esTiendaPropiaMayorista)
            && (window.location.pathname !== '/' || redirigirPanelGlobal || rutaParaResolver !== window.location.pathname)
        ) {
            window.location.replace(destino.redirect);
            return;
        }

        let pendienteCheckout = false;
        try { pendienteCheckout = localStorage.getItem('orvex_cart_checkout_pending') === '1'; } catch { /* sin persistencia */ }
        if (pendienteCheckout) {
            try { localStorage.removeItem('orvex_cart_checkout_pending'); } catch { /* sin persistencia */ }
        }

        if (rol === 'Cliente Ordinario' || rol === 'Cliente') {
            setVistaActual('tienda');
            if (pendienteCheckout && carrito.length > 0) {
                setCarritoAbierto(true);
            }
            return;
        }

        setVistaActual(destino.vista);
        if (rol !== 'Comisionista' && pendienteCheckout && carrito.length > 0) {
            setCarritoAbierto(true);
        }
    };

    useEffect(() => {
        const rol = usuarioAutenticado?.rol;
        if (rol !== 'Administrador' && rol !== 'Cliente Ordinario') return;

        apiFetch('/api/payment-methods', {
            headers: { Accept: 'application/json' },
        })
            .then(async response => {
                if (!response.ok) throw new Error('No fue posible consultar los métodos de pago de ORVEX.');
                const data = await response.json();
                setMetodosPagoOrvex(data.payment_methods);
            })
            .catch(error => {
                console.error('Error cargando métodos de pago de ORVEX:', error);
                setMensajeMetodosPagoOrvex('No fue posible cargar los métodos de pago de ORVEX.');
            });

        apiFetch('/api/admin/requests', {
            headers: { Accept: 'application/json' },
        })
            .then(async response => {
                if (!response.ok) throw new Error('No fue posible consultar las solicitudes B2B.');
                const data = await response.json();
                setSolicitudesB2B(data.requests);
            })
            .catch(error => {
                console.error('Error cargando solicitudes B2B:', error);
                setMensajeAdmin('No fue posible cargar las solicitudes pendientes.');
            });

        apiFetch('/api/admin/commissioners', {
            headers: { Accept: 'application/json' },
        })
            .then(async response => {
                if (!response.ok) throw new Error('No fue posible consultar las cuentas de comisionistas.');
                const data = await response.json();
                setCommissionersAdmin(data.commissioners);
            })
            .catch(error => {
                console.error('Error cargando comisionistas:', error);
                setCommissionerAdminMessage('No fue posible cargar la gestión de comisionistas.');
            });

        apiFetch('/api/admin/quotes', {
            headers: { Accept: 'application/json' },
        })
            .then(async response => {
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || 'No fue posible consultar las cotizaciones.');
                setCotizacionesAdmin(data.quotes ?? []);
                setPreciosCotizacionesAdmin(Object.fromEntries((data.quotes ?? []).map((quote: CotizacionCliente) => [
                    quote.id,
                    Object.fromEntries(quote.items.map(item => [item.id, item.unit_price === null ? '' : String(item.unit_price)])),
                ])));
            })
            .catch(error => {
                console.error('Error cargando cotizaciones administrativas:', error);
                setMensajeAdmin('No fue posible cargar las cotizaciones B2B.');
            });

        apiFetch('/api/admin/returns', { headers: { Accept: 'application/json' } })
            .then(async response => {
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || 'No fue posible consultar las devoluciones.');
                setDevolucionesAdmin(data.returns ?? []);
            })
            .catch(error => {
                console.error('Error cargando devoluciones administrativas:', error);
                setMensajeAdmin('No fue posible cargar las solicitudes de devolución.');
            });
    }, [usuarioAutenticado]);

    useEffect(() => {
        if (usuarioAutenticado?.rol !== 'Administrador') return;
        apiFetch('/api/admin/campaigns', { headers: { Accept: 'application/json' } })
            .then(async response => { if (!response.ok) throw new Error('campaign-admin'); const data = await response.json(); setCampaignAdminList(data.campaigns ?? []); })
            .catch(error => console.error('Error cargando campañas administrativas:', error));
    }, [usuarioAutenticado]);

    const guardarCampana = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!campaignDraft.internal_name || !campaignDraft.title || !campaignDraft.button_text) {
            setCampaignError('Completa el nombre interno, título y texto del botón.');
            return;
        }
        setCampaignSaving(true);
        setCampaignError('');
        setCampaignMessage('');
        try {
            const editingId = campaignDraft.id;
            const payload = new FormData();
            Object.entries({ ...campaignDraft, product_category_id: campaignDraft.destination_type === 'category' ? campaignDraft.product_category_id : null }).forEach(([key, value]) => { if (value !== undefined && value !== null) payload.append(key, String(value)); });
            if (campaignImageFile) payload.append('image', campaignImageFile);
            if (editingId) payload.append('_method', 'PUT');
            const response = await apiFetch(editingId ? `/api/admin/campaigns/${editingId}` : '/api/admin/campaigns', { method: 'POST', headers: { Accept: 'application/json' }, body: payload });
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || 'No se pudo guardar la campaña. Revisa los campos.');
            }
            const data = await response.json();
            setCampaignAdminList(current => editingId ? current.map(item => item.id === editingId ? data.campaign : item) : [...current, data.campaign]);
            setCampaigns(current => editingId ? current.map(item => item.id === editingId ? data.campaign : item) : [...current, data.campaign]);
            setCampaignDraft({ status: 'draft', destination_type: 'category', position: campaignAdminList.length, button_text: 'Explorar' });
            setCampaignImageFile(null);
            setCampaignMessage(editingId ? 'Campaña actualizada correctamente.' : 'Campaña creada correctamente.');
        } catch (error) {
            console.error('Error guardando campaña:', error);
            setCampaignError(mensajeDeError(error, 'No se pudo guardar la campaña.'));
        } finally { setCampaignSaving(false); }
    };

    const eliminarCampana = async (campaign: Campaign) => {
        if (!await confirmar({
            titulo: 'Eliminar campaña',
            mensaje: `¿Eliminar la campaña "${campaign.title}"? Esta acción no se puede deshacer.`,
            confirmLabel: 'Eliminar',
            peligroso: true,
        })) return;
        try {
            const response = await apiFetch(`/api/admin/campaigns/${campaign.id}`, { method: 'DELETE', headers: { Accept: 'application/json' } });
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || 'No se pudo eliminar la campaña.');
            }
            setCampaignAdminList(current => current.filter(item => item.id !== campaign.id));
            setCampaigns(current => current.filter(item => item.id !== campaign.id));
            if (campaignDraft.id === campaign.id) setCampaignDraft({ status: 'draft', destination_type: 'category', position: 0, button_text: 'Explorar' });
            setCampaignMessage('Campaña eliminada correctamente.');
        } catch (error) {
            console.error('Error eliminando campaña:', error);
            setCampaignError(mensajeDeError(error, 'No se pudo eliminar la campaña.'));
        }
    };

    useEffect(() => {
        if (usuarioAutenticado?.rol !== 'Comisionista' || usuarioAutenticado.debeCambiarPassword) return;


        let cancelled = false;
        const storeSlug = usuarioAutenticado.tiendaComisionista?.slug ?? slugDeRuta(window.location.pathname);
        const endpoint = storeSlug
            ? `/api/commissioner/stores/${encodeURIComponent(storeSlug)}/dashboard`
            : '/api/commissioner/dashboard';
        apiFetch(endpoint, {
            headers: { Accept: 'application/json' },
        })
            .then(async response => {
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || 'No fue posible consultar tus métricas.');
                if (!cancelled) setCommissionerDashboard(data);
            })
            .catch(error => {
                console.error('Error cargando el resumen del comisionista:', error);
                if (!cancelled) setCommissionerDashboardError(mensajeDeError(error, 'No fue posible consultar tus métricas.'));
            });

        return () => { cancelled = true; };
    }, [usuarioAutenticado]);

    useEffect(() => {
        if (vistaActual !== 'cliente' || !['Cliente', 'Cliente Ordinario'].includes(usuarioAutenticado?.rol ?? '')) return;


        let cancelled = false;
        setCargandoPedidosCliente(true);
        setErrorPedidosCliente('');
        if (usuarioAutenticado?.rol === 'Cliente') {
            apiFetch('/api/credit/mine', { headers: { Accept: 'application/json' } })
                .then(async r => r.ok ? r.json() : null)
                .then(datos => { if (!cancelled && datos) setCreditoB2B(datos); })
                .catch(() => undefined);
        } else {
            setCreditoB2B(null);
        }
        const pedidosMatriz = apiFetch('/api/orders/mine', { headers: { Accept: 'application/json' } })
            .then(async response => {
                if (!response.ok) throw new Error('No fue posible consultar tus pedidos de ORVEX.');
                return response.json() as Promise<{ orders: PedidoAdmin[] }>;
            });
        const pedidosTiendas = usuarioAutenticado?.rol === 'Cliente Ordinario'
            ? apiFetch('/api/store-orders/mine', { headers: { Accept: 'application/json' } })
                .then(async response => {
                    if (!response.ok) throw new Error('No fue posible consultar tus pedidos de tiendas aliadas.');
                    return response.json() as Promise<{ orders: Array<Record<string, unknown>> }>;
                })
            : Promise.resolve({ orders: [] as Array<Record<string, unknown>> });
        Promise.all([pedidosMatriz, pedidosTiendas])
            .then(([matriz, tiendas]) => {
                if (cancelled) return;
                setPedidosCliente(matriz.orders ?? []);
                setPedidosTiendaCliente(tiendas.orders.map(order => ({
                    id: Number(order.id),
                    number: String(order.number ?? ''),
                    store_name: String(order.store_name ?? 'Tienda Oficial'),
                    total: Number(order.total ?? 0),
                    currency: String(order.currency ?? 'COP'),
                    created_at: String(order.created_at ?? ''),
                    status: String(order.status ?? 'pending'),
                    payment_status: typeof order.payment_status === 'string' ? order.payment_status : null,
                    tracking_token: typeof order.tracking_token === 'string' ? order.tracking_token : null,
                    tracking_number: typeof order.tracking_number === 'string' ? order.tracking_number : null,
                })));
            })
            .catch(error => {
                console.error('Error cargando el historial de pedidos B2C:', error);
                if (!cancelled) setErrorPedidosCliente(mensajeDeError(error, 'No fue posible consultar tus pedidos.'));
            })
            .finally(() => {
                if (!cancelled) setCargandoPedidosCliente(false);
            });

        return () => { cancelled = true; };
    }, [vistaActual, usuarioAutenticado]);

    useEffect(() => {
        if (vistaActual !== 'cliente' || !['Cliente', 'Cliente Ordinario'].includes(usuarioAutenticado?.rol ?? '')) return;


        let cancelled = false;
        setCargandoCotizaciones(true);
        setErrorCotizaciones('');
        apiFetch('/api/quotes/mine', {
            headers: { Accept: 'application/json' },
        })
            .then(async response => {
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || 'No fue posible consultar tus cotizaciones.');
                if (!cancelled) setCotizacionesCliente(data.quotes ?? []);
            })
            .catch(error => {
                if (!cancelled) setErrorCotizaciones(mensajeDeError(error, 'No fue posible consultar tus cotizaciones.'));
            })
            .finally(() => {
                if (!cancelled) setCargandoCotizaciones(false);
            });

        return () => { cancelled = true; };
    }, [vistaActual, usuarioAutenticado]);

    useEffect(() => {
        if (usuarioAutenticado?.rol !== 'Administrador') return;


        apiFetch('/api/admin/dashboard', {
            headers: { Accept: 'application/json' },
        })
            .then(async response => {
                if (!response.ok) throw new Error('No fue posible cargar el inventario y las ventas.');
                setDashboardAdmin(await response.json());
            })
            .catch(error => {
                console.error('Error cargando el dashboard administrativo:', error);
                setMensajeAdmin('No fue posible cargar el inventario y las estadísticas.');
            });
    }, [usuarioAutenticado]);

    useEffect(() => {
        if (!usuarioAutenticado || usuarioAutenticado.rol !== 'Cliente') return;
        const headers = { Accept: 'application/json' };

        apiFetch('/api/saved-lists', { headers })
            .then(async response => response.ok ? response.json() : Promise.reject(new Error('No se pudieron cargar las listas guardadas.')))
            .then(data => setListasGuardadas(data.lists ?? []))
            .catch(error => console.error('Error cargando listas guardadas:', error));

    }, [usuarioAutenticado]);

    // Notificaciones: hook useNotificationsCenter.

    const guardarCarritoComoLista = async () => {
        if (usuarioAutenticado?.rol === 'Comisionista') return;
        if (usuarioAutenticado?.rol !== 'Cliente' || carrito.length === 0) {
            setMensajePedido('Agrega productos e inicia sesión como cliente B2B para guardar una lista.');
            return;
        }
        const nombre = await confirmar({
            titulo: 'Guardar lista de compra',
            mensaje: 'Ponle un nombre a esta lista para identificarla después.',
            confirmLabel: 'Guardar lista',
            requireInput: true,
            inputLabel: 'Nombre de la lista',
            inputPlaceholder: 'Ej. Pedido de noviembre',
        });
        if (typeof nombre !== 'string' || !nombre.trim()) return;
        const response = await apiFetch('/api/saved-lists', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ name: nombre.trim(), items: carrito.map(item => ({ product_id: item.producto.id, quantity: item.cantidad })) }),
        });
        const data = await response.json();
        if (!response.ok) {
            setMensajePedido(data.message || 'No se pudo guardar la lista.');
            return;
        }
        setListasGuardadas(current => [data.list, ...current]);
        setMensajePedido('Lista guardada correctamente.');
    };

    const cargarListaAlCarrito = (list: ListaGuardada) => {
        const productsById = new Map(listaProductos.map(product => [product.id, product]));
        const availableItems = list.items
            .map(item => ({ product: productsById.get(item.product_id), quantity: item.quantity }))
            .filter((item): item is { product: Producto; quantity: number } => Boolean(item.product && !item.product.esDemo && item.product.stock > 0));
        if (availableItems.length === 0) {
            setMensajePedido('Los productos de esta lista ya no están publicados o disponibles.');
            return;
        }
        setCarritoScope('orvex');
        setCarrito(availableItems.map(({ product, quantity }) => ({
            producto: product,
            cantidad: Math.min(quantity, product.stock),
            precioFinal: calcularPrecioFinal(product) ?? 0,
        })));
        setVistaActual('tienda');
        setCarritoAbierto(true);
    };

    const obtenerConfiguracionPais = () => {
        switch (paisSeleccionado) {
            case 'Venezuela': return { moneda: 'VES', simbolo: 'Bs.', pais: 'Venezuela 🇻🇪' };
            case 'Ecuador': return { moneda: 'USD', simbolo: '$', pais: 'Ecuador 🇪🇨' };
            case 'Panamá': return { moneda: 'USD', simbolo: '$', pais: 'Panamá 🇵🇦' };
            default: return { moneda: 'COP', simbolo: '$', pais: 'Colombia 🇨🇴' };
        }
    };

    const configPais = obtenerConfiguracionPais();

    /** Traduce errores técnicos del backend a mensajes claros en español. */
    const mensajeCheckoutAmigable = (mensaje: unknown, fallback: string): string => {
        const texto = String(mensaje ?? '').trim();
        if (/unauthenticated|no autenticado|token inválido|sin sesión/i.test(texto)) {
            return 'Inicia sesión en tu cuenta ORVEX para completar tu pedido';
        }
        if (! texto || /^(error|exception|sqlstate|undefined|null)\b/i.test(texto)) return fallback;
        return texto;
    };
    const cambiarPais = (pais: 'Colombia' | 'Venezuela' | 'Ecuador' | 'Panamá'): void => {
        setPaisSeleccionado(pais);
        try { localStorage.setItem('orvex_pais', pais); } catch { /* sin persistencia */ }
    };

    const calcularPrecioFinal = (producto: Producto): number | null => {
        const base = producto.preciosPorPais[paisSeleccionado] ?? (paisSeleccionado === 'Colombia' ? producto.precioBaseCOP : null);
        if (base === null) return null;
        const conDescuento = producto.enPromocion ? base * (1 - producto.porcentajeDescuento / 100) : base;
        return conDescuento;
    };

    const formatearPrecio = (precioCalculado: number | null) => {
        if (precioCalculado === null) return 'Precio por confirmar';
        return new Intl.NumberFormat(paisSeleccionado === 'Colombia' ? 'es-CO' : 'es', {
            style: 'currency',
            currency: configPais.moneda,
            maximumFractionDigits: paisSeleccionado === 'Colombia' ? 0 : 2,
        }).format(precioCalculado);
    };

    const aviso = (mensaje: string) => void confirmar({
        titulo: 'Atención',
        mensaje,
        confirmLabel: 'Entendido',
        soloAceptar: true,
    });

    const scopeCarritoActual = () => {
        const slug = slugDeRuta(window.location.pathname);
        return slug ? `store:${slug.toLowerCase()}` : 'orvex';
    };
    const carritoDeOtraTienda = carrito.length > 0 && carritoScope !== scopeCarritoActual();

    const agregarAlCarrito = (producto: Producto) => {
        if (usuarioAutenticado?.rol === 'Comisionista') return;
        if (carrito.length > 0 && carritoScope !== scopeCarritoActual()) {
            aviso('Tu carrito contiene productos de otra tienda. Finaliza ese pedido o vacía el carrito antes de comprar aquí.');
            return;
        }
        if (producto.esDemo || calcularPrecioFinal(producto) === null) {
            aviso('Este producto es solo de demostración y no está disponible para compra.');
            return;
        }

        // AI-B2C-2.0: en la tienda matriz también compran los clientes detal y
        // los invitados, con PVP y sin mínimo mayorista. Solo se bloquean roles
        // de gestión (admin/comisionista/proveedor/vendedor).
        const rolGestion = ['Administrador', 'Comisionista', 'Proveedor', 'Vendedor'].includes(usuarioAutenticado?.rol ?? '');
        if (!tiendaB2B && rolGestion) {
            aviso('Las cuentas de gestión no realizan compras al detal. Usa tu panel correspondiente.');
            return;
        }

        if (producto.stock <= 0) {
            aviso('Producto agotado temporalmente.');
            return;
        }

        const cantidadActual = carrito.find(item => item.producto.id === producto.id)?.cantidad ?? 0;
        if (cantidadActual >= producto.stock) {
            aviso(`Solo hay ${producto.stock} unidades disponibles.`);
            return;
        }
        // TC-BB-03: tope de 100 unidades para B2C/invitados; los mayoristas
        // B2B (rol Cliente) conservan el límite de 10000 del backend.
        if (usuarioAutenticado?.rol !== 'Cliente' && cantidadActual + 1 > 100) {
            aviso('El máximo para compras al detal es de 100 unidades por referencia.');
            return;
        }

        const precioFinal = calcularPrecioFinal(producto);
        if (precioFinal === null) {
            aviso('El precio de este producto todavía debe confirmarse.');
            return;
        }
        if (carrito.length === 0) setCarritoScope(scopeCarritoActual());
        setMensajePedido('');
        setCarrito(prev => {
            const existe = prev.find(item => item.producto.id === producto.id);
            if (existe) {
                return prev.map(item => item.producto.id === producto.id ? { ...item, cantidad: item.cantidad + 1 } : item);
            }
            return [...prev, { producto, cantidad: 1, precioFinal }];
        });
        setCarritoAbierto(true);
    };

    const enviarPedido = async (
        aCredito: boolean = false,
        opciones?: { channel?: 'web' | 'mobile_app'; metodoId?: number | null; ciudad?: string; selectedIds?: number[] },
    ) => {
        if (carritoDeOtraTienda) {
            setMensajePedido('Este carrito pertenece a otra tienda. Vacíalo antes de continuar.');
            return;
        }
        // B2C e invitados pueden comprar; los roles de gestión no.
        const rolGestion = ['Administrador', 'Comisionista', 'Proveedor', 'Vendedor'].includes(usuarioAutenticado?.rol ?? '');
        const metodo = opciones?.metodoId !== undefined ? opciones.metodoId : metodoPagoSeleccionadoId;
        const ciudad = opciones?.ciudad ?? ciudadEntrega;
        const itemsPedido = opciones?.selectedIds?.length ? carrito.filter(item => opciones.selectedIds!.includes(item.producto.id)) : carrito;
        if (rolGestion || itemsPedido.length === 0) {
            setMensajePedido('Las cuentas de gestión no realizan compras al detal.');
            return;
        }

        setPedidoEnviando(true);
        setMensajePedido('');
        try {
            const response = await apiFetch('/api/orders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    country: paisSeleccionado,
                    ...(ciudad.trim() ? { city: ciudad.trim() } : {}),
                    shipping_recipient: datosEntrega.recipient.trim(),
                    shipping_phone: datosEntrega.phone.trim(),
                    shipping_department: datosEntrega.department.trim(),
                    shipping_city: datosEntrega.city.trim() || ciudad.trim(),
                    shipping_address: datosEntrega.address.trim(),
                    shipping_notes: datosEntrega.notes.trim(),
                    ...(datosEntrega.dane_code ? {
                        destination_dane_code: datosEntrega.dane_code,
                        shipping_cost_cents: shippingCostCents,
                        shipping_carrier_code: carrier99?.code ?? null,
                        shipping_carrier: carriers99.find(c => c.carrier_code === carrier99?.code)?.carrier ?? null,
                        n99_quote_id: carrier99?.quoteId ?? null,
                    } : {}),
                    ...(refCode && !aCredito ? { ref_code: refCode } : {}),
                    ...(aCredito ? { credit_terms: true } : {}),
                    ...(!aCredito && metodo !== null && metodo > 0 ? { payment_method_id: metodo } : {}),
                    ...(opciones?.channel ? { channel: opciones.channel } : {}),
                    items: itemsPedido.map(item => ({
                        product_id: item.producto.id,
                        quantity: item.cantidad,
                    })),
                }),
            });
            const data = await response.json();
            if (!response.ok) {
                const errors = Object.values(data.errors || {}).flat().join(' ');
                const texto = mensajeCheckoutAmigable(errors || data.message, 'No se pudo enviar el pedido.');
                setMensajePedido(texto);
                setRequiereLoginPedido(response.status === 401 || /inicia sesión/i.test(texto));
                return;
            }

            if (opciones?.selectedIds?.length) {
                setCarrito(prev => prev.filter(item => !opciones.selectedIds!.includes(item.producto.id)));
            } else {
                setCarrito([]);
            }
            apiFetch('/api/orders/mine', { headers: { Accept: 'application/json' } })
                .then(async respuesta => respuesta.ok ? respuesta.json() : null)
                .then(listado => { if (listado) setPedidosCliente(listado.orders ?? []); })
                .catch(() => undefined);
            if (data.wompi_checkout) {
                // El backend ya devolvió referencia, centavos y firma SHA-256.
                setWompiOrderId(Number(data.order?.id ?? 0) || null);
                setWompiCheckout(data.wompi_checkout);
            } else if (!aCredito && ['Ecuador', 'Panamá', 'Venezuela'].includes(paisSeleccionado)) {
                const proveedor = paisSeleccionado === 'Ecuador' ? 'paypal'
                    : paisSeleccionado === 'Panamá' ? 'stripe' : 'zelle';
                const checkoutResponse = await apiFetch(`/api/orders/${data.order.id}/local-payment/checkout`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                    body: JSON.stringify({ provider: proveedor }),
                });
                const checkoutData = await checkoutResponse.json();
                if (!checkoutResponse.ok) {
                    setMensajePedido(checkoutData.message || 'No fue posible iniciar el pago sandbox.');
                    return;
                }
                setLocalPayment({ ...checkoutData, orderId: data.order.id } as LocalPaymentData);
            }
            setMensajePedido('');
            setPedidoConfirmado(`${data.message} Número de pedido: ${data.order.number}.`);
            setCarritoAbierto(false);
        } catch (error) {
            console.error('Error enviando el pedido B2B:', error);
            setMensajePedido('No se pudo conectar con ORVEX. El pedido no se confirmó.');
        } finally {
            setPedidoEnviando(false);
        }
    };

    const solicitarCotizacion = async () => {
        if (usuarioAutenticado?.rol === 'Comisionista') return;
        if (usuarioAutenticado?.rol !== 'Cliente' || carrito.length === 0) {
            setMensajePedido('Inicia sesión con una cuenta de cliente B2B aprobada para solicitar una cotización.');
            return;
        }

        setCotizacionEnviando(true);
        setMensajePedido('');
        try {
            const response = await apiFetch('/api/quotes', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    country: paisSeleccionado,
                    items: carrito.map(item => ({ product_id: item.producto.id, quantity: item.cantidad })),
                }),
            });
            const data = await response.json();
            if (!response.ok) {
                const errors = Object.values(data.errors || {}).flat().join(' ');
                setMensajePedido(errors || data.message || 'No se pudo solicitar la cotización.');
                return;
            }

            setCarrito([]);
            setCarritoAbierto(false);
            setPedidoConfirmado(`${data.message} Número de cotización: ${data.quote.number}.`);
        } catch (error) {
            console.error('Error solicitando cotización B2B:', error);
            setMensajePedido('No se pudo conectar con ORVEX. La cotización no se registró.');
        } finally {
            setCotizacionEnviando(false);
        }
    };

    const responderCotizacion = async (quoteId: number, status: 'accepted' | 'rejected') => {
        try {
            const response = await apiFetch(`/api/quotes/${quoteId}/response`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ status }),
            });
            const data = await response.json();
            if (!response.ok) {
                setErrorCotizaciones(data.message || 'No se pudo actualizar la cotización.');
                return;
            }
            setCotizacionesCliente(current => current.map(quote => quote.id === quoteId ? data.quote : quote));
        } catch (error) {
            console.error('Error actualizando cotización:', error);
            setErrorCotizaciones('No se pudo conectar con ORVEX para responder la cotización.');
        }
    };

    const solicitarCotizacionDiseno = async (diseno: {
        code: string; tipo: string; corona: string; visera: string; detalle: string; cantidad: number;
    }): Promise<{ ok: boolean; mensaje: string }> => {
        if (usuarioAutenticado?.rol === 'Comisionista') {
            return { ok: false, mensaje: 'La cuenta de comisionista solo puede consultar el catálogo y su inventario.' };
        }
        try {
            const response = await apiFetch('/api/quotes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ country: paisSeleccionado, custom_design: diseno }),
            });
            const data = await response.json();
            if (!response.ok) {
                return { ok: false, mensaje: data.message || 'No fue posible enviar la solicitud.' };
            }
            setCotizacionesCliente(current => [data.quote, ...current]);
            return { ok: true, mensaje: `Solicitud ${data.quote.number} enviada. ORVEX te responderá en el panel de cotizaciones.` };
        } catch {
            return { ok: false, mensaje: 'No fue posible conectar con ORVEX. Intenta de nuevo.' };
        }
    };

    const actualizarCotizacionAdmin = async (quote: CotizacionCliente, status: 'quoted' | 'rejected') => {
        setGuardandoCotizacionAdmin(quote.id);
        try {
            const response = await apiFetch(`/api/admin/quotes/${quote.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    status,
                    items: status === 'quoted' && quote.items.length
                        ? quote.items.map(item => ({ id: item.id, unit_price: Number(preciosCotizacionesAdmin[quote.id]?.[item.id] ?? 0) }))
                        : undefined,
                    ...(quote.custom_design && status === 'quoted'
                        ? { total: Number(preciosCotizacionesAdmin[quote.id]?.total ?? 0) }
                        : {}),
                }),
            });
            const data = await response.json();
            if (!response.ok) {
                setMensajeAdmin(data.message || 'No se pudo actualizar la cotización.');
                return;
            }
            setCotizacionesAdmin(current => current.map(item => item.id === quote.id ? data.quote : item));
        } catch (error) {
            console.error('Error actualizando cotización administrativa:', error);
            setMensajeAdmin('No se pudo conectar con ORVEX para actualizar la cotización.');
        } finally {
            setGuardandoCotizacionAdmin(null);
        }
    };

    const actualizarDevolucionAdmin = async (returnRequest: DevolucionAdmin, status: 'approved' | 'rejected' | 'completed') => {
        setDevolucionActualizando(returnRequest.id);
        try {
            const response = await apiFetch(`/api/admin/returns/${returnRequest.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ status }),
            });
            const data = await response.json();
            if (!response.ok) {
                setMensajeAdmin(data.message || 'No se pudo actualizar la devolución.');
                return;
            }
            setDevolucionesAdmin(current => current.map(item => item.id === returnRequest.id ? data.return : item));
        } catch (error) {
            console.error('Error actualizando devolución:', error);
            setMensajeAdmin('No se pudo conectar con ORVEX para actualizar la devolución.');
        } finally {
            setDevolucionActualizando(null);
        }
    };

    const enviarPedidoTienda = async (event: React.FormEvent) => {
        event.preventDefault();
        if (carritoDeOtraTienda) {
            setMensajePedidoTienda('Este carrito pertenece a otra tienda. Vacíalo antes de continuar.');
            return;
        }
        const metodoSeleccionado = metodosPagoDisponibles.find(m => m.id === metodoPagoSeleccionadoId) ?? null;
        const esWompiTienda = paisSeleccionado === 'Colombia' && (metodoPagoSeleccionadoId === -1 || metodoSeleccionado?.method === 'wompi' || (!metodoPagoSeleccionadoId && !metodoSeleccionado));
        if (!tiendaB2B || carrito.length === 0 || (!metodoPagoSeleccionadoId && !esWompiTienda)) {
            setMensajePedidoTienda('Verifica el carrito y selecciona un método de pago habilitado.');
            return;
        }

        setPedidoTiendaEnviando(true);
        setMensajePedidoTienda('');
        try {
            const response = await apiFetch(`/api/stores/${encodeURIComponent(tiendaB2B.slug)}/orders`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    customer: {
                        name: datosComprador.name,
                        email: datosComprador.email,
                        phone: datosComprador.phone,
                    },
                    country: paisSeleccionado,
                    channel: esModoAppB2C() ? 'mobile_app' : 'web',
                    ...(esWompiTienda ? { pay_with_wompi: true } : {}),
                    shipping_recipient: datosEntrega.recipient || datosComprador.name,
                    shipping_phone: datosEntrega.phone || datosComprador.phone,
                    shipping_department: datosEntrega.department || datosComprador.region,
                    shipping_city: datosEntrega.city || datosComprador.city,
                    shipping_address_text: datosEntrega.address || datosComprador.line1,
                    shipping_notes: datosEntrega.notes || datosComprador.line2,
                    ...(datosEntrega.dane_code ? {
                        destination_dane_code: datosEntrega.dane_code,
                        shipping_cost_cents: shippingCostCents,
                        shipping_carrier_code: carrier99?.code ?? null,
                        shipping_carrier: carriers99.find(c => c.carrier_code === carrier99?.code)?.carrier ?? null,
                        n99_quote_id: carrier99?.quoteId ?? null,
                    } : {}),
                    ...(refCode ? { ref_code: refCode } : {}),
                    shipping_address: {
                        line1: datosComprador.line1,
                        line2: datosComprador.line2 || null,
                        city: datosComprador.city,
                        region: datosComprador.region || null,
                        postal_code: datosComprador.postal_code || null,
                    },
                    ...(metodoPagoSeleccionadoId && metodoPagoSeleccionadoId > 0
                        ? { payment_method_id: metodoPagoSeleccionadoId }
                        : {}),
                    items: carrito.map(item => ({ product_id: item.producto.id, quantity: item.cantidad })),
                }),
            });
            const data = await response.json();
            if (!response.ok) {
                const errors = Object.values(data.errors ?? {}).flat().filter((message): message is string => typeof message === 'string');
                const texto = mensajeCheckoutAmigable(errors.join(' ') || data.message, 'No se pudo registrar el pedido.');
                setMensajePedidoTienda(texto);
                setRequiereLoginPedido(response.status === 401 || /inicia sesión/i.test(texto));
                return;
            }

            setPedidoTiendaConfirmado({
                number: data.order.number,
                trackingToken: data.order.tracking_token,
                paymentInstructions: data.payment_instructions,
                destinationCity: data.order.destination_city,
                estimatedArrival: data.order.estimated_arrival,
                destination: data.order.destination,
                origin: data.order.origin,
            });
            setCarrito([]);
            setCarritoAbierto(false);
            setMensajePedidoTienda('');
            if (data.wompi_checkout) {
                // El backend ya generó la firma SHA-256: abrimos el widget oficial.
                setWompiOrderId(Number(data.order?.id ?? 0) || null);
                setWompiCheckout(data.wompi_checkout as WompiCheckoutData);
                return;
            }
            setVistaActual('store-confirmation');
        } catch (error) {
            console.error('Error creando pedido de tienda:', error);
            setMensajePedidoTienda('No fue posible conectar con la tienda. No se confirmó el pedido.');
        } finally {
            setPedidoTiendaEnviando(false);
        }
    };

    const cargarGestionTienda = async () => {

        setCargandoGestionTienda(true);
        setMensajeGestionTienda('');
        try {
            const response = await apiFetch('/api/stores/mine/orders', {
                headers: { Accept: 'application/json' },
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'No se pudo cargar la tienda.');
            setGestionTienda(data);
            setPreciosTiendaDraft(Object.fromEntries(data.inventory.map((item: InventarioTiendaAdmin) => [
                item.product_id,
                Object.fromEntries(['Colombia', 'Venezuela', 'Ecuador', 'Panamá'].map(country => [
                    country,
                    item.retail_prices[country as keyof InventarioTiendaAdmin['retail_prices']]?.toString() ?? '',
                ])),
            ])));
            setVistaActual('store-owner');

            apiFetch('/api/stores/mine/settings', { headers: { Accept: 'application/json' } })
                .then(async response => response.ok ? response.json() : null)
                .then(data => { if (data) setSettingsTienda(data); })
                .catch(() => undefined);
            apiFetch('/api/stores/mine/campaigns', { headers: { Accept: 'application/json' } })
                .then(async response => response.ok ? response.json() : null)
                .then(data => { if (data) setCampañasTienda(data.campaigns ?? []); })
                .catch(() => undefined);

            apiFetch('/api/stores/mine/summary', {
                headers: { Accept: 'application/json' },
            })
                .then(async response => response.ok ? response.json() : null)
                .then(data => { if (data) setResumenTienda(data); })
                .catch(() => setResumenTienda(null));
        } catch (error) {
            console.error('Error cargando gestión de tienda:', error);
            setMensajeGestionTienda(mensajeDeError(error, 'No se pudo cargar la gestión de tienda.'));
        } finally {
            setCargandoGestionTienda(false);
        }
    };

    const guardarIdentidadTienda = async (valores: StoreBrandSettings) => {
        setMensajeGestionTienda('');
        try {
            const response = await apiFetch('/api/stores/mine/settings', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(valores),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'No se pudo guardar la identidad de tu tienda.');
            setSettingsTienda(data.settings);
            setMensajeGestionTienda('Identidad de tu tienda actualizada.');
        } catch (error) {
            setMensajeGestionTienda(mensajeDeError(error, 'No se pudo guardar la identidad.'));
        }
    };

    const subirLogoTienda = async (archivo: File) => {
        setMensajeGestionTienda('');
        const formData = new FormData();
        formData.append('logo', archivo);
        try {
            const response = await apiFetch('/api/stores/mine/settings/logo', {
                method: 'POST',
                headers: { Accept: 'application/json' },
                body: formData,
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'No se pudo subir el logo.');
            setSettingsTienda(data.settings);
            setMensajeGestionTienda('Logo de tu tienda actualizado.');
        } catch (error) {
            setMensajeGestionTienda(mensajeDeError(error, 'No se pudo subir el logo.'));
        }
    };

    const guardarCampañaTienda = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setCampañaTiendaMensaje('');
        const editando = campañaTiendaDraft.id;
        const payload = new FormData();
        Object.entries(campañaTiendaDraft).forEach(([clave, valor]) => {
            if (valor !== undefined && valor !== null && clave !== 'id' && clave !== 'category' && clave !== 'image_url') {
                payload.append(clave, String(valor));
            }
        });
        if (campañaTiendaImagen) payload.append('image', campañaTiendaImagen);
        if (editando) payload.append('_method', 'PUT');

        try {
            const response = await apiFetch(
                editando ? `/api/stores/mine/campaigns/${editando}` : '/api/stores/mine/campaigns',
                { method: 'POST', headers: { Accept: 'application/json' }, body: payload }
            );
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'No se pudo guardar la campaña.');
            setCampañasTienda(current => editando
                ? current.map(item => item.id === data.campaign.id ? data.campaign : item)
                : [...current, data.campaign]);
            setCampañaTiendaDraft({ status: 'draft', position: campañasTienda.length, button_text: 'Explorar', destination_type: 'category' });
            setCampañaTiendaImagen(null);
            setCampañaTiendaMensaje('Campaña guardada correctamente.');
        } catch (error) {
            setCampañaTiendaMensaje(mensajeDeError(error, 'No se pudo guardar la campaña.'));
        }
    };

    const eliminarCampañaTienda = async (campaña: Campaign) => {
        if (!await confirmar({
            titulo: 'Eliminar campaña de tu tienda',
            mensaje: `¿Eliminar la campaña "${campaña.title}" de tu tienda? Esta acción no se puede deshacer.`,
            confirmLabel: 'Eliminar',
            peligroso: true,
        })) return;
        try {
            const response = await apiFetch(`/api/stores/mine/campaigns/${campaña.id}`, {
                method: 'DELETE', headers: { Accept: 'application/json' },
            });
            if (!response.ok) throw new Error('No se pudo eliminar la campaña.');
            setCampañasTienda(current => current.filter(item => item.id !== campaña.id));
        } catch (error) {
            setCampañaTiendaMensaje(mensajeDeError(error, 'No se pudo eliminar la campaña.'));
        }
    };

    const guardarPrecioTienda = async (event: React.FormEvent, productId: number) => {
        event.preventDefault();

        const draft = preciosTiendaDraft[productId] ?? {};
        const retailPrices = Object.fromEntries(
            Object.entries(draft).map(([country, value]) => [country, value.trim() ? Number(value) : null]),
        );
        setMensajeGestionTienda('');
        try {
            const response = await apiFetch(`/api/stores/mine/inventory/${productId}/prices`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({ retail_prices: retailPrices }),
            });
            const data = await response.json();
            if (!response.ok) {
                const errors = Object.values(data.errors ?? {}).flat().filter((message): message is string => typeof message === 'string');
                throw new Error(errors.join(' ') || data.message || 'No se pudieron guardar los precios.');
            }
            setMensajeGestionTienda(data.message);
            setGestionTienda(current => current ? {
                ...current,
                inventory: current.inventory.map(item => item.product_id === productId
                    ? { ...item, retail_prices: data.retail_prices }
                    : item),
            } : current);
        } catch (error) {
            console.error('Error guardando precio de tienda:', error);
            setMensajeGestionTienda(mensajeDeError(error, 'No se pudieron guardar los precios.'));
        }
    };

    const guardarMetodosPago = async (scope: 'store' | 'orvex') => {
        const current = scope === 'store' ? (gestionTienda?.payment_methods ?? []) : metodosPagoOrvex;
        const methods = current.map(({ country, method, label, instructions, enabled }) => ({
            country, method, label, instructions, enabled,
        }));
        if (nuevoMetodoPago.label.trim() && nuevoMetodoPago.instructions.trim()) {
            methods.push({
                ...nuevoMetodoPago,
                label: nuevoMetodoPago.label.trim(),
                instructions: nuevoMetodoPago.instructions.trim(),
            });
        }

        setGuardandoMetodosPago(true);
        setMensajeGestionTienda('');
        setMensajeMetodosPagoOrvex('');
        try {
            const endpoint = scope === 'store' ? '/api/stores/mine/payment-methods' : '/api/admin/payment-methods';
            const response = await apiFetch(endpoint, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({ payment_methods: methods }),
            });
            const data = await response.json();
            if (!response.ok) {
                const errors = Object.values(data.errors ?? {}).flat().filter((message): message is string => typeof message === 'string');
                throw new Error(errors.join(' ') || data.message || 'No se pudieron guardar los métodos de pago.');
            }
            if (scope === 'store') {
                setGestionTienda(current => current ? { ...current, payment_methods: data.payment_methods } : current);
                setMetodosPago(data.payment_methods);
                setMensajeGestionTienda(data.message);
            } else {
                setMetodosPagoOrvex(data.payment_methods);
                setMetodosPago(data.payment_methods);
                setMensajeMetodosPagoOrvex(data.message);
            }
            setNuevoMetodoPago({ country: paisSeleccionado, method: 'bank_transfer', label: '', instructions: '', enabled: true });
        } catch (error) {
            console.error('Error guardando configuración de pagos:', error);
            const message = mensajeDeError(error, 'No se pudieron guardar los métodos de pago.');
            if (scope === 'store') setMensajeGestionTienda(message);
            else setMensajeMetodosPagoOrvex(message);
        } finally {
            setGuardandoMetodosPago(false);
        }
    };

    const cambiarEstadoPedidoTienda = async (orderId: number, action: 'confirm' | 'reject') => {
        const decision = await confirmar({
            titulo: action === 'confirm' ? 'Confirmar pedido' : 'Rechazar pedido',
            mensaje: action === 'confirm'
                ? 'Confirma únicamente después de verificar que el pago llegó a tu cuenta. ¿Ya lo verificaste?'
                : '¿Rechazar el pedido y devolver las unidades al inventario disponible?',
            confirmLabel: action === 'confirm' ? 'Confirmar pedido' : 'Rechazar pedido',
            peligroso: action === 'reject',
            requireInput: action === 'reject',
            inputLabel: 'Motivo del rechazo (observación interna)',
            inputPlaceholder: 'Ej. Pago no recibido',
        });
        if (typeof decision === 'boolean' && !decision) return;
        if (typeof decision === 'string' && !decision.trim()) return;

        try {
            const response = await apiFetch(`/api/stores/mine/orders/${orderId}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({ action }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'No se pudo procesar el pedido.');
            await cargarGestionTienda();
            setMensajeGestionTienda(typeof decision === 'string'
                ? `${data.message} Motivo registrado: ${decision}`
                : data.message);
        } catch (error) {
            console.error('Error procesando pedido de tienda:', error);
            setMensajeGestionTienda(mensajeDeError(error, 'No se pudo procesar el pedido.'));
        }
    };

    const actualizarDatosAdmin = async () => {
        const [dashboardResponse, catalogResponse] = await Promise.all([
            apiFetch('/api/admin/dashboard', { headers: { Accept: 'application/json' } }),
            apiFetch('/api/products'),
        ]);
        if (!dashboardResponse.ok || !catalogResponse.ok) {
            throw new Error('La acción se completó, pero no se pudo actualizar el panel.');
        }

        const [dashboardData, catalogData] = await Promise.all([
            dashboardResponse.json(),
            catalogResponse.json(),
        ]);
        setDashboardAdmin(dashboardData);
        setListaProductos(catalogData.products.map(mapearProductoCatalogo));
    };

    const cargarHistorialAdmin = async (productId: number) => {
        const response = await apiFetch(`/api/admin/products/${productId}/history`, {
            headers: { Accept: 'application/json' },
        });
        if (!response.ok) throw new Error('No fue posible consultar el historial del producto.');
        setHistorialInventarioAdmin(await response.json());
    };

    const abrirGestionInventario = async (product: DashboardAdmin['inventory'][number]) => {
        setProductoAdminActivo(product);
        setCantidadRestock('');
        setMotivoRestock('');
        setPreciosAdmin({
            COP: product.base_price_cop?.toString() ?? '',
            Venezuela: product.country_prices.Venezuela?.toString() ?? '',
            Ecuador: product.country_prices.Ecuador?.toString() ?? '',
            Panamá: product.country_prices.Panamá?.toString() ?? '',
        });
        setConfirmarProductoReal(false);
        setHistorialInventarioAdmin(null);


        try {
            await cargarHistorialAdmin(product.id);
        } catch (error) {
            console.error('Error cargando el historial del producto:', error);
            setMensajeAdmin(mensajeDeError(error, 'No fue posible consultar el historial.'));
        }
    };

    const guardarRestockAdmin = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!productoAdminActivo) return;


        setGuardandoInventarioAdmin(true);
        setMensajeAdmin('');
        try {
            const response = await apiFetch(`/api/admin/products/${productoAdminActivo.id}/restock`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({ quantity: Number(cantidadRestock), reason: motivoRestock }),
            });
            const data = await response.json();
            if (!response.ok) {
                setMensajeAdmin(Object.values(data.errors || {}).flat().join(' ') || data.message || 'No se pudo registrar el restock.');
                return;
            }

            setProductoAdminActivo(current => current ? { ...current, stock: data.product.stock } : current);
            await actualizarDatosAdmin();
            await cargarHistorialAdmin(productoAdminActivo.id);
            setCantidadRestock('');
            setMotivoRestock('');
            setMensajeAdmin(`Restock registrado. Stock actual: ${data.product.stock} unidades.`);
        } catch (error) {
            console.error('Error registrando restock:', error);
            setMensajeAdmin(mensajeDeError(error, 'No fue posible registrar el restock.'));
        } finally {
            setGuardandoInventarioAdmin(false);
        }
    };

    const guardarPreciosAdmin = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!productoAdminActivo) return;


        setGuardandoInventarioAdmin(true);
        setMensajeAdmin('');
        try {
            const response = await apiFetch(`/api/admin/products/${productoAdminActivo.id}/prices`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    base_price_cop: Number(preciosAdmin.COP),
                    country_prices: {
                        Venezuela: preciosAdmin.Venezuela ? Number(preciosAdmin.Venezuela) : null,
                        Ecuador: preciosAdmin.Ecuador ? Number(preciosAdmin.Ecuador) : null,
                        Panamá: preciosAdmin.Panamá ? Number(preciosAdmin.Panamá) : null,
                    },
                    confirm_as_real: confirmarProductoReal,
                }),
            });
            const data = await response.json();
            if (!response.ok) {
                setMensajeAdmin(Object.values(data.errors || {}).flat().join(' ') || data.message || 'No se pudieron guardar los precios.');
                return;
            }

            setProductoAdminActivo(current => current ? {
                ...current,
                base_price_cop: data.product.base_price_cop,
                country_prices: data.product.country_prices,
                is_demo: data.product.is_demo,
                stock: data.product.stock,
            } : current);
            setConfirmarProductoReal(false);
            await actualizarDatosAdmin();
            await cargarHistorialAdmin(productoAdminActivo.id);
            setMensajeAdmin('Precios guardados. Se registró el historial de los cambios.');
        } catch (error) {
            console.error('Error guardando precios del producto:', error);
            setMensajeAdmin(mensajeDeError(error, 'No fue posible guardar los precios.'));
        } finally {
            setGuardandoInventarioAdmin(false);
        }
    };

    const procesarPedidoAdmin = async (orderId: number, action: 'confirm' | 'reject') => {

        setOrdenProcesandose(orderId);
        setMensajeAdmin('');
        try {
            const response = await apiFetch(`/api/admin/orders/${orderId}/${action}`, {
                method: 'PATCH',
                headers: { Accept: 'application/json' },
            });
            const data = await response.json();
            if (!response.ok) {
                const errors = Object.values(data.errors || {}).flat().join(' ');
                setMensajeAdmin(errors || data.message || 'No se pudo procesar el pedido.');
                return;
            }

            const [dashboardResponse, catalogResponse] = await Promise.all([
                apiFetch('/api/admin/dashboard', { headers: { Accept: 'application/json' } }),
                apiFetch('/api/products'),
            ]);
            if (!dashboardResponse.ok || !catalogResponse.ok) {
                throw new Error('La acción se completó, pero no se pudo actualizar el panel.');
            }
            const [dashboardData, catalogData] = await Promise.all([
                dashboardResponse.json(),
                catalogResponse.json(),
            ]);
            setDashboardAdmin(dashboardData);
            setListaProductos(catalogData.products.map(mapearProductoCatalogo));
            setPedidoReciboAdminId(action === 'confirm' ? orderId : null);
            setMensajeAdmin(action === 'confirm'
                ? `Venta ${data.order.number} confirmada. Inventario actualizado.${data.store?.slug ? ` Tienda activada: /${data.store.slug}.` : ''}`
                : 'Pedido rechazado; el inventario no cambió.');
        } catch (error) {
            console.error('Error procesando el pedido:', error);
            setMensajeAdmin(mensajeDeError(error, 'No fue posible procesar el pedido.'));
        } finally {
            setOrdenProcesandose(null);
        }
    };

    /** Relanza el checkout Wompi con firma SHA-256 para un pedido pendiente. */
    const pagarPedidoPendiente = async (pedido: PedidoAdmin): Promise<void> => {
        setMensajePedido('');
        try {
            const respuesta = await apiFetch(`/api/orders/${pedido.id}/wompi/checkout`, {
                method: 'POST', headers: { Accept: 'application/json' },
            });
            const datos = await respuesta.json();
            if (! respuesta.ok) {
                setMensajePedido(datos.message ?? 'No fue posible iniciar el pago.');
                return;
            }
            setWompiOrderId(pedido.id);
            setWompiCheckout(datos as WompiCheckoutData);
        } catch {
            setMensajePedido('No fue posible conectar con Wompi.');
        }
    };

    const cancelarPedidoB2C = async (pedido: PedidoAdmin): Promise<void> => {
        try {
            const respuesta = await apiFetch(`/api/orders/${pedido.id}/cancel`, {
                method: 'PATCH', headers: { Accept: 'application/json' },
            });
            const datos = await respuesta.json();
            setMensajePedido(datos.message ?? (respuesta.ok ? 'Pedido cancelado.' : 'No se pudo cancelar.'));
            if (respuesta.ok) {
                setPedidosCliente(current => current.map(p => p.id === pedido.id ? (datos.order as PedidoAdmin) : p));
            }
        } catch {
            setMensajePedido('No se pudo cancelar el pedido.');
        }
    };

    const volverAComprarPedido = (pedido: PedidoAdmin): void => {
        setCarritoScope('orvex');
        setCarrito(pedido.items.filter(item => item.product_id).map(item => {
            const producto = listaProductos.find(p => p.id === item.product_id);
            const precio = producto ? calcularPrecioFinal(producto) ?? item.unit_price : item.unit_price;
            const base: Producto = producto ?? {
                id: item.product_id, nombre: item.name, referencia: item.reference, categoria: '',
                precioBaseCOP: item.unit_price, preciosPorPais: {}, stock: 99, imagen: '',
                descripcion: '', marca: '', esDemo: false, enPromocion: false, porcentajeDescuento: 0,
                estado: 'Nuevo', especificaciones: {}, caracteristicas: [],
            };
            return { producto: base, cantidad: item.quantity, precioFinal: precio };
        }));
        setCarritoAbierto(true);
        setMensajePedido('Productos agregados al carrito.');
    };

    const abrirRecibo = async (orderId: number, admin = false) => {
        setCargandoRecibo(true);
        setErrorRecibo('');
        const receiptEndpoint = admin
            ? `/api/admin/orders/${orderId}/receipt`
            : `/api/orders/${orderId}/receipt`;
        const intentos = admin ? 1 : 4;
        try {
            for (let intento = 0; intento < intentos; intento += 1) {
                const response = await apiFetch(receiptEndpoint, {
                    headers: { Accept: 'application/json' },
                });
                const data = await response.json().catch(() => ({}));
                if (response.ok) {
                    setReciboActivo((data as { receipt?: { snapshot?: ReceiptSnapshot } }).receipt?.snapshot as ReceiptSnapshot);
                    setVistaActual('recibo');
                    return;
                }
                const mensaje = (data as { message?: string }).message || 'El comprobante todavía no está disponible.';
                if (response.status === 404 && intento < intentos - 1) {
                    await new Promise(resolve => window.setTimeout(resolve, 1500));
                    continue;
                }
                throw new Error(mensaje);
            }
        } catch (error) {
            console.error('Error consultando comprobante comercial:', error);
            setErrorRecibo(mensajeDeError(error, 'No fue posible consultar el comprobante.'));
        } finally {
            setCargandoRecibo(false);
        }
    };

    const eliminarItemCarrito = (id: number) => {
        setCarrito(prev => prev.filter(item => item.producto.id !== id));
    };

    const vaciarCarritoParaTiendaActual = () => {
        setCarrito([]);
        setCarritoScope(scopeCarritoActual());
        setRefCode(null);
        setMensajePedido('');
        setMensajePedidoTienda('');
    };

    const cambiarCantidadItemCarrito = (id: number, delta: number) => {
        setCarrito(prev => prev
            .map(item => item.producto.id === id ? { ...item, cantidad: Math.max(0, item.cantidad + delta) } : item)
            .filter(item => item.cantidad > 0));
    };

    const requerirLoginParaComprar = () => {
        try {
            localStorage.setItem('orvex_cart_checkout_pending', '1');
        } catch {
            // Sin localStorage el carrito sigue en memoria; el flujo continúa igual.
        }
        setCarritoAbierto(false);
        setVistaActual('login');
    };

    const limpiarFiltros = () => {
        setCategoriaFiltro('Todas');
        setPrecioMin(0);
        setPrecioMax(15000000);
        setSoloDisponibles(false);
        setBusqueda('');
    };

    const seleccionarCategoria = (category: string) => {
        setCategoriaFiltro(category);
        setPrecioMin(0);
        setPrecioMax(15000000);
        setSoloDisponibles(false);
        setBusqueda('');
        window.setTimeout(() => document.getElementById('catalog-results')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }), 40);
    };

    const crearComisionista = async (event: React.FormEvent) => {
        event.preventDefault();
        if (commissionersAdmin.length > 0) {
            setCommissionerAdminMessage('ORVEX Principal ya tiene un comisionista activo. Revoca esa asignación antes de reemplazarlo.');
            return;
        }

        setSavingCommissioner(true);
        setCommissionerAdminMessage('');
        setCommissionerCredential(null);
        try {
            const response = await apiFetch('/api/admin/commissioners', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    full_name: commissionerNameDraft.trim(),
                    email: commissionerEmailDraft.toLowerCase().trim(),
                    document_id: commissionerDocumentDraft.trim(),
                }),
            });
            const data = await response.json();
            if (!response.ok) {
                const errors = Object.values(data.errors ?? {}).flat().filter((message): message is string => typeof message === 'string');
                throw new Error(errors.join(' ') || data.message || 'No se pudo crear el comisionista.');
            }

            setCommissionersAdmin(current => current.some(item => item.id === data.commissioner.id)
                ? current.map(item => item.id === data.commissioner.id ? data.commissioner : item)
                : [...current, data.commissioner]);
            setCommissionerCredential({
                name: data.commissioner.name,
                email: data.commissioner.email,
                storeUrl: data.commissioner.store?.url ?? '/',
            });
            setCommissionerAdminMessage('Comisionista asignado exclusivamente a ORVEX Principal. Enviamos las credenciales al correo indicado.');
            setCommissionerNameDraft('');
            setCommissionerEmailDraft('');
            setCommissionerDocumentDraft('');
        } catch (error) {
            console.error('Error creando cuenta de comisionista:', error);
            setCommissionerAdminMessage(mensajeDeError(error, 'No se pudo crear el comisionista.'));
        } finally {
            setSavingCommissioner(false);
        }
    };

    const revocarComisionistaPrincipal = async (commissionerId: number) => {
        setSavingCommissioner(true);
        setCommissionerAdminMessage('');
        try {
            const response = await apiFetch(`/api/admin/commissioners/${commissionerId}`, {
                method: 'DELETE',
                headers: { Accept: 'application/json' },
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'No se pudo revocar la asignación.');
            setCommissionersAdmin(current => current.filter(item => item.id !== commissionerId));
            setCommissionerAdminMessage(data.message || 'Asignación revocada.');
        } catch (error) {
            console.error('Error revocando asignación del comisionista:', error);
            setCommissionerAdminMessage(mensajeDeError(error, 'No se pudo revocar la asignación.'));
        } finally {
            setSavingCommissioner(false);
        }
    };

    const cambiarPasswordComisionista = async (event: React.FormEvent) => {
        event.preventDefault();
        setCommissionerPasswordError('');
        if (commissionerNewPassword !== commissionerNewPasswordConfirmation) {
            setCommissionerPasswordError('La nueva contraseña y su confirmación no coinciden.');
            return;
        }

        setCommissionerPasswordSaving(true);
        try {
            const response = await apiFetch('/api/auth/change-password', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    current_password: commissionerCurrentPassword,
                    password: commissionerNewPassword,
                    password_confirmation: commissionerNewPasswordConfirmation,
                }),
            });
            const data = await response.json();
            if (!response.ok) {
                const errors = Object.values(data.errors ?? {}).flat().filter((message): message is string => typeof message === 'string');
                setCommissionerPasswordError(errors.join(' ') || data.message || 'No se pudo cambiar la contraseña.');
                return;
            }

            setUsuarioAutenticado(current => current ? { ...current, debeCambiarPassword: false } : current);
            setCommissionerCurrentPassword('');
            setCommissionerNewPassword('');
            setCommissionerNewPasswordConfirmation('');
            setVistaActual('tienda');
        } catch (error) {
            console.error('Error cambiando contraseña temporal:', error);
            setCommissionerPasswordError('No fue posible conectar con ORVEX para cambiar la contraseña.');
        } finally {
            setCommissionerPasswordSaving(false);
        }
    };

    const procesarSolicitudB2B = async (id: number, decision: 'approve' | 'reject', reason?: string) => {

        try {
            const response = await apiFetch(`/api/admin/requests/${id}/${decision}`, {
                method: 'PATCH',
                headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
                body: JSON.stringify({ reason }),
            });
            const data = await response.json();
            if (!response.ok) {
                setMensajeAdmin(data.message || 'No se pudo procesar la solicitud.');
                return;
            }

            setSolicitudesB2B(current => current.filter(solicitud => solicitud.id !== id));
            setMensajeAdmin(decision === 'approve'
                ? `Tienda aprobada y activada: /${data.store.slug}. Se notificó por correo.`
                : 'Solicitud B2B rechazada y titular notificado por correo.');
        } catch (error) {
            console.error('Error procesando solicitud B2B:', error);
            setMensajeAdmin('No se pudo conectar con el servidor para procesar la solicitud.');
        }
    };

    const cerrarSesion = async () => {
        registrarCierreSesion();
        try {
            await apiFetch('/api/auth/logout', {
                method: 'POST',
                headers: { Accept: 'application/json' },
            });
        } catch (error) {
            console.error('No fue posible revocar la sesión en el servidor:', error);
        }
        limpiarPartnerStore();
        localStorage.removeItem('orvex_tienda_id');
        localStorage.removeItem('orvex_cart');
        setCarrito([]);
        limpiarSesionLocal();
        setUsuarioAutenticado(null);
        setVistaActualState('tienda');
        window.history.replaceState(null, '', '/');
    };

    const manejarAgregarProductoSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (usuarioAutenticado?.rol !== 'Administrador' || publicandoProducto) {
            setMostrarModalAgregarProd(false);
            return;
        }
        const category = categoriasProducto.find(item => item.name === nuevoProdCat);
        if (!category) {
            aviso('No se pudo identificar la categoría seleccionada.');
            return;
        }

        const technicalSpecs = [
            nuevoProdGarantia && { name: 'Garantía', value: nuevoProdGarantia },
            nuevoProdOrigen && { name: 'Origen', value: nuevoProdOrigen },
        ].filter((spec): spec is { name: string; value: string } => Boolean(spec));

        const payload = new FormData();
        payload.append('name', nuevoProdNombre);
        payload.append('reference', nuevoProdReferencia);
        payload.append('product_category_id', String(category.id));
        payload.append('base_price_cop', nuevoProdPrecio);
        payload.append('country_prices[Venezuela]', nuevoProdPreciosPais.Venezuela);
        payload.append('country_prices[Ecuador]', nuevoProdPreciosPais.Ecuador);
        payload.append('country_prices[Panamá]', nuevoProdPreciosPais.Panamá);
        payload.append('stock', nuevoProdStock || '0');
        payload.append('description', nuevoProdDesc);
        technicalSpecs.forEach((spec, index) => {
            payload.append(`technical_specs[${index}][name]`, spec.name);
            payload.append(`technical_specs[${index}][value]`, spec.value);
        });
        if (nuevoProdImgFile) {
            payload.append('image', nuevoProdImgFile);
        } else if (nuevoProdImg) {
            payload.append('image_url', nuevoProdImg);
        }

        setPublicandoProducto(true);
        try {
            const response = await apiFetch('/api/admin/products', {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                },
                body: payload
            });

            const data = await response.json();

            if (response.ok) {
                setListaProductos(prev => [mapearProductoCatalogo(data.product), ...prev]);
                setMostrarModalAgregarProd(false);
                setNuevoProdNombre('');
                setNuevoProdReferencia('');
                setNuevoProdPrecio('');
                setNuevoProdPreciosPais({ Venezuela: '', Ecuador: '', Panamá: '' });
                setNuevoProdStock('');
                setNuevoProdDesc('');
                setNuevoProdImg('');
                setNuevoProdImgFile(null);
                setNuevoProdImgPreview('');
                setNuevoProdGarantia('');
                setNuevoProdOrigen('');
                aviso('Producto guardado en el catálogo de ORVEX.');
            } else {
                aviso('Error al guardar el producto: ' + (data.message || 'Verifique sus permisos'));
            }
        } catch (error) {
            console.error('Error al guardar producto:', error);
            aviso('Error de conexión al servidor.');
        } finally {
            setPublicandoProducto(false);
        }
    };

    const crearCategoriaAdmin = async (name: string, description: string): Promise<boolean> => {
        setCreandoCategoriaAdmin(true);
        setErrorCategoriaAdmin('');
        try {
            const response = await apiFetch('/api/admin/categories', {
                method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, description }),
            });
            const data = await response.json();
            if (!response.ok || !data.category) {
                setErrorCategoriaAdmin(data.message ?? 'No fue posible crear la categoría.');
                return false;
            }
            const categoria = data.category as CategoriaProducto;
            setCategoriasProducto(current => [...current, categoria]);
            setNuevoProdCat(categoria.name);
            return true;
        } catch {
            setErrorCategoriaAdmin('No fue posible conectar con el servidor.');
            return false;
        } finally { setCreandoCategoriaAdmin(false); }
    };

    const actualizarImagenCatalogo = async (productoId: number, file: File) => {

        const formData = new FormData();
        formData.append('image', file);
        setImagenProductoSubiendoId(productoId);
        setMensajeAdmin('');

        try {
            const response = await apiFetch(`/api/admin/products/${productoId}/image`, {
                method: 'POST',
                headers: { Accept: 'application/json' },
                body: formData,
            });
            const data = await response.json();
            if (!response.ok) {
                const errors = Object.values(data.errors ?? {}).flat().filter((message): message is string => typeof message === 'string');
                setMensajeAdmin(errors.join(' ') || data.message || 'No se pudo actualizar la imagen oficial.');
                return;
            }

            setListaProductos(current => current.map(product =>
                product.id === productoId ? { ...product, imagen: data.image_url } : product,
            ));
            setMensajeAdmin(data.message);
        } catch (error) {
            console.error('Error actualizando imagen del catálogo:', error);
            setMensajeAdmin('No fue posible conectar con ORVEX para actualizar la imagen.');
        } finally {
            setImagenProductoSubiendoId(null);
        }
    };

    const actualizarImagenTienda = async (productoId: number, file: File) => {

        const formData = new FormData();
        formData.append('image', file);
        setImagenProductoSubiendoId(productoId);
        setMensajeImagenTienda('');

        try {
            const response = await apiFetch(`/api/stores/mine/inventory/${productoId}/image`, {
                method: 'POST',
                headers: { Accept: 'application/json' },
                body: formData,
            });
            const data = await response.json();
            if (!response.ok) {
                const errors = Object.values(data.errors ?? {}).flat().filter((message): message is string => typeof message === 'string');
                setMensajeImagenTienda(errors.join(' ') || data.message || 'No se pudo actualizar la imagen de tu tienda.');
                return;
            }

            setListaProductos(current => current.map(product =>
                product.id === productoId ? { ...product, imagen: data.image_url } : product,
            ));
            setMensajeImagenTienda(data.message);
        } catch (error) {
            console.error('Error actualizando imagen de la tienda B2B:', error);
            setMensajeImagenTienda('No fue posible conectar con ORVEX para actualizar la imagen.');
        } finally {
            setImagenProductoSubiendoId(null);
        }
    };

    const listaFiltrada = listaProductos.filter(p => {
        const textoProducto = normalizarTexto([
            p.id,
            p.nombre,
            p.referencia,
            p.categoria,
            p.descripcion,
            ...Object.values(p.especificaciones),
            ...p.caracteristicas,
        ].join(' '));
        const terminosBusqueda = normalizarTexto(busqueda).trim().split(/\s+/).filter(Boolean);
        const coincideTexto = terminosBusqueda.every(termino => textoProducto.includes(termino));
        const coincideCategoria = categoriaFiltro === 'Todas' || p.categoria === categoriaFiltro;
        const coincideMarca = !marcaFiltro || normalizarTexto(p.marca).startsWith(normalizarTexto(marcaFiltro));
        const coincideColor = !colorFiltro || normalizarTexto(textoProducto).includes(normalizarTexto(colorFiltro));
        const precioLocal = calcularPrecioFinal(p);
        const coincideModalidad = modalidadFiltro === 'todos'
            || (modalidadFiltro === 'detal' && precioLocal !== null)
            || (modalidadFiltro === 'lote' && Boolean(p.especificaciones['Unidades por lote']));
        const filtroPrecioActivo = precioMin > 0 || precioMax !== 15000000;
        const coincidePrecio = precioLocal === null
            ? !filtroPrecioActivo
            : precioLocal >= precioMin && precioLocal <= precioMax;
        const coincideDisponibilidad = !soloDisponibles || p.stock > 0;

        return coincideTexto && coincideCategoria && coincideMarca && coincideColor && coincideModalidad && coincidePrecio && coincideDisponibilidad;
    }).sort((a, b) => {
        const precioA = calcularPrecioFinal(a);
        const precioB = calcularPrecioFinal(b);
        if (ordenamiento === 'menor-precio') return (precioA ?? Number.MAX_SAFE_INTEGER) - (precioB ?? Number.MAX_SAFE_INTEGER);
        if (ordenamiento === 'mayor-precio') return (precioB ?? -1) - (precioA ?? -1);
        if (ordenamiento === 'mas-vendidos') return b.stock - a.stock;
        if (ordenamiento === 'recientes') return b.id - a.id;
        return 0;
    });
    const sugerenciasBusqueda = busqueda.trim().length < 2
        ? []
        : listaProductos
            .filter(producto => normalizarTexto(`${producto.nombre} ${producto.referencia} ${producto.categoria}`).includes(normalizarTexto(busqueda.trim())))
            .slice(0, 5);
    const subtotalCarrito = carrito.reduce((total, item) => {
        const precio = calcularPrecioFinal(item.producto);
        return total + (precio === null ? 0 : precio * item.cantidad);
    }, 0);
    const esTiendaPropia = Boolean(
        tiendaB2B
        && usuarioAutenticado?.rol === 'Cliente'
        && usuarioAutenticado.tienda?.slug === tiendaB2B.slug,
    );
    const esColombiaPais = paisSeleccionado === 'Colombia' || (paisSeleccionado as string) === 'CO';
    const metodosPagoDisponibles = metodosPago.filter(method => method.country === paisSeleccionado && method.enabled);
    // Colombia: Wompi Bancolombia está siempre disponible por defecto (Sandbox/Producción),
    // aunque no haya filas manuales en store_payment_methods.
    const wompiColombiaActivo = esColombiaPais;
    const wompiMethodId = (() => {
        const db = metodosPagoDisponibles.find(method => method.method === 'wompi');
        return db?.id ?? -1; // -1 = Wompi implícito (sin fila en BD)
    })();
    useEffect(() => {
        const seleccionValida = metodosPagoDisponibles.some(method => method.id === metodoPagoSeleccionadoId)
            || (esColombiaPais && metodoPagoSeleccionadoId === wompiMethodId);
        if (!seleccionValida) {
            setMetodoPagoSeleccionadoId(
                esColombiaPais ? wompiMethodId : (metodosPagoDisponibles[0]?.id ?? null),
            );
        }
    }, [paisSeleccionado, metodosPago, metodoPagoSeleccionadoId, esColombiaPais, wompiMethodId]);

    const getVentasVendedor = () => {
        if (!usuarioAutenticado) return [];
        return historialVentas.filter(v => v.asesor.includes(usuarioAutenticado.idCorporativo));
    };

    const esPanelAdmin = vistaActual === 'admin' && usuarioAutenticado?.rol === 'Administrador';
    const esComisionista = usuarioAutenticado?.rol === 'Comisionista';
    const modoConsultaComisionista = esComisionista && !usuarioAutenticado.debeCambiarPassword && vistaActual === 'tienda';
    const enlaceVentaComisionista = commissionerDashboard?.referral_url
        ?? (commissionerDashboard?.ref_code
            ? `${window.location.origin}${commissionerDashboard.store?.slug ? `/${encodeURIComponent(commissionerDashboard.store.slug)}` : '/'}?ref=${encodeURIComponent(commissionerDashboard.ref_code)}`
            : '');
    const nombreTiendaComisionista = usuarioAutenticado?.tiendaComisionista?.name
        ?? commissionerDashboard?.store?.name
        ?? 'ORVEX Principal (Catálogo Oficial)';
    const copiarEnlaceVentaComisionista = async (): Promise<void> => {
        if (!enlaceVentaComisionista) return;
        try {
            await navigator.clipboard.writeText(enlaceVentaComisionista);
        } catch {
            const input = document.createElement('textarea');
            input.value = enlaceVentaComisionista;
            document.body.appendChild(input);
            input.select();
            const copiado = document.execCommand('copy');
            input.remove();
            if (!copiado) {
                aviso('No se pudo copiar automáticamente. Selecciona y copia el enlace mostrado.');
                return;
            }
        }
        aviso('Enlace de venta copiado. Compártelo con tus clientes.');
    };
    // El comprador B2C (Cliente Ordinario) usa el Header público con su menú
    // y el panel 100% B2C; el CustomerShell B2B queda solo para mayoristas.
    const esPanelCliente = (vistaActual === 'cliente' || vistaActual === 'store-owner') && usuarioAutenticado?.rol !== 'Cliente Ordinario'
    const esPanelB2BGestion = usuarioAutenticado?.rol === 'Cliente' && (vistaActual === 'cliente' || vistaActual === 'store-owner' || ['/account', '/my-store', '/mi-tienda', '/store-admin'].some(p => window.location.pathname === p || window.location.pathname.startsWith(p + '/')))
        && usuarioAutenticado?.rol === 'Cliente';
    const esVistaPreviaMayorista = usuarioAutenticado?.rol === 'Cliente'
        && Boolean(tiendaB2B && usuarioAutenticado.tienda?.slug === tiendaB2B.slug);
    const soloConsultaCatalogo = esComisionista || esVistaPreviaMayorista;
    const premiumHome = true;
    const premiumHomeProducts: WholesaleProduct[] = listaFiltrada.map(producto => ({
        id: producto.id,
        name: producto.nombre,
        reference: producto.referencia,
        category: producto.categoria,
        price: calcularPrecioFinal(producto),
        stock: producto.stock,
        image: producto.imagen,
        brand: producto.marca,
        lotSize: Number(producto.especificaciones['Unidades por lote']?.match(/\d+/)?.[0] ?? 0) || null,
        discount: producto.enPromocion ? producto.porcentajeDescuento : undefined,
    }));
    const advancedFilterState: FilterState = {
        search: busqueda,
        category: (Object.keys(advancedCategoryMap) as FilterCategory[]).find(key => advancedCategoryMap[key] === categoriaFiltro) ?? 'Todas',
        brand: marcaFiltro,
        color: colorFiltro,
        priceMode: modalidadFiltro,
        sort: ordenamiento as FilterSort,
    };
    const handleAdvancedFilterChange = (nextFilter: FilterState) => {
        const category = (Object.keys(advancedCategoryMap) as FilterCategory[]).find(key => advancedCategoryMap[key] === nextFilter.category) ?? 'Todas';
        patchFilters({ search: nextFilter.search, category, brand: nextFilter.brand, color: nextFilter.color });
        setModalidadFiltro(nextFilter.priceMode);
        setOrdenamiento(nextFilter.sort);
    };
    const clearAdvancedFilters = () => {
        patchFilters({ search: '', category: 'Todas', brand: '', color: '' });
        setModalidadFiltro('todos');
        setPrecioMin(0);
        setPrecioMax(15000000);
        setSoloDisponibles(false);
        setOrdenamiento('relevancia');
    };
    const irAlInicioTienda = () => {
        clearAdvancedFilters();
        setBusqueda('');
        setVistaActual('tienda');
        if (tiendaB2B && !esRolInterno(usuarioAutenticado?.rol)) {
            window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
            return;
        }
        // El logo de ORVEX siempre vuelve al catálogo oficial y limpia
        // cualquier tienda aliada activa (incluido el sticky partner lock).
        setTiendaB2B(null);
        limpiarPartnerStore();
        if (window.location.pathname !== '/') {
            window.location.assign('/');
            return;
        }
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    const enviarBusqueda = () => {
        setVistaActual('tienda');
        window.setTimeout(() => document.getElementById('catalog-results')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }), 0);
    };
    const seleccionarMarca = (brand: string) => {
        setMarcaFiltro(brand);
        setVistaActual('tienda');
        window.setTimeout(() => document.getElementById('catalog-results')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }), 0);
    };
    const alternarFavorito = (productId: number) => {
        setFavoritos(current => current.includes(productId) ? current.filter(id => id !== productId) : [...current, productId]);
    };
    const guardarConfiguracion = async (values: BrandSettings) => {
        setSettingsSaving(true);
        setSettingsMessage('');
        try {
            const response = await apiFetch('/api/admin/settings', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(values),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'No fue posible guardar la personalización.');
            await refreshBranding();
            setSettingsMessage('Personalización guardada correctamente.');
        } catch (error) {
            setSettingsMessage(mensajeDeError(error, 'No fue posible guardar.'));
        } finally {
            setSettingsSaving(false);
        }
    };

    const subirLogo = async (file: File) => {
        setSettingsSaving(true);
        setSettingsMessage('');
        try {
            const formData = new FormData();
            formData.append('logo', file);
            const response = await apiFetch('/api/admin/settings/logo', {
                method: 'POST',
                headers: { Accept: 'application/json' },
                body: formData,
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'No fue posible subir el logo.');
            await refreshBranding();
            setSettingsMessage('Logo actualizado correctamente.');
        } catch (error) {
            setSettingsMessage(mensajeDeError(error, 'No fue posible subir el logo.'));
        } finally {
            setSettingsSaving(false);
        }
    };

    const navegarPanelAdmin = (section: AdminSection) => {
        const cambioVista = vistaActual !== 'admin';
        const seccionNormalizada: AdminSection = section === 'catalog' ? 'inventory' : section;
        setAdminSection(seccionNormalizada);
        if (cambioVista) {
            setVistaActualState('admin');
            try { localStorage.setItem('orvex_last_view', 'admin'); } catch { /* Persistencia opcional */ }
        }
        const url = new URL(window.location.href);
        url.pathname = '/admin';
        url.searchParams.set('tab', seccionNormalizada);
        window.history.pushState({ orvexView: 'admin', adminSection: seccionNormalizada }, '', `${url.pathname}${url.search}${url.hash}`);
        setAdminDrawerOpen(false);
        setNotificacionesAbiertas(false);
        if (seccionNormalizada === 'inventory') {
            window.setTimeout(() => document.getElementById('admin-section-inventory')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
            return;
        }
        window.setTimeout(() => document.getElementById(`admin-section-${seccionNormalizada}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
    };
    const navegarPanelCliente = (section: CustomerSection) => {
        setCustomerSection(section);
        setCustomerDrawerOpen(false);
        setNotificacionesAbiertas(false);
        if (section === 'store') {
            void cargarGestionTienda();
            return;
        }
        if (vistaActual === 'store-owner') setVistaActual('cliente');
        window.setTimeout(() => document.getElementById(`customer-section-${section}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
    };

    useEffect(() => {
        if (usuarioAutenticado?.rol === 'Cliente' && vistaActual === 'cliente' && !gestionTienda && !cargandoGestionTienda) {
            void cargarGestionTienda();
        }
    }, [usuarioAutenticado?.rol, usuarioAutenticado?.tienda?.slug, vistaActual]);

    useEffect(() => {
        // REGLA ESTRICTA: la raíz '/' es siempre el catálogo oficial ORVEX.
        // Nunca se redirige desde '/' a una subtienda, aunque haya partner
        // guardado o el usuario tenga una tienda referida.
        if (window.location.pathname === '/') return;
        const slug = slugDeRuta(window.location.pathname);
        const esDuenoOAdmin = ['Administrador', 'Cliente', 'Comisionista', 'Proveedor', 'Vendedor'].includes(usuarioAutenticado?.rol ?? '');
        if (slug && esSlugTienda(slug) && ! esDuenoOAdmin) {
            fijarPartnerStore(slug);
        }
    }, [usuarioAutenticado]);

    const abrirCentroLegal = (slug: LegalSlug) => {
        if (!legalOpen) setLegalReturnPath(`${window.location.pathname}${window.location.search}${window.location.hash}`);
        window.history.pushState({ orvexLegal: true }, '', `/legal/${slug}`);
        setLegalSlug(slug);
        setLegalOpen(true);
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    const navegarCentroLegal = (slug: LegalSlug) => {
        window.history.pushState({ orvexLegal: true }, '', `/legal/${slug}`);
        setLegalSlug(slug);
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    const cerrarCentroLegal = () => {
        window.history.replaceState({}, '', legalReturnPath || (modoApp ? '/?app=b2c' : '/'));
        setLegalOpen(false);
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    };

    useEffect(() => {
        const syncLegalRoute = () => {
            const slug = legalSlugFromPath(window.location.pathname);
            if (slug) {
                setLegalSlug(slug);
                setLegalOpen(true);
            } else {
                setLegalOpen(false);
            }
        };
        window.addEventListener('popstate', syncLegalRoute);
        return () => window.removeEventListener('popstate', syncLegalRoute);
    }, []);

    if (restaurandoSesion || (esRutaDeTiendaPublica(window.location.pathname) && cargandoCatalogo)) {
        return (
            <div className="orvex-root light-theme" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
                <div style={{ textAlign: 'center' }}>
                    <img src="/media/imagenes/orvex-logo-mark.svg" alt="ORVEX" style={{ width: 96, height: 96, borderRadius: 24 }} />
                    <p style={{ marginTop: 14, fontSize: 12, fontWeight: 800, letterSpacing: 2, color: '#92400e' }}>PREPARANDO TU ESPACIO…</p>
                </div>
            </div>
        );
    }

    if (legalOpen) {
        return <div className="orvex-root light-theme"><LegalCenterView slug={legalSlug} onNavigate={navegarCentroLegal} onClose={cerrarCentroLegal} /></div>;
    }

    if (modoApp) {
        const slugApp = slugDeRuta(window.location.pathname);
        if (slugApp) {
            return (
                <MobileStorefrontView
                    slug={slugApp}
                    pais={paisSeleccionado as Parameters<typeof MobileStorefrontView>[0]['pais']}
                    onVolver={() => window.location.assign('/?app=b2c')}
                    puedeVolver={false}
                    usuario={usuarioAutenticado}
                    datosEntrega={datosEntrega}
                    onDatosEntregaChange={setDatosEntrega}
                    municipios={municipios99}
                    onRequireLogin={() => { try { localStorage.setItem('orvex_cart_checkout_pending', '1'); } catch {} window.location.assign('/?app=b2c'); }}
                    onAbrirRecibo={(orderId) => { window.location.assign(`/?app=b2c&receipt=${orderId}`); }}
                />
            );
        }
        return (
            <>
            {bloqueoApp && (
                <div className="m-lock" role="alertdialog" aria-modal="true">
                    <div className="m-lock-card">
                        <div className="m-lock-icon">🔒</div>
                        <h2>Acceso restringido</h2>
                        <p>Esta aplicación móvil es exclusiva para compras al detal B2C. Para gestión B2B o Administración ingresa desde el portal web.</p>
                        <button type="button" onClick={() => {
                            setBloqueoApp(false);
                            sessionStorage.removeItem('orvex_app_b2c');
                            setModoApp(false);
                            void cerrarSesion();
                        }}>Entendido, cerrar sesión</button>
                    </div>
                </div>
            )}
            <MobileB2CAppShell
                productos={listaProductos}
                categorias={categoriasProducto}
                pais={paisSeleccionado as PaisApp}
                onPaisChange={p => setPaisSeleccionado(p)}
                carrito={carrito}
                onAgregar={(producto, cantidad = 1) => {
                    for (let i = 0; i < cantidad; i++) agregarAlCarrito(producto);
                }}
                onCambiarCantidad={cambiarCantidadItemCarrito}
                onEliminar={eliminarItemCarrito}
                onPagar={async (metodoId, ciudad, selectedIds) => {
                    await enviarPedido(false, { channel: 'mobile_app', metodoId, ciudad, selectedIds });
                }}
                metodosPago={metodosPago}
                usuario={usuarioAutenticado}
                datosEntrega={datosEntrega}
                onDatosEntregaChange={setDatosEntrega}
                municipios={municipios99}
                onSesionIniciada={usuario => {
                    setUsuarioAutenticado(usuario);
                    try { localStorage.setItem('orvex_user', JSON.stringify(usuario)); } catch { /* Persistencia opcional */ }
                }}
                onVerPedidos={() => {
                    if (!usuarioAutenticado) {
                        try { localStorage.setItem('orvex_cart_checkout_pending', '1'); } catch {}
                        setVistaActual('login');
                        return;
                    }
                    setPedidosAppAbiertos(true);
                    if (usuarioAutenticado?.rol === 'Cliente Ordinario') {
                        void apiFetch('/api/orders/mine', { headers: { Accept: 'application/json' } })
                            .then(r => r.ok ? r.json() : null)
                            .then(d => setPedidosApp(d?.orders ?? []))
                            .catch(() => setPedidosApp([]));
                    }
                }}
                onEstudio3D={() => {
                    sessionStorage.removeItem('orvex_app_b2c');
                    setModoApp(false);
                    abrirCustomizer('tienda');
                }}
                onLogout={() => {
                    sessionStorage.removeItem('orvex_app_b2c');
                    setModoApp(false);
                    void cerrarSesion();
                }}
                onAbrirChat={() => window.dispatchEvent(new Event('orvex:open-chat'))}
                onOpenLegal={abrirCentroLegal}
            />
            {pedidosAppAbiertos && (
                <div className="m-lock" role="dialog" aria-modal="true" aria-label="Tus pedidos">
                    <div className="m-pedidos">
                        <button type="button" className="m-login-close" aria-label="Cerrar" onClick={() => setPedidosAppAbiertos(false)}><X size={18} /></button>
                        <h2>Mis pedidos y comprobantes</h2>
                        {!usuarioAutenticado && <p>Inicia sesión para ver tus pedidos y facturas.</p>}
                        {usuarioAutenticado && pedidosApp.length === 0 && <p>Aún no tienes compras registradas.</p>}
                        {pedidosApp.map((pedido) => {
                            const pagado = pedido.payment_status === 'paid' || pedido.payment_status === 'approved';
                            const pendientePago = (pedido.status as string) === 'pending_payment' || (!pagado && pedido.payment_status === 'pending');
                            return (
                                <div className="m-pedido" key={pedido.id}>
                                    <strong>{pedido.number}</strong>
                                    <span>{pagado ? 'Pago verificado' : pendientePago ? 'Pendiente de pago' : pedido.status}</span>
                                    <small>{formatearMontoMercado(pedido.total, pedido.currency)}</small>
                                    <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                                        {pendientePago && (
                                            <button type="button" className="m-login-submit" style={{ padding: '8px 12px', fontSize: 13 }} onClick={() => void pagarPedidoPendiente(pedido)}>Completar pago</button>
                                        )}
                                        {(pagado || pedido.receipt) && (
                                            <button type="button" className="m-login-submit" style={{ padding: '8px 12px', fontSize: 13 }} onClick={() => { setPedidosAppAbiertos(false); void abrirRecibo(pedido.id, false); }}>Ver Factura</button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
            {wompiCheckout && (
                <WompiCheckout
                    checkout={wompiCheckout}
                    orderId={wompiOrderId}
                    onCancel={() => { setWompiCheckout(null); setWompiOrderId(null); }}
                    onSuccess={(resultado) => {
                        const orderId = wompiOrderId ?? 0;
                        setWompiCheckout(null);
                        setWompiOrderId(null);
                        if (orderId > 0) { setPedidosAppAbiertos(false); void abrirRecibo(orderId, false); }
                        else setMensajePedido(`Pago aprobado · ${resultado.transactionId}`);
                    }}
                />
            )}
            {vistaActual === 'recibo' && reciboActivo && (
                <div className="m-lock" role="dialog" aria-modal="true" style={{ background: '#FAF8F5', overflow: 'auto' }}>
                    <ReceiptView
                        recibo={reciboActivo}
                        cargando={cargandoRecibo}
                        error={errorRecibo}
                        onPrint={() => window.print()}
                        onBack={() => { setReciboActivo(null); setVistaActual('tienda'); }}
                    />
                </div>
            )}
            <AIChatWidget
                role="b2c"
                userName={usuarioAutenticado?.nombre ?? 'Visitante'}
                currentRoute={window.location.pathname}
                storeName="ORVEX"
            />
            </>
        );
    }

    return (
        <div ref={raizRef} className={`orvex-root light-theme${tiendaB2B && vistaActual === 'tienda' ? ' storefront-scope' : ''}`}>
            {(!premiumHome || vistaActual !== 'tienda') && !esPanelAdmin && !esPanelCliente && !esPanelB2BGestion && vistaActual !== 'login' && vistaActual !== 'customizer' && (
                <Header
                    reduceMotion={reduceMotion}
                    tiendaB2B={tiendaB2B}
                    usuarioAutenticado={usuarioAutenticado}
                    notificaciones={notificaciones}
                    notificacionesAbiertas={notificacionesAbiertas}
                    onToggleNotificaciones={() => setNotificacionesAbiertas(open => !open)}
                    onLogout={() => void cerrarSesion()}
                    onGoToLogin={() => { setMensajeAutenticacion(''); setVistaActual('login'); }}
                    onOpenCart={abrirCarrito}
                    onOpenOrders={() => { setCustomerSection('orders'); setVistaActual('cliente'); }}
                    pais={paisSeleccionado}
                    onPaisChange={cambiarPais}
                    totalCartCount={carrito.reduce((total, item) => total + item.cantidad, 0)}
                    busqueda={busqueda}
                    onBusquedaChange={value => {
                        setBusqueda(value);
                        setVistaActual('tienda');
                        setBuscadorEnfocado(true);
                    }}
                    onSearchSubmit={event => {
                        event.preventDefault();
                        setVistaActual('tienda');
                        setBuscadorEnfocado(false);
                    }}
                    buscadorEnfocado={buscadorEnfocado}
                    onBuscadorEnfocadoChange={setBuscadorEnfocado}
                    sugerenciasBusqueda={sugerenciasBusqueda}
                    onSelectSugerencia={producto => {
                        setBusqueda(producto.nombre);
                        abrirFichaProducto(producto);
                        setBuscadorEnfocado(false);
                    }}
                    listaProductos={listaProductos}
                    categoriasProducto={categoriasProducto}
                    categoriaFiltro={categoriaFiltro}
                    onSelectCategoria={seleccionarCategoria}
                    onSelectView={setVistaActual}
                />
            )}
            {esPanelAdmin && usuarioAutenticado && (
                <AdminShell
                    drawerAbierto={adminDrawerOpen}
                    perfilMenuAbierto={perfilMenuAbierto}
                    perfilMenuRef={perfilMenuRef}
                    adminSection={adminSection}
                    dashboardAdmin={dashboardAdmin}
                    solicitudesCount={solicitudesB2B.length}
                    commissionerExists={commissionersAdmin.length > 0}
                    notificaciones={notificaciones}
                    unreadCount={unreadNotificaciones}
                    readCount={readNotificaciones}
                    notificacionesAbiertas={notificacionesAbiertas}
                    onToggleNotificaciones={() => setNotificacionesAbiertas(open => !open)}
                    onCloseNotificaciones={() => setNotificacionesAbiertas(false)}
                    onChangeNotificaciones={(lista, unread, read) => { setNotificaciones(lista); setUnreadNotificaciones(unread); setReadNotificaciones(read); }}
                    onNotificationNavigate={(module, notification) => {
                        const text = `${notification?.title ?? ''} ${notification?.body ?? ''} ${notification?.summary ?? ''} ${notification?.category ?? ''}`.toLowerCase();
                        const section: AdminSection = /b2b|kyb|mayorista|solicitud/.test(text) ? 'customers'
                            : /stock|inventario|producto|catalog/.test(text) || module === 'catalog' ? 'inventory'
                                : /pedido|venta|despacho|order/.test(text) || module === 'orders' ? 'dispatch'
                                    : module === 'customers' || module === 'inventory' || module === 'dispatch' ? module : 'dashboard';
                        navegarPanelAdmin(section);
                    }}
                    onAbrirDrawer={() => setAdminDrawerOpen(true)}
                    onCerrarDrawer={() => setAdminDrawerOpen(false)}
                    onTogglePerfil={() => setPerfilMenuAbierto(current => !current)}
                    onLogout={() => void cerrarSesion()}
                    onNavegar={navegarPanelAdmin}
                />
            )}
            {esPanelCliente && usuarioAutenticado && (
                <CustomerShell
                    usuario={usuarioAutenticado}
                    notificaciones={notificaciones}
                    notificacionesAbiertas={notificacionesAbiertas}
                    drawerAbierto={customerDrawerOpen}
                    perfilMenuAbierto={perfilMenuAbierto}
                    perfilMenuRef={perfilMenuRef}
                    customerSection={customerSection}
                    onAbrirDrawer={() => setCustomerDrawerOpen(true)}
                    onCerrarDrawer={() => setCustomerDrawerOpen(false)}
                    onToggleNotificaciones={() => setNotificacionesAbiertas(open => !open)}
                    onTogglePerfil={() => setPerfilMenuAbierto(current => !current)}
                    onLogout={() => void cerrarSesion()}
                    onNavegar={navegarPanelCliente}
                    onVolverAlCatalogo={() => { setCustomerDrawerOpen(false); setVistaActual('tienda'); }}
                />
            )}
            <StorefrontShell
                mostrarTrustStrip={vistaActual === 'tienda' || vistaActual === 'store-checkout' || vistaActual === 'store-confirmation'}
                pais={configPais.pais}
                moneda={configPais.moneda}
                nombreTienda={tiendaB2B?.name ?? null}
                pedidoConfirmado={pedidoConfirmado}
                reduceMotion={reduceMotion}
                onCerrarToast={() => setPedidoConfirmado('')}
            />

            <AnimatePresence mode="wait" initial={false}>
            <motion.main
                key={vistaActual}
                className="orvex-main"
                variants={reduceMotion ? undefined : pageVariants}
                initial={reduceMotion ? false : 'hidden'}
                animate={reduceMotion ? undefined : 'visible'}
                exit={reduceMotion ? undefined : 'exit'}
                transition={reduceMotion ? { duration: 0 } : undefined}
            >
                {modoConsultaComisionista && enlaceVentaComisionista && (
                    <section className="comm-catalog-tools" aria-label="Herramientas de venta del comisionista">
                        <div>
                            <strong>Modo consulta de inventario · Comisionista asignado a {nombreTiendaComisionista}</strong>
                            <span>Consulta referencias y stock activo. Comparte tu enlace para atribuir las ventas a tu cuenta.</span>
                        </div>
                        <button type="button" className="comm-catalog-panel-button" onClick={() => window.location.assign('/commissioner/dashboard')}>
                            Volver a mi Panel
                        </button>
                        <button type="button" onClick={() => void copiarEnlaceVentaComisionista()}>
                            <Link2 size={16} aria-hidden="true" /> Copiar enlace de venta
                        </button>
                    </section>
                )}

                {usuarioAutenticado?.rol === 'Cliente' && usuarioAutenticado.tienda?.slug && tiendaB2B?.slug === usuarioAutenticado.tienda.slug && vistaActual === 'tienda' && (
                    <section className="comm-catalog-tools" aria-label="Vista previa de tu tienda pública B2B">
                        <div>
                            <strong>Estás viendo tu tienda pública B2B</strong>
                            <span>Así la ven tus clientes. Puedes volver al panel cuando quieras.</span>
                        </div>
                        <button type="button" className="comm-catalog-panel-button" onClick={() => { window.history.pushState({ orvexView: 'cliente' }, '', '/my-store'); window.dispatchEvent(new PopStateEvent('popstate')); setVistaActualState('cliente'); }}>
                            Volver a gestionar mi tienda
                        </button>
                    </section>
                )}
                {tiendaB2B && vistaActual === 'tienda' && listaProductos.length === 0 && (
                    <section className="storefront-empty-state">
                        <span className="storefront-kicker">TIENDA DE {tiendaB2B.name.toUpperCase()}</span>
                        <h1>{tiendaB2B.name}</h1>
                        <p>Esta tienda ya está lista. Su catálogo se llenará cuando el propietario compre inventario a ORVEX y las unidades sean asignadas a esta tienda.</p>
                        <strong>Sin productos ni stock inicial</strong>
                    </section>
                )}
                {vistaActual === 'login' && (
                    <LoginView
                        mensajeInicial={mensajeAutenticacion}
                        onBackToStore={() => setVistaActual('tienda')}
                        onAuthSuccess={aplicarSesionTrasVerificacion}
                        onOpenLegal={abrirCentroLegal}
                    />
                )}

                {vistaActual === 'commissioner-password' && usuarioAutenticado?.rol === 'Comisionista' && (
                    <section className="commissioner-password-page">
                        <span className="admin-eyebrow">SEGURIDAD DE LA CUENTA</span>
                        <h1>Cambia tu contraseña temporal</h1>
                        <p>Antes de consultar las métricas de tu tienda asignada, crea una contraseña personal de al menos 12 caracteres.</p>
                        {commissionerPasswordError && <p className="admin-status-message" role="alert">{commissionerPasswordError}</p>}
                        <form className="commissioner-password-form" onSubmit={event => void cambiarPasswordComisionista(event)}>
                            <label>Contraseña temporal actual
                                <input type="password" autoComplete="current-password" minLength={8} required value={commissionerCurrentPassword} onChange={event => setCommissionerCurrentPassword(event.target.value)} />
                            </label>
                            <label>Nueva contraseña
                                <input type="password" autoComplete="new-password" minLength={12} required value={commissionerNewPassword} onChange={event => setCommissionerNewPassword(event.target.value)} />
                            </label>
                            <label>Confirmar nueva contraseña
                                <input type="password" autoComplete="new-password" minLength={12} required value={commissionerNewPasswordConfirmation} onChange={event => setCommissionerNewPasswordConfirmation(event.target.value)} />
                            </label>
                            <button className="admin-primary-action" type="submit" disabled={commissionerPasswordSaving}>
                                {commissionerPasswordSaving ? 'Actualizando…' : 'Guardar contraseña y continuar'}
                            </button>
                        </form>
                    </section>
                )}

                {vistaActual === 'comisionista' && usuarioAutenticado?.rol === 'Comisionista' && !usuarioAutenticado.debeCambiarPassword && (
                    <Suspense fallback={<div className="orvex-lazy-fallback" role="status">Cargando panel del comisionista…</div>}>
                        <CommissionerDashboardView
                            usuarioAutenticado={usuarioAutenticado}
                            dashboard={commissionerDashboard}
                            error={commissionerDashboardError}
                        />
                    </Suspense>
                )}

                {vistaActual === 'admin' && tiendaB2B?.slug && (
                    <ShareStoreLink slug={tiendaB2B.slug} nombre={tiendaB2B.name} />
                )}
                {vistaActual === 'admin' && usuarioAutenticado && (
                    <>
                    <Suspense fallback={<div className="orvex-lazy-fallback" role="status">Cargando centro de operaciones…</div>}>
                    <AdminDashboardView
                        usuarioAutenticado={usuarioAutenticado}
                        reduceMotion={reduceMotion}
                        dashboardAdmin={dashboardAdmin}
                        mensajeAdmin={mensajeAdmin}
                        seccionAdmin={adminSection}
                        onMensajeAdmin={setMensajeAdmin}
                        pedidoReciboAdminId={pedidoReciboAdminId}
                        campaignAdminList={campaignAdminList}
                        campaignDraft={campaignDraft}
                        onCampaignDraftChange={setCampaignDraft}
                        campaignImageFile={campaignImageFile}
                        onCampaignImageChange={setCampaignImageFile}
                        campaignSaving={campaignSaving}
                        campaignMessage={campaignMessage}
                        campaignError={campaignError}
                        onSaveCampaign={guardarCampana}
                        onCreateCampaign={abrirNuevaCampana}
                        onDeleteCampaign={campaign => void eliminarCampana(campaign)}
                        categoriasProducto={categoriasProducto}
                        metodosPagoOrvex={metodosPagoOrvex}
                        onMetodosPagoOrvexChange={setMetodosPagoOrvex}
                        mensajeMetodosPagoOrvex={mensajeMetodosPagoOrvex}
                        nuevoMetodoPago={nuevoMetodoPago}
                        onNuevoMetodoPagoChange={setNuevoMetodoPago}
                        guardandoMetodosPago={guardandoMetodosPago}
                        onSavePaymentMethodsOrvex={() => void guardarMetodosPago('orvex')}
                        cotizacionesAdmin={cotizacionesAdmin}
                        preciosCotizacionesAdmin={preciosCotizacionesAdmin}
                        onPreciosCotizacionesChange={setPreciosCotizacionesAdmin}
                        guardandoCotizacionAdmin={guardandoCotizacionAdmin}
                        onUpdateQuoteAdmin={(quote, status) => void actualizarCotizacionAdmin(quote, status)}
                        devolucionesAdmin={devolucionesAdmin}
                        devolucionActualizando={devolucionActualizando}
                        onUpdateReturnAdmin={(returnRequest, status) => void actualizarDevolucionAdmin(returnRequest, status)}
                        commissionersAdmin={commissionersAdmin}
                        commissionerNameDraft={commissionerNameDraft}
                        onCommissionerNameChange={setCommissionerNameDraft}
                        commissionerEmailDraft={commissionerEmailDraft}
                        onCommissionerEmailChange={setCommissionerEmailDraft}
                        commissionerDocumentDraft={commissionerDocumentDraft}
                        onCommissionerDocumentChange={setCommissionerDocumentDraft}
                        commissionerCredential={commissionerCredential}
                        commissionerAdminMessage={commissionerAdminMessage}
                        savingCommissioner={savingCommissioner}
                        onCreateCommissioner={crearComisionista}
                        onRevokeCommissioner={commissionerId => void revocarComisionistaPrincipal(commissionerId)}
                        filtroInventario={filtroInventario}
                        onFiltroInventarioChange={setFiltroInventario}
                        solicitudesB2B={solicitudesB2B}
                        ordenProcesandose={ordenProcesandose}
                        onProcessOrder={(orderId, action) => void procesarPedidoAdmin(orderId, action)}
                        onProcessB2BRequest={(id, decision) => void procesarSolicitudB2B(id, decision)}
                        onOpenReceipt={(orderId, admin) => void abrirRecibo(orderId, admin)}
                        onOpenInventoryManagement={product => void abrirGestionInventario(product)}
                        onOpenAddProductModal={() => {
                            if (usuarioAutenticado?.rol === 'Administrador') abrirCrearProducto();
                        }}
                        onNavigateSection={navegarPanelAdmin}
                    />
                    </Suspense>
                    {usuarioAutenticado?.rol === 'Administrador' && (
                        <SettingsView
                            settings={brandSettings}
                            saving={settingsSaving}
                            message={settingsMessage}
                            onSave={values => void guardarConfiguracion(values)}
                            onUploadLogo={file => void subirLogo(file)}
                        />
                    )}
                    {usuarioAutenticado?.rol === 'Administrador' && (
                        <DispatchView onToast={message => setMensajeAdmin(message)} />
                    )}
                    {usuarioAutenticado?.rol === 'Administrador' && (
                        <TwoFactorView onToast={message => setMensajeAdmin(message)} />
                    )}
                    {usuarioAutenticado?.rol === 'Administrador' && (
                        <PricingSettingsView onToast={message => setMensajeAdmin(message)} />
                    )}
                    </>
                )}

                {vistaActual === 'proveedor' && usuarioAutenticado && (
                    <div style={{ padding: '30px', maxWidth: '1000px', margin: '0 auto' }}>
                        <div style={{ background: '#fff', border: '2px solid #fbbf24', padding: '30px', borderRadius: '12px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #333', paddingBottom: '15px', marginBottom: '20px' }}>
                                <div>
                                    <h2 style={{ color: '#0f172a', margin: 0 }}>📦 Centro de Suministros - Proveedor</h2>
                                    <p style={{ margin: '5px 0 0', fontSize: '0.85rem', color: '#888' }}>ID Proveedor: {usuarioAutenticado.idCorporativo}</p>
                                </div>
                            </div>
                            <h3 style={{ color: '#334155', marginBottom: '15px' }}>Inventario de Fábrica ({listaProductos.length})</h3>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '15px', maxHeight: '400px', overflowY: 'auto' }}>
                                {listaProductos.map(p => (
                                    <div key={p.id} style={{ background: '#111', border: '1px solid #333', padding: '12px', borderRadius: '8px' }}>
                                        <img src={p.imagen} alt={p.nombre} loading="lazy" decoding="async" style={{ width: '100%', height: '100px', objectFit: 'cover', borderRadius: '4px' }} />
                                        <h4 style={{ fontSize: '0.85rem', margin: '8px 0 4px', color: '#fff' }}>{p.nombre}</h4>
                                        <p style={{ fontSize: '0.80rem', color: '#fbbf24', margin: 0 }}>Stock: {p.stock} un. | {p.marca}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {vistaActual === 'vendedor' && usuarioAutenticado && (
                    <div style={{ padding: '30px', maxWidth: '900px', margin: '0 auto' }}>
                        <div style={{ background: '#fff', border: '2px solid #fbbf24', padding: '30px', borderRadius: '12px' }}>
                            <h2 style={{ color: '#0f172a', margin: '0 0 5px 0' }}>💼 Portal de Comisiones Comerciales (5%)</h2>
                            <p style={{ margin: '0 0 20px 0', fontSize: '0.85rem', color: '#888' }}>Asesor: {usuarioAutenticado.nombre} | ID: {usuarioAutenticado.idCorporativo}</p>
                            <div style={{ background: '#141414', border: '1px solid #fbbf24', padding: '25px', borderRadius: '10px', textAlign: 'center', marginBottom: '25px' }}>
                                <h4 style={{ margin: 0, color: '#888', fontSize: '0.85rem' }}>TOTAL COMISIONES ACUMULADAS</h4>
                                <h1 style={{ color: '#fbbf24', margin: '10px 0 0 0', fontSize: '2.5rem' }}>
                                    $ {getVentasVendedor().reduce((acc, v) => acc + v.comisionAsesor, 0).toLocaleString()} COP
                                </h1>
                            </div>
                        </div>
                    </div>
                )}

                {vistaActual === 'cliente' && usuarioAutenticado?.rol === 'Cliente Ordinario' && (
                    <Suspense fallback={<div className="orvex-lazy-fallback" role="status">Cargando mi cuenta…</div>}>
                    <OrdinaryCustomerView
                        usuario={usuarioAutenticado}
                        pedidos={pedidosCliente}
                        pedidosTienda={pedidosTiendaCliente.map(order => ({
                            id: order.id,
                            storeName: order.store_name,
                            total: order.total,
                            currency: order.currency,
                            createdAt: order.created_at,
                            status: order.status,
                            paymentStatus: order.payment_status,
                            trackingToken: order.tracking_token,
                            trackingNumber: order.tracking_number,
                            number: order.number,
                        }))}
                        cargandoPedidos={cargandoPedidosCliente}
                        errorPedidos={errorPedidosCliente}
                        onOpenReceipt={orderId => void abrirRecibo(orderId)}
                        onVolverATienda={() => {
                            const slug = slugDeRuta(window.location.pathname);
                            window.location.assign(slug && esSlugTienda(slug) ? `/${slug}` : '/');
                        }}
                        municipios={municipios99}
                        onPagarPedido={pedido => void pagarPedidoPendiente(pedido)}
                        onCancelarPedido={pedido => void cancelarPedidoB2C(pedido)}
                        onVolverAComprar={pedido => volverAComprarPedido(pedido)}
                    />
                    </Suspense>
                )}

                                {vistaActual === 'cliente' && usuarioAutenticado && usuarioAutenticado.rol === 'Cliente' && gestionTienda && (
                    <Suspense fallback={<div className="orvex-lazy-fallback" role="status">Cargando mi tienda…</div>}>
                    <StoreOwnerView
                        gestionTienda={gestionTienda}
                        resumen={resumenTienda}
                        mensajeGestionTienda={mensajeGestionTienda}
                        cargandoGestionTienda={cargandoGestionTienda}
                        preciosTiendaDraft={preciosTiendaDraft}
                        onPreciosDraftChange={setPreciosTiendaDraft}
                        nuevoMetodoPago={nuevoMetodoPago}
                        onNuevoMetodoPagoChange={setNuevoMetodoPago}
                        guardandoMetodosPago={guardandoMetodosPago}
                        onReload={() => void cargarGestionTienda()}
                        onBackToAccount={() => setVistaActual('cliente')}
                        onOpenCustomizer={() => abrirCustomizer('store-owner')}
                        onComprarOrvex={() => { setVistaActualState('tienda'); window.history.replaceState(null, '', '/'); }}
                        onViewPublicStore={() => {
                            const slug = gestionTienda?.store?.slug;
                            if (!slug) return;
                            window.history.pushState({ orvexView: 'tienda' }, '', `/tienda/${encodeURIComponent(slug)}`);
                            setVistaActualState('tienda');
                            void cargarTiendaPorSlug(slug);
                            void cargarGestionTienda();
                        }}
                        onLogout={() => void cerrarSesion()}
                        settingsTienda={settingsTienda}
                        campañasTienda={campañasTienda}
                        campañaTiendaDraft={campañaTiendaDraft}
                        campañaTiendaMensaje={campañaTiendaMensaje}
                        onCampañaDraftChange={setCampañaTiendaDraft}
                        onSaveIdentidad={valores => void guardarIdentidadTienda(valores)}
                        onUploadLogoTienda={archivo => void subirLogoTienda(archivo)}
                        onSaveCampañaTienda={evento => void guardarCampañaTienda(evento)}
                        onDeleteCampañaTienda={campaña => void eliminarCampañaTienda(campaña)}
                        onCampañaImagenChange={setCampañaTiendaImagen}
                        onSavePrice={(event, productId) => void guardarPrecioTienda(event, productId)}
                        onRemovePaymentMethod={id => setGestionTienda(current => current ? { ...current, payment_methods: current.payment_methods.filter(item => item.id !== id) } : current)}
                        onSavePaymentMethods={() => void guardarMetodosPago('store')}
                        onOrderStatusChange={(orderId, action) => void cambiarEstadoPedidoTienda(orderId, action)}
                        cotizacionesCliente={cotizacionesCliente as any}
                        listasGuardadas={listasGuardadas as any}
                        credito={creditoB2B as any}
                        onRespondQuote={(quoteId, status) => void responderCotizacion(quoteId, status)}
                        onLoadListToCart={cargarListaAlCarrito}
                    />
                    </Suspense>
                )}
                {vistaActual === 'cliente' && usuarioAutenticado && usuarioAutenticado.rol === 'Cliente' && !gestionTienda && (
                    <div className="orvex-lazy-fallback" role="status" style={{padding: 40}}>Cargando panel de tienda… {cargandoGestionTienda ? '' : ''}</div>
                )}
                {vistaActual === 'cliente' && usuarioAutenticado && !['Cliente Ordinario', 'Cliente'].includes(usuarioAutenticado.rol) && (
                    <Suspense fallback={<div className="orvex-lazy-fallback" role="status">Cargando mi cuenta…</div>}>
                    <CustomerDashboardView
                        usuarioAutenticado={usuarioAutenticado}
                        pedidosCliente={pedidosCliente}
                        cargandoPedidosCliente={cargandoPedidosCliente}
                        errorPedidosCliente={errorPedidosCliente}
                        cotizacionesCliente={cotizacionesCliente}
                        cargandoCotizaciones={cargandoCotizaciones}
                        errorCotizaciones={errorCotizaciones}
                        listasGuardadas={listasGuardadas}
                        credito={creditoB2B}
                        errorRecibo={errorRecibo}
                        cargandoGestionTienda={cargandoGestionTienda}
                        onManageStore={() => { setVistaActualState('store-owner'); window.history.pushState(null, '', '/account'); void cargarGestionTienda(); }}
                        onBackToCatalog={() => setVistaActual('tienda')}
                        onRespondQuote={(quoteId, status) => void responderCotizacion(quoteId, status)}
                        onLoadListToCart={cargarListaAlCarrito}
                        onOpenReceipt={orderId => void abrirRecibo(orderId)}
                    />
                    </Suspense>
                )}

{vistaActual === 'store-checkout' && tiendaB2B && (
                    <StoreCheckoutView
                        tiendaB2B={tiendaB2B}
                        mensajePedidoTienda={mensajePedidoTienda}
                        requiereLoginPedido={requiereLoginPedido}
                        onRequireLogin={() => {
                            setMensajePedidoTienda('');
                            setVistaActual('login');
                        }}
                        datosComprador={datosComprador}
                        onDatosCompradorChange={setDatosComprador}
                        onSubmit={enviarPedidoTienda}
                        paisSeleccionado={paisSeleccionado}
                        metodosPagoDisponibles={metodosPagoDisponibles}
                        metodoPagoSeleccionadoId={metodoPagoSeleccionadoId}
                        onMetodoPagoSelect={setMetodoPagoSeleccionadoId}
                        pedidoTiendaEnviando={pedidoTiendaEnviando}
                        carrito={carrito}
                        moneda={configPais.moneda}
                        subtotalCarrito={subtotalCarrito}
                        comisionistaAsignado={comisionistaAsignado}
                        refCodeSeleccionado={refCode}
                        onRefCodeSelect={setRefCode}
                        carritoDeOtraTienda={carritoDeOtraTienda}
                        onVaciarCarritoParaTienda={vaciarCarritoParaTiendaActual}
                        esDetalleB2C={usuarioAutenticado?.rol === 'Cliente Ordinario' || !usuarioAutenticado}
                        onOpenLegal={abrirCentroLegal}
                    />
                )}

                {vistaActual === 'store-confirmation' && tiendaB2B && pedidoTiendaConfirmado && (
                    <StoreConfirmationView
                        tiendaB2B={tiendaB2B}
                        pedidoTiendaConfirmado={pedidoTiendaConfirmado}
                        onBackToStore={() => setVistaActual('tienda')}
                        onTrackOrder={token => setTokenSeguimientoB2C(token)}
                    />
                )}

                {tokenSeguimientoB2C && (
                    <StoreOrderTrackingView
                        token={tokenSeguimientoB2C}
                        onClose={() => setTokenSeguimientoB2C(null)}
                    />
                )}

                {vistaActual === 'store-owner' && usuarioAutenticado?.tienda?.slug && (
                    <ShareStoreLink slug={usuarioAutenticado.tienda.slug} nombre={usuarioAutenticado.tienda.name} />
                )}
                {vistaActual === 'store-owner' && usuarioAutenticado?.rol === 'Cliente' && gestionTienda && (
                    <Suspense fallback={<div className="orvex-lazy-fallback" role="status">Cargando gestión de tienda…</div>}>
                    <StoreOwnerView
                        gestionTienda={gestionTienda}
                        resumen={resumenTienda}
                        mensajeGestionTienda={mensajeGestionTienda}
                        cargandoGestionTienda={cargandoGestionTienda}
                        preciosTiendaDraft={preciosTiendaDraft}
                        onPreciosDraftChange={setPreciosTiendaDraft}
                        nuevoMetodoPago={nuevoMetodoPago}
                        onNuevoMetodoPagoChange={setNuevoMetodoPago}
                        guardandoMetodosPago={guardandoMetodosPago}
                        onReload={() => void cargarGestionTienda()}
                        onBackToAccount={() => setVistaActual('cliente')}
                        onOpenCustomizer={() => abrirCustomizer('store-owner')}
                        onComprarOrvex={() => { setVistaActualState('tienda'); window.history.replaceState(null, '', '/'); }}
                        onViewPublicStore={() => {
                            const slug = gestionTienda?.store?.slug;
                            if (!slug) return;
                            window.history.pushState({ orvexView: 'tienda' }, '', `/tienda/${encodeURIComponent(slug)}`);
                            setVistaActualState('tienda');
                            void cargarTiendaPorSlug(slug);
                            void cargarGestionTienda();
                        }}
                        onLogout={() => void cerrarSesion()}
                        settingsTienda={settingsTienda}
                        campañasTienda={campañasTienda}
                        campañaTiendaDraft={campañaTiendaDraft}
                        campañaTiendaMensaje={campañaTiendaMensaje}
                        onCampañaDraftChange={setCampañaTiendaDraft}
                        onSaveIdentidad={valores => void guardarIdentidadTienda(valores)}
                        onUploadLogoTienda={archivo => void subirLogoTienda(archivo)}
                        onSaveCampañaTienda={evento => void guardarCampañaTienda(evento)}
                        onDeleteCampañaTienda={campaña => void eliminarCampañaTienda(campaña)}
                        onCampañaImagenChange={setCampañaTiendaImagen}
                        onSavePrice={(event, productId) => void guardarPrecioTienda(event, productId)}
                        onRemovePaymentMethod={id => setGestionTienda(current => current ? {
                            ...current,
                            payment_methods: current.payment_methods.filter(item => item.id !== id),
                        } : current)}
                        onSavePaymentMethods={() => void guardarMetodosPago('store')}
                        onOrderStatusChange={(orderId, action) => void cambiarEstadoPedidoTienda(orderId, action)}
                        cotizacionesCliente={cotizacionesCliente as any}
                        listasGuardadas={listasGuardadas as any}
                        credito={creditoB2B as any}
                        onRespondQuote={(quoteId, status) => void responderCotizacion(quoteId, status)}
                        onLoadListToCart={cargarListaAlCarrito}
                    />
                    </Suspense>
                )}

                {vistaActual === 'recibo' && usuarioAutenticado && (
                    <ReceiptView
                        recibo={reciboActivo}
                        cargando={cargandoRecibo}
                        error={errorRecibo}
                        onPrint={() => window.print()}
                        onBack={() => {
                            setVistaActual(usuarioAutenticado.rol === 'Administrador' ? 'admin' : 'cliente');
                            setReciboActivo(null);
                            setErrorRecibo('');
                        }}
                    />
                )}

                {(vistaActual === 'tienda' || vistaActual === 'customizer') && premiumHome && (
                    <>
                        <Navbar
                            logoUrlOverride={tiendaB2B ? settingsTienda?.logo_url : null}
                            onOpenStore={abrirTiendaPublica}
                            pais={paisSeleccionado}
                            onPaisChange={cambiarPais}
                            cartCount={carrito.reduce((total, item) => total + item.cantidad, 0)}
                            search={busqueda}
                            authenticated={Boolean(usuarioAutenticado)}
                            rol={usuarioAutenticado?.rol ?? null}
                            tieneTienda={Boolean(usuarioAutenticado?.tienda)}
                            esTiendaB2B={Boolean(tiendaB2B)}
                            commissionerStoreSlug={usuarioAutenticado?.tiendaComisionista?.slug ?? null}
                            storeOwnerMode={Boolean(tiendaB2B && usuarioAutenticado?.tienda?.slug === tiendaB2B.slug)}
                            onBackToDashboard={() => { setVistaActual('cliente'); setCustomerSection('overview'); }}
                            onSearchChange={setBusqueda}
                            onSearchSubmit={enviarBusqueda}
                            categorias={categoriasProducto.map(cat => ({ id: String(cat.id), label: cat.name }))}
                            categoriaActiva={categoriaFiltro}
                            onSelectCategoria={seleccionarCategoria}
                            onLogo={() => esComisionista ? window.location.assign('/commissioner/dashboard') : irAlInicioTienda()}
                            onLogin={() => {
                                setMensajeAutenticacion('');
                                if (usuarioAutenticado) {
                                    setVistaActual(
                                        usuarioAutenticado.rol === 'Administrador' ? 'admin'
                                            : usuarioAutenticado.rol === 'Comisionista' ? 'comisionista'
                                                : 'cliente'
                                    );
                                } else {
                                    setVistaActual('login');
                                }
                            }}
                            onCart={abrirCarrito}
                            nombreUsuario={usuarioAutenticado?.nombre ?? null}
                            onOpenOrders={() => { setCustomerSection('overview'); setVistaActual('cliente'); }}
                            onLogout={() => void cerrarSesion()}
                        />
                        {vistaActual === 'tienda' && (
                        <Home
                            onOpenStore={abrirTiendaPublica}
                            campaigns={tiendaB2B ? campañasTienda : []}
                            esTiendaB2B={Boolean(tiendaB2B)}
                            hero={tiendaB2B && settingsTienda ? {
                                brandName: settingsTienda.brand_name || tiendaB2B.name,
                                brandSuffix: settingsTienda.brand_suffix,
                                title: settingsTienda.hero_title,
                                subtitle: settingsTienda.hero_subtitle,
                            } : null}
                            categories={categoriasProducto}
                            products={premiumHomeProducts}
                            loading={cargandoCatalogo}
                            activeCategory={categoriaFiltro}
                            currency={configPais.moneda}
                            onCategory={seleccionarCategoria}
                            onAdd={product => {
                                const original = listaProductos.find(item => item.id === product.id);
                                if (original) agregarAlCarrito(original);
                            }}
                            onOpenProduct={product => {
                                const original = listaProductos.find(item => item.id === product.id);
                                if (original) abrirFichaProducto(original);
                            }}
                            filterState={advancedFilterState}
                            resultCount={listaFiltrada.length}
                            onFilterChange={handleAdvancedFilterChange}
                            onClearFilters={clearAdvancedFilters}
                            activeBrand={marcaFiltro}
                            onBrandSelect={seleccionarMarca}
                            favorites={favoritos}
                            onToggleFavorite={alternarFavorito}
                            onOpenCustomizer={() => abrirCustomizer('tienda')}
                            modoDetalle={!tiendaB2B && usuarioAutenticado?.rol !== 'Cliente'}
                            soloConsulta={soloConsultaCatalogo}
                        />
                        )}
                    </>
                )}
                {vistaActual === 'tienda' && !premiumHome && (
                    <>
                    <section className="storefront-galaxy-banner" aria-label="Campañas destacadas ORVEX">
                        <Suspense fallback={<div className="marketplace-galaxy-canvas galaxy-loading" aria-label="Cargando campañas" />}>
                            <HeroSlider campaigns={campaigns} onCategory={seleccionarCategoria} />
                        </Suspense>
                    </section>
                    <CategoryGrid categories={categoriasProducto} active={categoriaFiltro} onSelect={seleccionarCategoria} />
                    <AnimatePresence initial={false} mode="wait">
                    <motion.div
                        key={categoriaFiltro}
                        initial={reduceMotion ? false : { opacity: 0, height: 0, y: -16 }}
                        animate={{ opacity: 1, height: 'auto', y: 0 }}
                        exit={reduceMotion ? undefined : { opacity: 0, height: 0, y: -16 }}
                        transition={{ duration: reduceMotion ? 0 : .38, ease: [0.22, 1, 0.36, 1] }}
                        className="catalog-results-reveal"
                    ><div className="layout-with-sidebar">
                        <aside id="catalog-filters" className={`sidebar-filters ${filtrosMovilesAbiertos ? 'mobile-open' : ''}`}>
                            <div className="filter-header-title">
                                <h3 style={{ color: '#334155' }}>Filtros de Búsqueda</h3>
                                <button onClick={limpiarFiltros} className="btn-clear-filters" style={{ color: '#fbbf24', borderColor: '#fbbf24' }}>Limpiar</button>
                            </div>

                            <div className="filter-group">
                                <h4 style={{ color: '#000' }}>Disponibilidad</h4>
                                <label className="filter-checkbox-label" style={{ color: '#333' }}>
                                    <input type="checkbox" checked={soloDisponibles} onChange={(e) => setSoloDisponibles(e.target.checked)} />
                                    Mostrar solo productos con stock
                                </label>
                            </div>

                            <div className="filter-group">
                                <h4 style={{ color: '#000' }}>Precio ({configPais.moneda})</h4>
                                <div className="price-inputs-row">
                                    <label className="filter-price-field">
                                        <span>Mínimo</span>
                                        <input
                                            aria-label="Precio mínimo"
                                            type="number"
                                            min="0"
                                            value={precioMin}
                                            onChange={(event) => {
                                                const minimum = Math.max(0, Number(event.target.value) || 0);
                                                setPrecioMin(minimum);
                                                setPrecioMax(currentMaximum => Math.max(currentMaximum, minimum));
                                            }}
                                        />
                                    </label>
                                    <label className="filter-price-field">
                                        <span>Máximo</span>
                                        <input aria-label="Precio máximo" type="number" min={precioMin} value={precioMax} onChange={(event) => setPrecioMax(Math.max(precioMin, Number(event.target.value) || 0))} />
                                    </label>
                                </div>
                                <label className="filter-range-field">
                                    <span>Hasta {formatearPrecio(precioMax)}</span>
                                    <input
                                        type="range"
                                        aria-label="Precio máximo del catálogo"
                                        min={precioMin}
                                        max="15000000"
                                        step={paisSeleccionado === 'Colombia' ? '10000' : '1'}
                                        value={precioMax}
                                        onChange={(event) => setPrecioMax(Math.max(precioMin, Number(event.target.value)))}
                                    />
                                </label>
                                <p className="filter-help-text">Los productos sin precio confirmado aparecen cuando no aplicas un rango.</p>
                            </div>

                            <div className="filter-group">
                                <h4 style={{ color: '#000' }}>Categorías de Productos</h4>
                                {['Todas', ...categoriasProducto.map(category => category.name)].map(cat => (
                                    <label key={cat} className="filter-checkbox-label" style={{ color: '#333' }}>
                                        <input type="radio" name="cat" checked={categoriaFiltro === cat} onChange={() => seleccionarCategoria(cat)} />
                                        {cat}
                                    </label>
                                ))}
                            </div>
                        </aside>

                        <div className="catalog-content-area">
                            <div id="catalog-results" className="catalog-header-bar">
                                <button
                                    type="button"
                                    className="mobile-filter-toggle"
                                    aria-expanded={filtrosMovilesAbiertos}
                                    aria-controls="catalog-filters"
                                    onClick={() => setFiltrosMovilesAbiertos(open => !open)}
                                >
                                    <Filter size={16} aria-hidden="true" />
                                    {filtrosMovilesAbiertos ? 'Ocultar filtros' : 'Filtrar productos'}
                                </button>
                                <h3 style={{ color: '#000' }}>{tiendaB2B ? `${tiendaB2B.name} · ${configPais.pais}` : `Catálogo Mayorista (${configPais.pais})`} - Mostrando {listaFiltrada.length} productos</h3>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#000' }}>
                                    Ordenar:
                                    <select value={ordenamiento} onChange={(event) => setOrdenamiento(event.target.value)} aria-label="Ordenar productos">
                                        <option value="relevancia">Relevancia</option>
                                        <option value="recientes">Más recientes</option>
                                        <option value="menor-precio">Precio: menor a mayor</option>
                                        <option value="mayor-precio">Precio: mayor a menor</option>
                                    </select>
                                </label>
                            </div>

                            {esTiendaPropia && mensajeImagenTienda && (
                                <p className="store-image-status" role="status">{mensajeImagenTienda}</p>
                            )}

                            {cargandoCatalogo ? (
                                <div className="catalog-skeleton-grid" role="status" aria-label="Cargando catálogo" aria-busy="true">
                                    {Array.from({ length: 6 }, (_, index) => (
                                        <div className="catalog-skeleton-card" key={index} aria-hidden="true">
                                            <div className="catalog-skeleton-image" />
                                            <div className="catalog-skeleton-line" />
                                            <div className="catalog-skeleton-line short" />
                                            <div className="catalog-skeleton-action" />
                                        </div>
                                    ))}
                                </div>
                            ) : errorCatalogo ? (
                                <div className="no-results-box" role="alert">
                                    <h3 style={{ color: '#0f172a' }}>Algo no salió bien</h3>
                                    <p>{errorCatalogo}</p>
                                    <button
                                        type="button"
                                        onClick={() => setRecargaCatalogo(valor => valor + 1)}
                                        className="btn-buy-action"
                                        style={{ background: '#fbbf24', color: '#000', width: '200px', margin: '20px auto 0' }}
                                    >
                                        Reintentar
                                    </button>
                                </div>
                            ) : tiendaB2B && listaProductos.length === 0 ? (
                                <div className="no-results-box">
                                    <h3 style={{ color: '#0f172a' }}>Esta tienda todavía no tiene productos</h3>
                                    <p>El catálogo público de ORVEX no se copia automáticamente a las tiendas de clientes.</p>
                                </div>
                            ) : listaFiltrada.length === 0 ? (
                                <div className="no-results-box">
                                    <h3 style={{ color: '#0f172a' }}>No se encontraron productos</h3>
                                    <button onClick={limpiarFiltros} className="btn-buy-action" style={{ background: '#fbbf24', color: '#000', width: '200px', margin: '20px auto 0' }}>Restablecer Filtros</button>
                                </div>
                            ) : (
                                <div className="products-grid">
                                    <AnimatePresence initial={false} mode="popLayout">
                                    {listaFiltrada.map((producto, index) => {
                                        const precioActual = calcularPrecioFinal(producto);
                                        return (
                                            <motion.article
                                                key={producto.id}
                                                className="product-card"
                                                variants={cardVariants}
                                                custom={index}
                                                initial={reduceMotion ? false : 'hidden'}
                                                animate="visible"
                                                exit={reduceMotion ? undefined : 'exit'}
                                                whileHover={reduceMotion ? undefined : { y: -4 }}
                                                whileTap={reduceMotion ? undefined : { scale: 0.99 }}
                                            >
                                                {producto.enPromocion && (
                                                    <motion.div
                                                        className="discount-badge-ribbon"
                                                        style={{ background: '#fbbf24', color: '#000' }}
                                                        initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
                                                        animate={{ opacity: 1, scale: 1 }}
                                                        transition={{ duration: reduceMotion ? 0 : 0.2 }}
                                                    >
                                                        -{producto.porcentajeDescuento}% OFF
                                                    </motion.div>
                                                )}
                                                <div className="product-card-media">
                                                    <button type="button" className="card-image-wrapper" onClick={() => abrirFichaProducto(producto)} aria-label={`Ver ficha de ${producto.nombre}`}>
                                                        <img className="product-card-image" src={producto.imagen} alt={producto.nombre} loading="lazy" decoding="async" onLoad={event => event.currentTarget.classList.add('is-loaded')} onError={event => { event.currentTarget.classList.add('is-loaded'); recuperarImagenProducto(event, producto); }} />
                                                        {producto.imagen.startsWith('/media/imagenes/categories/') && <span className="image-demo-caption">Imagen referencial</span>}
                                                    </button>
                                                    {esTiendaPropia && producto.stock > 0 && (
                                                        <>
                                                            <input
                                                                id={`store-product-image-${producto.id}`}
                                                                className="image-file-input"
                                                                type="file"
                                                                accept="image/*"
                                                                aria-label={`Elegir imagen de ${producto.nombre} para mi tienda`}
                                                                disabled={imagenProductoSubiendoId !== null}
                                                                onChange={event => {
                                                                    const file = event.target.files?.[0];
                                                                    event.target.value = '';
                                                                    if (file) void actualizarImagenTienda(producto.id, file);
                                                                }}
                                                            />
                                                            <label className="store-image-upload-button" htmlFor={`store-product-image-${producto.id}`}>
                                                                {imagenProductoSubiendoId === producto.id ? 'Subiendo foto…' : 'Cambiar foto de mi tienda'}
                                                            </label>
                                                        </>
                                                    )}
                                                </div>
                                                <div className="card-content">
                                                    <div className="card-top-info">
                                                        <span className="product-category-tag" style={{ color: '#fbbf24' }}>{producto.categoria}</span>
                                                    </div>
                                                    {producto.esDemo && <strong style={{ display: 'block', color: '#fbbf24', fontSize: '0.75rem', marginTop: '6px' }}>SOLO DEMOSTRACIÓN · NO VENDIBLE</strong>}
                                                    <h3 onClick={() => abrirFichaProducto(producto)} style={{ color: '#000' }}>
                                                        {producto.nombre}
                                                    </h3>
                                                    <p className="product-cap-meta">{producto.marca} · {producto.especificaciones['Unidades por lote'] ?? 'Lote mayorista'}</p>
                                                    <p style={{ color: '#666', fontSize: '0.75rem' }}>Ref. {producto.referencia}</p>
                                                    <div className="price-container-box">
                                                        <motion.div
                                                            key={precioActual ?? 'pending'}
                                                            className="product-price-display"
                                                            style={{ color: 'var(--accent)' }}
                                                            initial={reduceMotion ? false : { opacity: 0.65, y: 3 }}
                                                            animate={{ opacity: 1, y: 0 }}
                                                            transition={{ duration: reduceMotion ? 0 : 0.18 }}
                                                        >
                                                            {formatearPrecio(precioActual)}
                                                        </motion.div>
                                                    </div>
                                                    <div className="product-footer-row">
                                                        <motion.span
                                                            key={`${producto.stock}-${producto.esDemo}`}
                                                            className="product-stock-text"
                                                            style={{ color: '#555' }}
                                                            initial={reduceMotion ? false : { opacity: 0.7 }}
                                                            animate={{ opacity: 1 }}
                                                            transition={{ duration: reduceMotion ? 0 : 0.18 }}
                                                        >
                                                            {producto.esDemo ? 'Disponibilidad por confirmar' : `Stock: ${producto.stock} un.`}
                                                        </motion.span>
                                                        <button onClick={() => abrirFichaProducto(producto)} className="btn-ficha-mini">Ficha Técnica</button>
                                                    </div>
                                                    {esComisionista
                                                        ? <span className="commissioner-inventory-note">Consulta de inventario activa</span>
                                                        : <button onClick={() => agregarAlCarrito(producto)} className="btn-buy-action" disabled={producto.esDemo || producto.stock <= 0 || precioActual === null}>
                                                            {producto.esDemo ? 'No disponible para compra' : (tiendaB2B || usuarioAutenticado?.rol !== 'Cliente') ? 'Agregar al carrito' : 'Agregar al Pedido B2B'}
                                                        </button>}
                                                </div>
                                            </motion.article>
                                        );
                                    })}
                                    </AnimatePresence>
                                </div>
                            )}
                        </div>
                    </div>                    </motion.div>
                    </AnimatePresence>
                    </>
                )}

                <InventoryModal
                    productoAdminActivo={productoAdminActivo}
                    reduceMotion={reduceMotion}
                    guardandoInventarioAdmin={guardandoInventarioAdmin}
                    mensajeAdmin={mensajeAdmin}
                    listaProductos={listaProductos}
                    imagenProductoSubiendoId={imagenProductoSubiendoId}
                    cantidadRestock={cantidadRestock}
                    motivoRestock={motivoRestock}
                    preciosAdmin={preciosAdmin}
                    confirmarProductoReal={confirmarProductoReal}
                    historialInventarioAdmin={historialInventarioAdmin}
                    onClose={() => setProductoAdminActivo(null)}
                    onUploadImage={(productId, file) => void actualizarImagenCatalogo(productId, file)}
                    onCantidadRestockChange={setCantidadRestock}
                    onMotivoRestockChange={setMotivoRestock}
                    onPreciosAdminChange={setPreciosAdmin}
                    onConfirmarProductoRealChange={setConfirmarProductoReal}
                    onSubmitRestock={guardarRestockAdmin}
                    onSubmitPrecios={guardarPreciosAdmin}
                />

                {usuarioAutenticado?.rol === 'Administrador' && <AddProductModal
                    open={mostrarModalAgregarProd}
                    reduceMotion={reduceMotion}
                    publicando={publicandoProducto}
                    categoriasProducto={categoriasProducto}
                    nuevoProdNombre={nuevoProdNombre}
                    onNuevoProdNombreChange={setNuevoProdNombre}
                    nuevoProdReferencia={nuevoProdReferencia}
                    onNuevoProdReferenciaChange={setNuevoProdReferencia}
                    nuevoProdPrecio={nuevoProdPrecio}
                    onNuevoProdPrecioChange={setNuevoProdPrecio}
                    nuevoProdPreciosPais={nuevoProdPreciosPais}
                    onNuevoProdPreciosPaisChange={setNuevoProdPreciosPais}
                    nuevoProdCat={nuevoProdCat}
                    onNuevoProdCatChange={setNuevoProdCat}
                    nuevoProdDesc={nuevoProdDesc}
                    onNuevoProdDescChange={setNuevoProdDesc}
                    nuevoProdGarantia={nuevoProdGarantia}
                    onNuevoProdGarantiaChange={setNuevoProdGarantia}
                    nuevoProdOrigen={nuevoProdOrigen}
                    onNuevoProdOrigenChange={setNuevoProdOrigen}
                    nuevoProdImg={nuevoProdImg}
                    onNuevoProdImgChange={setNuevoProdImg}
                    nuevoProdImgPreview={nuevoProdImgPreview}
                    onNuevoProdImgFileChange={file => {
                        setNuevoProdImgFile(file);
                        setNuevoProdImgPreview(file ? URL.createObjectURL(file) : '');
                        if (file) setNuevoProdImg('');
                    }}
                    onNuevoProdImgPreviewChange={setNuevoProdImgPreview}
                    nuevoProdStock={nuevoProdStock}
                    onNuevoProdStockChange={setNuevoProdStock}
                    onClose={() => setMostrarModalAgregarProd(false)}
                    onSubmit={manejarAgregarProductoSubmit}
                    creandoCategoria={creandoCategoriaAdmin}
                    errorCategoria={errorCategoriaAdmin}
                    onCreateCategory={crearCategoriaAdmin}
                />}

                {usuarioAutenticado && !esPanelAdmin && (
                    <NotificationCenter
                        open={notificacionesAbiertas}
                        notificaciones={notificaciones}
                        unreadCount={unreadNotificaciones}
                        readCount={readNotificaciones}
                        onClose={() => setNotificacionesAbiertas(false)}
                        onChange={(lista, unread, read) => {
                            setNotificaciones(lista);
                            setUnreadNotificaciones(unread);
                            setReadNotificaciones(read);
                        }}
                        onNavigate={(modulo, notificacion) => {
                            setNotificacionesAbiertas(false);
                            if (esPanelAdmin) {
                                const texto = `${notificacion?.title ?? ''} ${notificacion?.body ?? ''} ${notificacion?.summary ?? ''} ${notificacion?.category ?? ''}`.toLowerCase();
                                const destino: AdminSection = /b2b|kyb|mayorista|solicitud.*cliente/.test(texto) || modulo === 'b2b' || modulo === 'customers' ? 'customers'
                                    : /stock|inventario|producto|catalog/.test(texto) || modulo === 'catalog' || modulo === 'inventory' ? 'inventory'
                                        : ['dispatch', 'orders', 'pedido', 'venta', 'despacho'].some(term => modulo.toLowerCase().includes(term) || texto.includes(term)) ? 'dispatch'
                                            : modulo === 'quotes' ? 'quotes'
                                                : modulo === 'comisionista' ? 'commissioners'
                                                    : ['customers', 'inventory', 'dispatch', 'quotes', 'returns', 'commissioners'].includes(modulo) ? modulo as AdminSection : 'dashboard';
                                navegarPanelAdmin(destino);
                            } else if (['dispatch', 'orders'].includes(modulo)) {
                                setCustomerSection('orders');
                                setVistaActual('cliente');
                            } else if (modulo === 'comisionista') {
                                setVistaActual('comisionista');
                            } else {
                                setVistaActual('tienda');
                            }
                        }}
                    />
                )}

                <WorkspacePanels
                    soloConsulta={soloConsultaCatalogo}
                    ocultarTiendasAliadas={usuarioAutenticado?.rol === 'Cliente'}
                    cotizacionEnviando={cotizacionEnviando}
                    productoSeleccionado={productoSeleccionado}
                    reduceMotion={reduceMotion}
                    paisSeleccionado={paisSeleccionado}
                    tiendaB2B={tiendaB2B}
                    onCloseProducto={cerrarFichaProducto}
                    onAddToCart={producto => {
                        agregarAlCarrito(producto);
                        setProductoSeleccionado(null);
                    }}
                    carritoAbierto={carritoAbierto}
                    carrito={carrito}
                    ciudadEntrega={ciudadEntrega}
                    onCiudadEntregaChange={setCiudadEntrega}
                    datosEntrega={datosEntrega}
                    onDatosEntregaChange={setDatosEntrega}
                    onGuardarDireccion={() => void guardarDireccionDesdeCarrito()}
                    municipios={municipios99}
                    carriers={carriers99}
                    cotizandoEnvio={cotizandoEnvio}
                    errorEnvio={errorEnvio99}
                    carrierSeleccionado={carrier99?.code ?? null}
                    onCarrierSelect={(code, quoteId) => {
                        const carrier = carriers99.find(c => c.carrier_code === code);
                        setCarrier99({ code, quoteId });
                        setShippingCostCents(carrier?.total_value ?? 0);
                    }}
                    shippingCostCents={shippingCostCents}
                    usuarioAutenticado={usuarioAutenticado}
                    comisionistasOrvex={comisionistasOrvex}
                    refCodeSeleccionado={refCode}
                    onRefCodeSelect={setRefCode}
                    codigoComisionista={codigoComisionistaIngresado}
                    onCodigoComisionistaChange={setCodigoComisionistaIngresado}
                    wompiColombiaActivo={wompiColombiaActivo}
                    carritoDeOtraTienda={carritoDeOtraTienda}
                    onVaciarCarritoParaTienda={vaciarCarritoParaTiendaActual}
                    metodosPagoDisponibles={metodosPagoDisponibles}
                    metodoPagoSeleccionadoId={metodoPagoSeleccionadoId}
                    mensajePedido={mensajePedido}
                    requiereLoginPedido={requiereLoginPedido}
                    pedidoEnviando={pedidoEnviando}
                    onCloseCarrito={cerrarCarrito}
                    onRemoveItem={eliminarItemCarrito}
                    onQuantityChange={cambiarCantidadItemCarrito}
                    onRequireLogin={requerirLoginParaComprar}
                    onMetodoPagoSelect={setMetodoPagoSeleccionadoId}
                    onGoToStoreCheckout={() => {
                        setCarritoAbierto(false);
                        setMensajePedidoTienda('');
                        setVistaActual('store-checkout');
                    }}
                    onSendB2BOrder={aCredito => void enviarPedido(aCredito)}
                    onRequestQuote={() => void solicitarCotizacion()}
                    onSaveList={() => void guardarCarritoComoLista()}
                    wompiCheckout={wompiCheckout}
                    wompiOrderId={wompiOrderId}
                    onCloseWompi={() => {
                        setWompiCheckout(null);
                        setWompiOrderId(null);
                        document.body.style.overflow = '';
                        document.documentElement.style.overflow = '';
                    }}
                    onWompiSuccess={(resultado: WompiResultado) => {
                        // Solo se llama tras verificación backend APPROVED con ID real.
                        const orderId = wompiOrderId ?? 0;
                        const numero = wompiCheckout?.reference ?? resultado.reference;
                        setWompiCheckout(null);
                        setWompiOrderId(null);
                        if (orderId > 0) {
                            void abrirRecibo(orderId, false);
                        } else {
                            void abrirConfirmacionPago(
                                0,
                                numero,
                                resultado.transactionId,
                                resultado.amountInCents / 100,
                                resultado.currency,
                            );
                        }
                    }}
                />
            {wompiAviso && (
                <div className="wompi-toast" role="status" aria-live="polite">
                    <span>{wompiAviso}</span>
                    <button type="button" aria-label="Cerrar aviso" onClick={() => setWompiAviso('')}>×</button>
                </div>
            )}
            {confirmacionPago && (
                <CheckoutSuccessView datos={confirmacionPago} onClose={() => setConfirmacionPago(null)} />
            )}
            <AIChatWidget
                role={!usuarioAutenticado ? 'visitante_publico'
                    : usuarioAutenticado.rol === 'Administrador' ? 'admin'
                        : usuarioAutenticado.rol === 'Cliente Ordinario' ? 'b2c' : 'b2b'}
                userName={usuarioAutenticado?.nombre ?? 'Visitante'}
                currentRoute={window.location.pathname}
                storeName={tiendaB2B?.name ?? brandSettings.brand_name ?? 'ORVEX'}
                primaryColor={tiendaB2B ? (settingsTienda?.primary_color ?? '#d4af37') : undefined}
                whatsappNumber="+573001234567"
            />
            {localPayment && (
                <LocalPaymentModal
                    data={localPayment}
                    onClose={() => setLocalPayment(null)}
                    onConfirmado={() => {
                        setPedidoConfirmado('Pago verificado. Tu factura ORVEX está en camino.');
                        setMensajePedido('');
                        void abrirConfirmacionPago(
                            localPayment.orderId,
                            `ORVEX-${localPayment.orderId}`,
                            localPayment.reference,
                            localPayment.amount,
                            localPayment.currency,
                        );
                    }}
                />
            )}

            </motion.main>
            </AnimatePresence>
            <CustomizerHost
                visible={vistaActual === 'customizer'}
                origen={origenCustomizer}
                onBack={setVistaActual}
                onRequestQuote={solicitarCotizacionDiseno}
            />

            {/* Jerarquía comercial: Hero + catálogo primero; tiendas aliadas al final. */}
            {vistaActual === 'tienda' && !tiendaB2B && !['Cliente', 'Comisionista'].includes(usuarioAutenticado?.rol ?? '') && <AlliedStoresSection />}
            {vistaActual === 'tienda' && (
                <Footer
                    paisSeleccionado={paisSeleccionado}
                    onPaisChange={cambiarPais}
                    categorias={categoriasProducto}
                    onSelectCategory={seleccionarCategoria}
                    onViewAll={() => {
                        setCategoriaFiltro('Todas');
                        document.getElementById('catalog-results')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
                    }}
                    onOpenLegal={abrirCentroLegal}
                />
            )}
        </div>
    );
}
