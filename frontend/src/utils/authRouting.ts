import type { Usuario } from '../types';

export type AuthRole = 'admin' | 'b2b_customer' | 'commissioner' | 'customer' | (string & {});

const RUTAS_POR_ROL: Record<string, string> = {
    admin: '/admin',
    b2b_customer: '/mi-tienda',
    commissioner: '/comisionista',
    customer: '/',
};

export function rutaInicialPorRol(role: AuthRole | null | undefined): string {
    return (role && RUTAS_POR_ROL[role]) || '/';
}

export function rutaUsuario(usuario: Usuario | null): string {
    if (!usuario) return '/';
    if (usuario.rol === 'Administrador') return rutaInicialPorRol('admin');
    if (usuario.rol === 'Comisionista') return rutaInicialPorRol('commissioner');
    if (usuario.rol === 'Cliente') return rutaInicialPorRol('b2b_customer');
    if (usuario.rol === 'Cliente Ordinario') return rutaInicialPorRol('customer');
    return '/';
}

export function limpiarSesionLocal(): void {
    localStorage.removeItem('orvex_token');
    localStorage.removeItem('orvex_user');
    localStorage.removeItem('orvex_last_view');
}
