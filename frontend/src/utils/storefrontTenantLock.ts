import { esSlugTienda } from './partnerStore';

const TENANT_LOCK_KEY = 'orvex_locked_store_slug';

export function leerTiendaBloqueada(): string | null {
    try {
        const slug = window.sessionStorage.getItem(TENANT_LOCK_KEY);
        return esSlugTienda(slug) ? slug : null;
    } catch {
        return null;
    }
}

export function fijarTiendaBloqueada(slug: string): void {
    if (!esSlugTienda(slug)) return;
    try {
        const bloqueada = window.sessionStorage.getItem(TENANT_LOCK_KEY);
        if (bloqueada && esSlugTienda(bloqueada) && bloqueada.toLowerCase() !== slug.toLowerCase()) return;
        window.sessionStorage.setItem(TENANT_LOCK_KEY, slug);
    } catch {
        // El bloqueo es una mejora de navegación y puede omitirse si el almacenamiento no está disponible.
    }
}

export function liberarTiendaBloqueada(): void {
    try {
        window.sessionStorage.removeItem(TENANT_LOCK_KEY);
    } catch {
        // El almacenamiento de sesión puede estar deshabilitado.
    }
    limpiarLockLocalLegacy();
}

export function limpiarLockLocalLegacy(): void {
    try {
        window.localStorage.removeItem(TENANT_LOCK_KEY);
    } catch {
        // El almacenamiento local puede estar deshabilitado.
    }
}

export function registrarCierreSesion(): void {
    liberarTiendaBloqueada();
}
