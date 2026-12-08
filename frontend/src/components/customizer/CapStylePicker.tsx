import { ESTILOS, type CapStyle } from './capTypes';

function Silueta({ estilo }: { estilo: CapStyle }) {
    return (
        <svg viewBox="0 0 84 56" aria-hidden="true" className="cap-silueta">
            {estilo === 'trucker' ? (
                <>
                    <path d="M11 40C11 22 23 11 40 11s27 11 27 27z" fill="currentColor" opacity="0.18" />
                    <path d="M11 40C11 22 23 11 40 11s27 11 27 27" fill="none" stroke="currentColor" strokeWidth="2.4" />
                    <circle cx="21" cy="29" r="1.7" fill="currentColor" />
                    <circle cx="27" cy="22" r="1.7" fill="currentColor" />
                    <circle cx="19" cy="36" r="1.7" fill="currentColor" />
                    <circle cx="29" cy="32" r="1.7" fill="currentColor" />
                    <circle cx="35" cy="24" r="1.7" fill="currentColor" />
                    <path d="M55 36c9 1 16 6 18 11-3 3-13 3-22-1z" fill="currentColor" opacity="0.55" />
                </>
            ) : estilo === 'hiphop' ? (
                <>
                    <path d="M12 40C12 18 24 7 40 7s26 11 26 33z" fill="currentColor" opacity="0.18" />
                    <path d="M12 40C12 18 24 7 40 7s26 11 26 33" fill="none" stroke="currentColor" strokeWidth="2.4" />
                    <path d="M40 7v33M26 12c-2 9-2 19 0 28M54 12c2 9 2 19 0 28" fill="none" stroke="currentColor" strokeWidth="1.3" opacity="0.55" />
                    <path d="M54 38h25c2 0 2.4 5 0 5H54z" fill="currentColor" opacity="0.6" />
                </>
            ) : estilo === 'urbana' ? (
                <>
                    <path d="M12 40C12 24 24 14 40 14s26 10 26 26z" fill="currentColor" opacity="0.18" />
                    <path d="M12 40C12 24 24 14 40 14s26 10 26 26" fill="none" stroke="currentColor" strokeWidth="2.4" />
                    <path d="M40 14v26M25 17.5c-3 6-4 15-4 22.5M55 17.5c3 6 4 15 4 22.5" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.7" />
                    <path d="M55 36c8 1 13 5 15 9-3 3-12 3-19-1z" fill="currentColor" opacity="0.55" />
                </>
            ) : (
                <>
                    <path d="M12 40C12 23 24 12 40 12s26 11 26 28z" fill="currentColor" opacity="0.18" />
                    <path d="M12 40C12 23 24 12 40 12s26 11 26 28" fill="none" stroke="currentColor" strokeWidth="2.4" />
                    <path d="M40 12v28M27 15c-3 7-4 17-4 25M53 15c3 7 4 17 4 25" fill="none" stroke="currentColor" strokeWidth="1.3" opacity="0.6" />
                    <path d="M56 36c8 1 14 6 16 11-3 4-14 4-22 0z" fill="currentColor" opacity="0.55" />
                </>
            )}
        </svg>
    );
}

interface CapStylePickerProps {
    valor: CapStyle;
    onChange: (estilo: CapStyle) => void;
}

export function CapStylePicker({ valor, onChange }: CapStylePickerProps) {
    return (
        <div className="cap-style-grid" role="radiogroup" aria-label="Estilo de gorra">
            {ESTILOS.map(estilo => (
                <button
                    key={estilo.id}
                    type="button"
                    role="radio"
                    aria-checked={valor === estilo.id}
                    className={`cap-style-card ${valor === estilo.id ? 'activo' : ''}`}
                    onClick={() => onChange(estilo.id)}
                    title={estilo.descripcion}
                >
                    <span className="cap-style-icon">
                        <Silueta estilo={estilo.id} />
                    </span>
                    <span className="cap-style-text">
                        <strong>{estilo.nombre}</strong>
                        <small>{estilo.etiqueta}</small>
                    </span>
                    <span className="cap-style-dot" aria-hidden="true" />
                </button>
            ))}
        </div>
    );
}
