import type { Usuario } from '../types';

export type Workspace = 'admin' | 'b2b' | 'commissioner' | 'b2c';

export type VistaDestino =
    | 'admin'
    | 'cliente'
    | 'comisionista'
    | 'commissioner-password'
    | 'store-owner'
    | 'proveedor'
    | 'vendedor'
    | 'tienda';

export interface DestinoPorRol {
    vista: VistaDestino;
    redirect?: string;
    workspace: Workspace;
}

/**
 * Extrae el primer segmento de la ruta si corresponde a un slug de tienda
 * (excluyendo rutas reservadas como `/admin`).
 */
export function extraerSlugRuta(pathname: string): string | null {
    const partes = pathname.split('/').filter(Boolean);
    const slug = partes[0]?.toLowerCase() === 'tienda' ? (partes[1] ?? '') : (partes[0] ?? '');
    const reservadas = ['admin', 'commissioner', 'account', 'my-store', 'mi-tienda', 'store-admin', 'login', 'legal', 'tiendas-oficiales', 'stores', 'cuenta'];
    if (!slug || reservadas.includes(slug.toLowerCase())) return null;
    return /^[a-z0-9][a-z0-9-]{0,63}$/i.test(slug) ? slug : null;
}

/** Devuelve el destino obligatorio cuando un navegador ya está ligado a una storefront pública. */
export function redireccionPorTiendaBloqueada(
    pathname: string,
    lockedSlug: string | null,
): string | null {
    if (!lockedSlug || !/^[a-z0-9][a-z0-9-]{2,63}$/i.test(lockedSlug)) return null;
    const ruta = pathname.replace(/\/+$/, '') || '/';
    const destino = `/tienda/${encodeURIComponent(lockedSlug)}`;

    if (ruta === '/' || /^\/(?:stores|tiendas|tiendas-oficiales)(?:\/|$)/i.test(ruta)) return destino;

    const partes = ruta.split('/').filter(Boolean);
    const esRutaStorefront = partes[0]?.toLowerCase() === 'tienda' && partes.length >= 2;
    const rutasReservadas = new Set([
        'account', 'admin', 'commissioner', 'legal', 'login', 'my-store',
        'orders', 'quotes', 'saved-lists', 'stores', 'tiendas-oficiales',
    ]);
    const slugDeTienda = esRutaStorefront
        ? partes[1]
        : partes.length === 1 && !rutasReservadas.has(partes[0].toLowerCase())
            ? partes[0]
            : null;

    if (slugDeTienda && slugDeTienda.toLowerCase() !== lockedSlug.toLowerCase()) return destino;
    return null;
}

/**
 * Función centralizada y determinista para calcular el destino post-login
 * o tras restaurar sesión (/api/auth/me).
 */
export function resolverDestinoPorRol(
    usuario: Usuario,
    rutaActual: string,
    esModoApp: boolean,
    _redirectFromBackend?: string | null,
    esInicioSesion = false,
): DestinoPorRol {
    const { rol, tienda, tiendaComisionista, debeCambiarPassword } = usuario;
    const slugActual = extraerSlugRuta(rutaActual);
    const rutaNormalizada = rutaActual.replace(/\/+$/, '') || '/';

    if (rol === 'Comisionista' && !debeCambiarPassword && esInicioSesion) {
        return { vista: 'comisionista', redirect: '/commissioner/dashboard', workspace: 'commissioner' };
    }

    // REGLA ESTRICTA DE NAVEGACIÓN: entrar o recargar '/' muestra siempre el
    // catálogo oficial de ORVEX. Ningún rol es redirigido a /{slug} desde la
    // raíz. La subtienda solo se carga si el usuario la abrió explícitamente.
    if (rutaNormalizada === '/' && ! esModoApp) {
        return {
            vista: rol === 'Administrador' ? 'admin'
                : rol === 'Comisionista' ? (debeCambiarPassword ? 'commissioner-password' : 'tienda')
                    : 'tienda',
            redirect: undefined,
            workspace: rol === 'Administrador' ? 'admin'
                : rol === 'Comisionista' ? 'commissioner'
                    : ['Cliente', 'Vendedor', 'Proveedor'].includes(rol) ? 'b2b' : 'b2c',
        };
    }

    if (rol === 'Administrador') {
        if (esModoApp || slugActual !== null) {
            return { vista: 'admin', redirect: '/admin', workspace: 'admin' };
        }
        return { vista: 'admin', workspace: 'admin' };
    }

    if (rol === 'Comisionista') {
        if (debeCambiarPassword) {
            return { vista: 'commissioner-password', workspace: 'commissioner' };
        }
        if (/^\/(?:account|orders|quotes|saved-lists|my-store|stores)(?:\/|$)/.test(rutaNormalizada)) {
            return { vista: 'comisionista', redirect: '/commissioner/dashboard', workspace: 'commissioner' };
        }
        if (rutaNormalizada === '/commissioner/dashboard') {
            return { vista: 'comisionista', workspace: 'commissioner' };
        }
        if (tiendaComisionista?.slug && slugActual === tiendaComisionista.slug) {
            return { vista: 'tienda', workspace: 'commissioner' };
        }
        if (!tiendaComisionista?.slug) {
            return {
                vista: 'comisionista',
                redirect: rutaNormalizada === '/commissioner/dashboard' ? undefined : '/commissioner/dashboard',
                workspace: 'commissioner',
            };
        }
        if (tiendaComisionista?.slug && slugActual !== tiendaComisionista.slug) {
            return {
                vista: 'comisionista',
                redirect: `/${tiendaComisionista.slug}`,
                workspace: 'commissioner',
            };
        }
        return { vista: 'tienda', workspace: 'commissioner' };
    }

    // En format.ts, `b2b_customer` mapea a 'Cliente' y `vendedor` a 'Vendedor'.
    if (rol === 'Cliente' || rol === 'Vendedor') {
        if (rol === 'Cliente' && usuario.approval_status === 'pending') {
            return { vista: 'cliente', redirect: slugActual ? '/' : undefined, workspace: 'b2b' };
        }
        if (tienda?.slug) {
            const esRutaGestionB2B = ['/account', '/my-store', '/mi-tienda', '/store-admin'].includes(rutaNormalizada) || rutaNormalizada.startsWith('/account/');
            if (esRutaGestionB2B) {
                return { vista: 'cliente', workspace: 'b2b' };
            }
            if (slugActual !== tienda.slug) {
                return { vista: 'cliente', redirect: `/${tienda.slug}`, workspace: 'b2b' };
            }
            return { vista: 'tienda', workspace: 'b2b' };
        }
        if (slugActual !== null) {
            return { vista: rol === 'Vendedor' ? 'vendedor' : 'cliente', redirect: '/', workspace: 'b2b' };
        }
        if (['/account', '/my-store', '/mi-tienda', '/store-admin'].includes(rutaNormalizada) || rutaNormalizada.startsWith('/account/')) {
            return { vista: rol === 'Vendedor' ? 'vendedor' : 'cliente', workspace: 'b2b' };
        }
        return { vista: rol === 'Vendedor' ? 'vendedor' : 'cliente', workspace: 'b2b' };
    }

    if (rol === 'Proveedor') {
        if (slugActual !== null) {
            return { vista: 'proveedor', redirect: '/', workspace: 'b2b' };
        }
        return { vista: 'proveedor', workspace: 'b2b' };
    }

    // Cliente Ordinario (B2C detal): permanece en tienda por defecto.
    // /account se permite para su panel de cuenta (pedidos, direcciones, devoluciones, perfil).
    if (rutaNormalizada === '/account' || rutaNormalizada.startsWith('/account/')) {
        return { vista: 'cliente', workspace: 'b2c' };
    }
    return { vista: 'tienda', workspace: 'b2c' };
}
