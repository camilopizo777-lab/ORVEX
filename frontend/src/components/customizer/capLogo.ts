import type { CapLogo } from './capTypes';

/** Tamaño máximo del archivo de logo (2 MB) y del SVG saneado (256 KB). */
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_SVG_BYTES = 256 * 1024;

export interface LogoProcesado {
    logo: CapLogo;
    imagen: HTMLImageElement;
}

/**
 * Sanea un SVG antes de rasterizarlo: elimina scripts, foreignObject,
 * event handlers y CUALQUIER referencia externa (href/xlink:href http/https)
 * para que el canvas no quede "tainted" y WebGL pueda subir la textura.
 */
export function sanearSvg(svg: string): string {
    const documento = new DOMParser().parseFromString(svg, 'image/svg+xml');
    if (documento.querySelector('parsererror')) {
        throw new Error('El SVG no tiene un formato válido.');
    }
    const raiz = documento.documentElement;
    if (raiz.tagName.toLowerCase() !== 'svg') {
        throw new Error('El archivo no es un SVG válido.');
    }

    raiz.querySelectorAll('script, foreignObject, animate, set, audio, video, iframe, use, image').forEach(nodo => nodo.remove());
    raiz.querySelectorAll('*').forEach(nodo => {
        for (const atributo of [...nodo.attributes]) {
            const nombre = atributo.name.toLowerCase();
            const valor = atributo.value.trim().toLowerCase();
            const esHref = nombre === 'href' || nombre.endsWith(':href') || nombre === 'xlink:href';
            const esExterno = /^(https?:)?\/\//.test(valor) || valor.startsWith('data:');
            if (esHref && esExterno) {
                nodo.removeAttribute(atributo.name);
                continue;
            }
            if (nombre.startsWith('on') || nombre === 'style' && /url\s*\(/.test(valor)) {
                nodo.removeAttribute(atributo.name);
            }
        }
    });

    const resultado = new XMLSerializer().serializeToString(raiz);
    if (resultado.length > MAX_SVG_BYTES) {
        throw new Error('El SVG es demasiado grande (máximo 256 KB).');
    }
    return resultado;
}

function leerComoDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const lector = new FileReader();
        lector.onload = () => resolve(String(lector.result));
        lector.onerror = () => reject(new Error('No fue posible leer el archivo.'));
        lector.readAsDataURL(file);
    });
}

/**
 * Valida, sanea y rasteriza el logo subido. Devuelve un CapLogo con un data URL
 * 100% local (CSP-safe) y un HTMLImageElement listo para ctx.drawImage().
 */
export async function procesarLogo(file: File, version: number): Promise<LogoProcesado> {
    if (file.size > MAX_BYTES) {
        throw new Error('El logo debe pesar menos de 2 MB.');
    }
    const esPng = file.type === 'image/png';
    const esSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
    if (!esPng && !esSvg) {
        throw new Error('Formato no soportado. Usa PNG o SVG.');
    }

    let src = await leerComoDataUrl(file);
    if (esSvg) {
        const texto = atob(src.split(',')[1] ?? '');
        src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sanearSvg(texto))}`;
    }

    const imagen = new Image();
    imagen.decoding = 'sync';
    imagen.src = src;
    await imagen.decode();
    if (!imagen.naturalWidth || !imagen.naturalHeight) {
        throw new Error('El logo no se pudo rasterizar.');
    }

    return {
        logo: {
            nombre: file.name.slice(0, 80),
            tipo: esSvg ? 'image/svg+xml' : 'image/png',
            src,
            ancho: imagen.naturalWidth,
            alto: imagen.naturalHeight,
            escala: 0.8,
            version,
        },
        imagen,
    };
}
