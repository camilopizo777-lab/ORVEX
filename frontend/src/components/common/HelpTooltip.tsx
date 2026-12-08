import { useId } from 'react';
import { Info } from 'lucide-react';

interface HelpTooltipProps {
    texto: string;
}

/** Ayuda contextual accesible: se abre con hover y con foco de teclado. */
export function HelpTooltip({ texto }: HelpTooltipProps) {
    const id = useId();
    return (
        <span className="orvex-help">
            <button type="button" className="orvex-help-trigger" aria-label="Mostrar ayuda" aria-describedby={id}>
                <Info size={12} aria-hidden="true" />
            </button>
            <span className="orvex-help-bubble" role="tooltip" id={id}>{texto}</span>
        </span>
    );
}
