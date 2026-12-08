import { lazy, Suspense } from 'react';
import type { DisenoQuote } from './CapCustomizer';
import type { AppView } from '../../types';

const CapCustomizer = lazy(() =>
    import('./CapCustomizer').then(modulo => ({ default: modulo.CapCustomizer }))
);

interface CustomizerHostProps {
    visible: boolean;
    origen: AppView;
    onBack: (vista: AppView) => void;
    onRequestQuote: (diseno: DisenoQuote) => Promise<{ ok: boolean; mensaje: string }>;
}

function CargandoEstudio() {
    return (
        <div className="capx-loader" role="status" aria-live="polite">
            <span className="gorra-loader-ring" aria-hidden="true" />
            <span>Preparando el estudio 3D…</span>
        </div>
    );
}

/** Contenedor lazy del configurador 3D, extraído de App.tsx sin lógica propia. */
export function CustomizerHost({ visible, origen, onBack, onRequestQuote }: CustomizerHostProps) {
    if (!visible) return null;

    return (
        <Suspense fallback={<CargandoEstudio />}>
            <CapCustomizer
                onBack={() => onBack(origen)}
                onRequestQuote={onRequestQuote}
            />
        </Suspense>
    );
}
