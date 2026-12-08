export type CapStyle = 'clasica' | 'trucker' | 'hiphop' | 'urbana';

export type CapZone = 'corona' | 'visera' | 'malla' | 'ojales';

export type CapColorMode = 'solido' | 'degradado';

export type CapGradientType = 'lineal' | 'radial';

export type CapFinish = 'algodon' | 'tecnica' | 'metalico';

export type CapMetal = 'dorado' | 'plata' | 'negro' | 'cobre';

export type CapVista = 'frente' | 'perfil' | 'atras' | 'superior' | 'trucker' | 'visera';

export type CapObjetivo = CapZone | CapVista;

/** Logo propio rasterizado localmente y proyectado en el panel frontal de la gorra. */
export interface CapLogo {
    nombre: string;
    tipo: 'image/png' | 'image/svg+xml';
    src: string;
    ancho: number;
    alto: number;
    escala: number;
    version: number;
}

/** Type guard para datos persistidos en localStorage (cero any). */
export function esCapLogo(valor: unknown): valor is CapLogo {
    if (typeof valor !== 'object' || valor === null) return false;
    const candidato = valor as Record<string, unknown>;
    return typeof candidato.nombre === 'string'
        && (candidato.tipo === 'image/png' || candidato.tipo === 'image/svg+xml')
        && typeof candidato.src === 'string'
        && candidato.src.startsWith('data:image/')
        && typeof candidato.ancho === 'number'
        && typeof candidato.alto === 'number'
        && typeof candidato.escala === 'number'
        && typeof candidato.version === 'number';
}

export interface DegradadoConfig {
    tipo: CapGradientType;
    inicio: string;
    medio: string;
    fin: string;
    usarMedio: boolean;
    angulo: number;
}

export interface ZoneColor {
    modo: CapColorMode;
    color: string;
    degradado: DegradadoConfig;
}

export type ZoneColors = Record<CapZone, ZoneColor>;

export interface EstiloCap {
    id: CapStyle;
    nombre: string;
    etiqueta: string;
    descripcion: string;
    paneles: number;
}

export interface AcabadoCap {
    id: CapFinish;
    nombre: string;
    descripcion: string;
    roughness: number;
    metalness: number;
}

export interface MetalCap {
    id: CapMetal;
    nombre: string;
    valor: string;
    roughness: number;
}

export interface ColorPaleta {
    nombre: string;
    valor: string;
}

export const ESTILOS: readonly EstiloCap[] = [
    {
        id: 'clasica',
        nombre: 'Clásica',
        etiqueta: 'Dad Hat',
        descripcion: 'Copa media-baja redondeada y visera curva.',
        paneles: 6,
    },
    {
        id: 'trucker',
        nombre: 'Trucker',
        etiqueta: 'Con malla',
        descripcion: 'Frente estructurado y malla perforada atrás.',
        paneles: 6,
    },
    {
        id: 'hiphop',
        nombre: 'Snapback',
        etiqueta: 'Visera plana',
        descripcion: 'Copa alta estructurada y visera plana ancha.',
        paneles: 6,
    },
    {
        id: 'urbana',
        nombre: 'Urbana',
        etiqueta: '5 paneles',
        descripcion: 'Perfil bajo aerodinámico de tela técnica.',
        paneles: 5,
    },
];

export const ZONAS: readonly { id: CapZone; nombre: string; ayuda: string }[] = [
    { id: 'corona', nombre: 'Corona', ayuda: 'Copa y paneles' },
    { id: 'visera', nombre: 'Visera', ayuda: 'Brim y costuras' },
    { id: 'malla', nombre: 'Malla / Trasera', ayuda: 'Solo Trucker' },
    { id: 'ojales', nombre: 'Ojales y botón', ayuda: 'Metales' },
];

export const ACABADOS: readonly AcabadoCap[] = [
    { id: 'algodon', nombre: 'Algodón mate', descripcion: 'Sarga textil, cero brillo', roughness: 0.9, metalness: 0 },
    { id: 'tecnica', nombre: 'Tela técnica', descripcion: 'Nylon semi-mate', roughness: 0.65, metalness: 0.05 },
    { id: 'metalico', nombre: 'Metálico / Satinado', descripcion: 'Ojales y botón metálicos', roughness: 0.35, metalness: 0.92 },
];

export const METALES: readonly MetalCap[] = [
    { id: 'dorado', nombre: 'Dorado', valor: '#d4af37', roughness: 0.32 },
    { id: 'plata', nombre: 'Plata', valor: '#cbd5e1', roughness: 0.28 },
    { id: 'negro', nombre: 'Negro mate', valor: '#27272a', roughness: 0.62 },
    { id: 'cobre', nombre: 'Cobre', valor: '#b87333', roughness: 0.4 },
];

export const PALETA: readonly ColorPaleta[] = [
    { nombre: 'Negro', valor: '#111827' },
    { nombre: 'Hueso', valor: '#f4f1ea' },
    { nombre: 'Rojo', valor: '#b91c1c' },
    { nombre: 'Azul real', valor: '#1d4ed8' },
    { nombre: 'Verde', valor: '#15803d' },
    { nombre: 'Arena', valor: '#d6c3a5' },
    { nombre: 'Violeta', valor: '#7c3aed' },
    { nombre: 'Naranja', valor: '#ea580c' },
    { nombre: 'Petróleo', valor: '#0891b2' },
    { nombre: 'Mostaza', valor: '#a16207' },
    { nombre: 'Gris', valor: '#71717a' },
    { nombre: 'Vino', valor: '#7f1d1d' },
];

export const CANTIDADES = [12, 24, 50, 100] as const;

export const DEGRADADO_BASE: DegradadoConfig = {
    tipo: 'lineal',
    inicio: '#b91c1c',
    medio: '#f4f1ea',
    fin: '#111827',
    usarMedio: false,
    angulo: 135,
};

export const COLORES_INICIALES: ZoneColors = {
    corona: { modo: 'solido', color: '#b91c1c', degradado: { ...DEGRADADO_BASE } },
    visera: { modo: 'solido', color: '#7f1d1d', degradado: { ...DEGRADADO_BASE, inicio: '#7f1d1d', fin: '#111827' } },
    malla: { modo: 'solido', color: '#3f3f46', degradado: { ...DEGRADADO_BASE, inicio: '#3f3f46', fin: '#18181b' } },
    ojales: { modo: 'solido', color: '#d4af37', degradado: { ...DEGRADADO_BASE, inicio: '#d4af37', fin: '#b87333' } },
};

export function nombreColor(hex: string): string {
    const limpio = hex.trim().toLowerCase();
    const encontrado = PALETA.find(color => color.valor.toLowerCase() === limpio);
    return encontrado ? encontrado.nombre : limpio.toUpperCase();
}

export function resumenColor(zona: ZoneColor): string {
    if (zona.modo === 'solido') {
        return `${nombreColor(zona.color)} sólido`;
    }

    const { inicio, fin, medio, usarMedio, tipo, angulo } = zona.degradado;
    const puntoMedio = usarMedio ? ` → ${nombreColor(medio)}` : '';
    const sufijo = tipo === 'lineal' ? ` ${angulo}°` : ' radial';
    return `Degradado ${nombreColor(inicio)}${puntoMedio} → ${nombreColor(fin)}${sufijo}`;
}

/** Versión compacta para el payload de cotización (máximo 40 caracteres). */
export function resumenColorCorto(zona: ZoneColor): string {
    if (zona.modo === 'solido') {
        return nombreColor(zona.color).slice(0, 40);
    }

    const { inicio, fin, tipo } = zona.degradado;
    const prefijo = tipo === 'radial' ? 'Degradado radial' : 'Degradado';
    return `${prefijo} ${nombreColor(inicio)}/${nombreColor(fin)}`.slice(0, 40);
}

export function etiquetaEstilo(estilo: CapStyle): string {
    return ESTILOS.find(item => item.id === estilo)?.nombre ?? 'Clásica';
}

export function esCapStyle(valor: unknown): valor is CapStyle {
    return valor === 'clasica' || valor === 'trucker' || valor === 'hiphop' || valor === 'urbana';
}

export function esAcabado(valor: unknown): valor is CapFinish {
    return valor === 'algodon' || valor === 'tecnica' || valor === 'metalico';
}

export function esMetal(valor: unknown): valor is CapMetal {
    return valor === 'dorado' || valor === 'plata' || valor === 'negro' || valor === 'cobre';
}

export function metalSeleccionado(id: CapMetal): MetalCap {
    return METALES.find(metal => metal.id === id) ?? METALES[0];
}

export function acabadoSeleccionado(id: CapFinish): AcabadoCap {
    return ACABADOS.find(acabado => acabado.id === id) ?? ACABADOS[0];
}
