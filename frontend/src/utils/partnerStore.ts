/** Sticky Partner Lock: atribución del comprador al aliado B2B por 30 días. */

const CLAVE = 'orvex_partner_store';
const DIAS = 30;

/** Slugs válidos: evita guardar rutas como 'login' o 'admin'. */
export function esSlugTienda(valor: string | null | undefined): boolean {
    return typeof valor === 'string' && /^[a-z0-9][a-z0-9-]{2,63}$/i.test(valor);
}

export function leerPartnerStore(): string | null {
    try {
        const pareja = document.cookie.match(new RegExp(`(?:^|;\\s*)${CLAVE}=([^;]+)`));
        const valor = pareja ? decodeURIComponent(pareja[1]) : localStorage.getItem(CLAVE);
        return esSlugTienda(valor) ? valor : null;
    } catch {
        return null;
    }
}

export function fijarPartnerStore(slug: string): void {
    if (! esSlugTienda(slug)) return;
    const expira = new Date(Date.now() + DIAS * 24 * 60 * 60 * 1000).toUTCString();
    try {
        localStorage.setItem(CLAVE, slug);
        document.cookie = `${CLAVE}=${encodeURIComponent(slug)}; expires=${expira}; path=/; SameSite=Lax`;
    } catch {
        // Almacenamiento bloqueado: el backend sigue siendo la fuente de verdad.
    }
}

export function limpiarPartnerStore(): void {
    try {
        localStorage.removeItem(CLAVE);
        document.cookie = `${CLAVE}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
    } catch {
        // no-op
    }
}
