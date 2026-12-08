import { useState, type ReactNode } from 'react';
import { Copy, Store, Check } from 'lucide-react';

/** Enlace directo B2C de la tienda del distribuidor, listo para compartir. */
export function ShareStoreLink({ slug, nombre }: { slug: string; nombre?: string }): ReactNode {
    const [copiado, setCopiado] = useState(false);
    const url = `${window.location.origin}/tienda/${slug}`;

    return (
        <div className="share-store-link" aria-label="Enlace de mi tienda B2C">
            <div><Store size={16} /> <strong>{nombre ?? 'Mi tienda B2C'}</strong></div>
            <code>{url}</code>
            <button type="button" onClick={() => {
                void navigator.clipboard?.writeText(url).then(() => {
                    setCopiado(true);
                    window.setTimeout(() => setCopiado(false), 1500);
                });
            }}>
                {copiado ? <Check size={14} /> : <Copy size={14} />}
                {copiado ? 'Copiado' : 'Copiar enlace'}
            </button>
            <a href={url} target="_blank" rel="noopener noreferrer">Ver mi tienda B2C</a>
        </div>
    );
}
