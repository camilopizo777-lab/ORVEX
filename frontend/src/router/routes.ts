import type { Usuario } from '../types';
import { LEGAL_SECTIONS, type LegalSlug } from '../components/legal/LegalCenterView';
import { extraerSlugRuta } from '../utils/routeResolver';

export type VistaApp =
  | 'tienda'
  | 'admin'
  | 'proveedor'
  | 'vendedor'
  | 'comisionista'
  | 'commissioner-password'
  | 'cliente'
  | 'factura'
  | 'recibo'
  | 'store-checkout'
  | 'store-confirmation'
  | 'store-owner'
  | 'login'
  | 'customizer';

export const VISTAS_VALIDAS: readonly VistaApp[] = [
  'tienda',
  'admin',
  'proveedor',
  'vendedor',
  'comisionista',
  'commissioner-password',
  'cliente',
  'factura',
  'recibo',
  'store-checkout',
  'store-confirmation',
  'store-owner',
  'login',
  'customizer',
] as const;

export function legalSlugFromPath(pathname: string): LegalSlug | null {
  const slug = pathname.match(/^\/legal\/([^/]+)\/?$/)?.[1];
  return LEGAL_SECTIONS.find((section) => section.slug === slug)?.slug ?? null;
}

export function esRolInterno(rol: Usuario['rol'] | null | undefined): boolean {
  return rol === 'Administrador' || rol === 'Cliente' || rol === 'Comisionista';
}

/** Extrae el primer segmento de la ruta y lo valida como slug de tienda. */
export function slugDeRuta(pathname: string): string | null {
  const partes = pathname.split('/').filter(Boolean);
  // Soporta tanto /{slug} como /tienda/{slug} (enlaces compartidos por B2B).
  if (partes[0]?.toLowerCase() === 'tienda' && partes[1]) {
    return /^[a-z0-9][a-z0-9-]{2,63}$/i.test(partes[1]) ? partes[1] : null;
  }
  return extraerSlugRuta(pathname);
}

export function esRutaDeTiendaPublica(pathname: string): boolean {
  const partes = pathname.split('/').filter(Boolean);
  if (partes[0]?.toLowerCase() === 'tienda') return Boolean(partes[1]);
  return (
    partes.length === 1 &&
    ![
      'account',
      'admin',
      'commissioner',
      'legal',
      'login',
      'my-store',
      'orders',
      'quotes',
      'saved-lists',
      'stores',
      'tiendas-oficiales',
    ].includes(partes[0].toLowerCase())
  );
}
