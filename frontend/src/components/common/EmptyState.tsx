import type { LucideIcon } from 'lucide-react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
    mensaje: string;
    titulo?: string;
    icono?: LucideIcon;
}

/** Estado vacío coherente en todos los paneles: ícono, título y mensaje. */
export function EmptyState({ mensaje, titulo, icono: Icono = Inbox }: EmptyStateProps) {
    return (
        <div className="admin-empty-state orvex-empty" role="status">
            <span className="orvex-empty-icon" aria-hidden="true"><Icono size={23} strokeWidth={1.8} /></span>
            {titulo ? <strong className="orvex-empty-title">{titulo}</strong> : null}
            <p className="orvex-empty-message">{mensaje}</p>
        </div>
    );
}
