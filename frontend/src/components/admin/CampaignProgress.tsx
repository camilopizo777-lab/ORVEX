import { Check, Circle } from 'lucide-react';
import type { Campaign } from '../OrvexCampaignCarousel';

interface CampaignProgressProps {
    campañas: Campaign[];
    onSeleccionar?: (campaña: Campaign) => void;
}

function vigente(campaña: Campaign, ahora: number): boolean {
    if (campaña.status !== 'published') return false;
    if (campaña.starts_at && new Date(campaña.starts_at).getTime() > ahora) return false;
    if (campaña.ends_at && new Date(campaña.ends_at).getTime() < ahora) return false;
    return true;
}

/** Muestra el estado real de las cinco posiciones del carrusel. */
export function CampaignProgress({ campañas, onSeleccionar }: CampaignProgressProps) {
    const ahora = Date.now();
    const slots = Array.from({ length: 5 }, (_, indice) => {
        const campaña = campañas.find(item => Number(item.position ?? 0) === indice);
        if (!campaña) return { indice, estado: 'vacio' as const, campaña: null };
        if (vigente(campaña, ahora)) return { indice, estado: 'activo' as const, campaña };
        if (campaña.status === 'published') return { indice, estado: 'programada' as const, campaña };
        return { indice, estado: 'inactiva' as const, campaña };
    });
    const activas = slots.filter(slot => slot.estado === 'activo').length;

    return (
        <div className="campaign-progress" aria-label={`${activas} de 5 posiciones activas`}>
            <div className="campaign-progress-head">
                <span className="campaign-progress-label">Posiciones del carrusel</span>
                <strong className="campaign-progress-count">
                    <Check size={13} aria-hidden="true" /> {activas} de 5 activas
                </strong>
            </div>
            <div className="campaign-progress-track">
                {slots.map(slot => (
                    <button
                        type="button"
                        key={slot.indice}
                        className={`campaign-progress-slot es-${slot.estado}`}
                        onClick={() => slot.campaña && onSeleccionar?.(slot.campaña)}
                        disabled={!slot.campaña}
                        title={slot.campaña
                            ? `${slot.campaña.title} · ${slot.estado === 'activo' ? 'Activa' : slot.estado === 'programada' ? 'Publicada fuera de vigencia' : 'Inactiva'}`
                            : `Posición ${slot.indice + 1} vacía`}
                        aria-label={`Posición ${slot.indice + 1}: ${slot.campaña?.title ?? 'vacía'}`}
                    >
                        {slot.estado === 'activo' ? <Check size={13} aria-hidden="true" /> : <Circle size={9} aria-hidden="true" />}
                        <span>{slot.indice + 1}</span>
                    </button>
                ))}
            </div>
            <div className="campaign-progress-legend">
                <span><i className="es-activo" /> Activa</span>
                <span><i className="es-programada" /> Programada</span>
                <span><i className="es-inactiva" /> Inactiva</span>
                <span><i className="es-vacio" /> Vacía</span>
            </div>
        </div>
    );
}
