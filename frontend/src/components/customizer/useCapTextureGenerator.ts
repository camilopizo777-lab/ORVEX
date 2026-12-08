import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { CapLogo, DegradadoConfig, ZoneColor, ZoneColors } from './capTypes';

const TAMANO = 512;
const ANISOTROPIA = 8;

export interface CapTexturas {
    corona: THREE.CanvasTexture;
    visera: THREE.CanvasTexture;
    malla: THREE.CanvasTexture;
    mallaAlpha: THREE.CanvasTexture;
}

function crearCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
    const canvas = document.createElement('canvas');
    canvas.width = TAMANO;
    canvas.height = TAMANO;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('No fue posible crear el contexto 2D para las texturas de la gorra.');
    }
    return { canvas, ctx };
}

function hexToRgba(hex: string, alfa: number): string {
    const limpio = hex.replace('#', '');
    const completo = limpio.length === 3 ? limpio.split('').map(c => c + c).join('') : limpio;
    const numero = Number.parseInt(completo || '111827', 16);
    const r = (numero >> 16) & 255;
    const g = (numero >> 8) & 255;
    const b = numero & 255;
    return `rgba(${r}, ${g}, ${b}, ${alfa})`;
}

export function pintarDegradado(ctx: CanvasRenderingContext2D, config: DegradadoConfig): void {
    const centro = TAMANO / 2;

    if (config.tipo === 'radial') {
        const radial = ctx.createRadialGradient(centro, centro, TAMANO * 0.04, centro, centro, TAMANO * 0.62);
        radial.addColorStop(0, config.inicio);
        radial.addColorStop(config.usarMedio ? 0.52 : 0.5, config.usarMedio ? config.medio : config.inicio);
        radial.addColorStop(1, config.fin);
        ctx.fillStyle = radial;
    } else {
        const radianes = (config.angulo * Math.PI) / 180;
        const alcance = TAMANO * 0.72;
        const dx = Math.cos(radianes) * alcance;
        const dy = Math.sin(radianes) * alcance;
        const lineal = ctx.createLinearGradient(centro - dx, centro - dy, centro + dx, centro + dy);
        lineal.addColorStop(0, config.inicio);
        if (config.usarMedio) {
            lineal.addColorStop(0.5, config.medio);
        }
        lineal.addColorStop(1, config.fin);
        ctx.fillStyle = lineal;
    }

    ctx.fillRect(0, 0, TAMANO, TAMANO);
}

/**
 * Trama de sarga (twill) + micro-fibra, fusionada en modo multiply.
 * Se refuerza el contraste de la diagonal principal y se añade una sarga
 * cruzada inversa muy tenue para dar cuerpo textil sin aspecto de lija.
 */
function aplicarGranoTextil(ctx: CanvasRenderingContext2D, intensidad = 1): void {
    const paso = 5;

    // Sarga principal (diagonal descendente).
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.18 * intensidad;
    ctx.strokeStyle = '#0b0b0b';
    ctx.lineWidth = 1.4;
    for (let i = -TAMANO; i < TAMANO * 2; i += paso) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + TAMANO, TAMANO);
        ctx.stroke();
    }
    ctx.restore();

    // Sarga cruzada inversa: apenas perceptible, aporta profundidad al tejido.
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.045 * intensidad;
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 0.8;
    for (let i = -TAMANO; i < TAMANO * 2; i += paso * 3) {
        ctx.beginPath();
        ctx.moveTo(i, TAMANO);
        ctx.lineTo(i + TAMANO, 0);
        ctx.stroke();
    }
    ctx.restore();

    // Hilo claro entre diagonales (realce de la trama).
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.09 * intensidad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    for (let i = -TAMANO; i < TAMANO * 2; i += paso * 2) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + TAMANO, TAMANO);
        ctx.stroke();
    }
    ctx.restore();

    // Micro-fibra aleatoria.
    const imagen = ctx.getImageData(0, 0, TAMANO, TAMANO);
    const datos = imagen.data;
    for (let i = 0; i < datos.length; i += 4) {
        const ruido = (Math.random() - 0.5) * 12 * intensidad;
        datos[i] = Math.min(255, Math.max(0, datos[i] + ruido));
        datos[i + 1] = Math.min(255, Math.max(0, datos[i + 1] + ruido));
        datos[i + 2] = Math.min(255, Math.max(0, datos[i + 2] + ruido));
    }
    ctx.putImageData(imagen, 0, 0);
}

/** Seis filas de puntada tonal sobre la visera + remate del borde. */
function pintarCosturasVisera(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (let fila = 0; fila < 6; fila++) {
        const y = TAMANO * (0.2 + fila * 0.113);
        const curva = 7 + fila * 1.2;

        ctx.strokeStyle = 'rgba(0, 0, 0, 0.26)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([9, 6]);
        ctx.beginPath();
        ctx.moveTo(0, y + 1.4);
        ctx.quadraticCurveTo(TAMANO / 2, y - curva + 1.4, TAMANO, y + 1.4);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, y - 1);
        ctx.quadraticCurveTo(TAMANO / 2, y - curva - 1, TAMANO, y - 1);
        ctx.stroke();
    }

    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, TAMANO * 0.985);
    ctx.lineTo(TAMANO, TAMANO * 0.985);
    ctx.stroke();
    ctx.restore();
}

function finalizar(canvas: HTMLCanvasElement, conColor: boolean): THREE.CanvasTexture {
    const textura = new THREE.CanvasTexture(canvas);
    textura.colorSpace = conColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    textura.wrapS = THREE.RepeatWrapping;
    textura.wrapT = THREE.RepeatWrapping;
    textura.anisotropy = ANISOTROPIA;
    textura.needsUpdate = true;
    return textura;
}

function pintarBase(ctx: CanvasRenderingContext2D, zona: ZoneColor): void {
    if (zona.modo === 'degradado') {
        pintarDegradado(ctx, zona.degradado);
        return;
    }
    ctx.fillStyle = zona.color;
    ctx.fillRect(0, 0, TAMANO, TAMANO);
}

/**
 * Dibuja el logo en el panel frontal de la textura de corona, preservando su
 * relación de aspecto y centrándolo. El canvas ya es same-origin (data URL
 * sanada), por lo que WebGL puede subir la textura sin SecurityError.
 */
function pintarLogoCorona(
    ctx: CanvasRenderingContext2D,
    logo: CapLogo | null,
    imagen: HTMLImageElement | null,
): void {
    if (!imagen || !logo) return;
    const proporcion = Math.min(logo.ancho, logo.alto) || 1;
    const escala = Math.max(0.5, Math.min(1.2, logo.escala));
    const anchoMaximo = TAMANO * 0.34 * escala;
    const altoMaximo = TAMANO * 0.22 * escala;
    const factor = Math.min(anchoMaximo / logo.ancho, altoMaximo / logo.alto);
    const ancho = logo.ancho * factor;
    const alto = logo.alto * factor;

    // UV de SphereGeometry: el frente (visera en +X) cae cerca del centro-U.
    const x = TAMANO * 0.5 - ancho / 2;
    const y = TAMANO * 0.46 - alto / 2;

    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.92 / Math.max(0.4, proporcion / 512));
    ctx.drawImage(imagen, x, y, ancho, alto);
    ctx.restore();
}

export function crearTexturaCorona(zona: ZoneColor, logo?: CapLogo | null, imagen?: HTMLImageElement | null): THREE.CanvasTexture {
    const { canvas, ctx } = crearCanvas();
    pintarBase(ctx, zona);
    aplicarGranoTextil(ctx, 1);
    pintarLogoCorona(ctx, logo ?? null, imagen ?? null);
    return finalizar(canvas, true);
}

export function crearTexturaVisera(zona: ZoneColor): THREE.CanvasTexture {
    const { canvas, ctx } = crearCanvas();
    pintarBase(ctx, zona);
    aplicarGranoTextil(ctx, 1);
    pintarCosturasVisera(ctx);
    return finalizar(canvas, true);
}

function pintarHexagonos(ctx: CanvasRenderingContext2D, relleno: string, tamanoHex: number): void {
    const radio = tamanoHex;
    const ancho = radio * Math.sqrt(3);
    const alto = radio * 2;
    const pasoX = ancho;
    const pasoY = alto * 0.75;

    ctx.fillStyle = relleno;
    for (let fila = -1; fila * pasoY < TAMANO + alto; fila++) {
        for (let columna = -1; columna * pasoX < TAMANO + ancho; columna++) {
            const cx = columna * pasoX + (fila % 2 === 0 ? 0 : ancho / 2);
            const cy = fila * pasoY;
            ctx.beginPath();
            for (let lado = 0; lado < 6; lado++) {
                const angulo = (Math.PI / 3) * lado + Math.PI / 6;
                const x = cx + Math.cos(angulo) * radio * 0.92;
                const y = cy + Math.sin(angulo) * radio * 0.92;
                if (lado === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fill();
        }
    }
}

export function crearTexturaMalla(zona: ZoneColor): THREE.CanvasTexture {
    const { canvas, ctx } = crearCanvas();
    pintarBase(ctx, zona);
    aplicarGranoTextil(ctx, 0.55);

    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.5;
    pintarHexagonos(ctx, hexToRgba('#000000', 0.35), 26);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.25;
    pintarHexagonos(ctx, hexToRgba('#ffffff', 0.25), 24);
    ctx.restore();

    return finalizar(canvas, true);
}

/** Mapa de opacidad: blanco = hilo, negro = agujero hexagonal. */
export function crearAlphaMalla(): THREE.CanvasTexture {
    const { canvas, ctx } = crearCanvas();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, TAMANO, TAMANO);
    pintarHexagonos(ctx, '#000000', 26);
    return finalizar(canvas, false);
}

export function crearTexturas(
    colores: ZoneColors,
    logo?: CapLogo | null,
    imagenLogo?: HTMLImageElement | null,
): CapTexturas {
    return {
        corona: crearTexturaCorona(colores.corona, logo, imagenLogo),
        visera: crearTexturaVisera(colores.visera),
        malla: crearTexturaMalla(colores.malla),
        mallaAlpha: crearAlphaMalla(),
    };
}

function claveZona(zona: ZoneColor): string {
    if (zona.modo === 'solido') return `s:${zona.color}`;
    const d = zona.degradado;
    return `g:${d.tipo}:${d.inicio}:${d.medio}:${d.fin}:${d.usarMedio ? 1 : 0}:${d.angulo}`;
}

/**
 * Genera texturas procedurales en canvas y libera las anteriores al cambiar
 * cualquier color. Cada cambio de zona produce un set nuevo y hace dispose()
 * del set anterior para no acumular texturas en la GPU.
 */
export function useCapTextures(
    colores: ZoneColors,
    logo?: CapLogo | null,
    imagenLogo?: HTMLImageElement | null,
): CapTexturas {
    const clave = `${claveZona(colores.corona)}|${claveZona(colores.visera)}|${claveZona(colores.malla)}|${logo?.version ?? 0}:${logo?.escala ?? 1}`;
    const texturas = useMemo(
        () => crearTexturas(colores, logo, imagenLogo),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [clave],
    );

    useEffect(
        () => () => {
            texturas.corona.dispose();
            texturas.visera.dispose();
            texturas.malla.dispose();
            texturas.mallaAlpha.dispose();
        },
        [texturas]
    );

    return texturas;
}
