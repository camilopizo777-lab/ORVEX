import { useMemo } from 'react';

/** Comprueba si el navegador puede crear un contexto WebGL (una sola vez por montaje). */
export function useWebglDisponible(): boolean {
    return useMemo(() => {
        if (typeof document === 'undefined') return false;
        try {
            const canvas = document.createElement('canvas');
            const contexto =
                canvas.getContext('webgl2') ??
                canvas.getContext('webgl') ??
                canvas.getContext('experimental-webgl');
            const disponible = Boolean(contexto);
            if (contexto && 'getExtension' in contexto) {
                const extension = (contexto as WebGLRenderingContext).getExtension('WEBGL_lose_context');
                extension?.loseContext();
            }
            return disponible;
        } catch {
            return false;
        }
    }, []);
}
