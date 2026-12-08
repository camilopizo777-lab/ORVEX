type Tono = 'verde' | 'dorado' | 'rojo' | 'azul' | 'morado' | 'gris';

interface StatusBadgeProps {
    texto: string;
    tono?: Tono;
    titulo?: string;
}

/** Insignia de estado con punto de color, coherente en los cuatro paneles. */
export function StatusBadge({ texto, tono = 'gris', titulo }: StatusBadgeProps) {
    return (
        <span className={`orvex-badge orvex-badge-${tono}`} title={titulo}>
            <span className="orvex-badge-dot" aria-hidden="true" />
            {texto}
        </span>
    );
}
