/**
 * Utilidades de color para el branding B2B.
 * - Sanea hexadecimales antes de inyectarlos en CSSOM (defensa en profundidad).
 * - Calcula la luminancia relativa WCAG para decidir el color de texto de los botones.
 */

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Devuelve el color únicamente si es un hexadecimal válido; si no, el fallback. */
export function hexSeguro(color: string | null | undefined, fallback: string): string {
    return color && HEX.test(color.trim()) ? color.trim() : fallback;
}

function expandir(hex: string): string {
    const limpio = hex.replace('#', '');
    if (limpio.length === 3) {
        return limpio.split('').map(caracter => caracter + caracter).join('');
    }
    return limpio;
}

function componenteSRGB(valor: number): number {
    const canal = valor / 255;
    return canal <= 0.03928 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
}

/** Luminancia relativa según WCAG 2.1 (0 = negro, 1 = blanco). */
export function luminanciaRelativa(color: string): number {
    if (!HEX.test(color)) return 0;
    const hex = expandir(color);
    const r = componenteSRGB(parseInt(hex.slice(0, 2), 16));
    const g = componenteSRGB(parseInt(hex.slice(2, 4), 16));
    const b = componenteSRGB(parseInt(hex.slice(4, 6), 16));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Texto oscuro sobre colores claros; texto blanco sobre colores oscuros. */
export function colorTextoColor(color: string): string {
    return luminanciaRelativa(color) > 0.4 ? '#0B0B0D' : '#FFFFFF';
}

export interface ColoresB2B {
    primary: string;
    accent: string;
    foreground: string;
}

/** Resuelve los tres tokens de una tienda B2B, con saneado y contraste automático. */
export function coloresB2B(
    primary: string | null | undefined,
    accent: string | null | undefined,
    fallbackPrimary = '#d4af37',
    fallbackAccent = '#a77c00',
): ColoresB2B {
    const primarySeguro = hexSeguro(primary, fallbackPrimary);
    const accentSeguro = hexSeguro(accent, fallbackAccent);
    return {
        primary: primarySeguro,
        accent: accentSeguro,
        foreground: colorTextoColor(primarySeguro),
    };
}
