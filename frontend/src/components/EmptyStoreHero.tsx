import { Images, Sparkles } from 'lucide-react';

interface EmptyStoreHeroProps {
    brandName: string;
    brandSuffix: string | null;
    title: string | null;
    subtitle: string | null;
}

/** Portada vacía de una tienda B2B: el dueño decide cuándo llenar su carrusel. */
export function EmptyStoreHero({ brandName, brandSuffix, title, subtitle }: EmptyStoreHeroProps) {
    return (
        <section className="empty-store-hero" aria-label="Portada de mi tienda">
            <div className="empty-store-hero-glow" aria-hidden="true" />
            <span className="empty-store-hero-brand">
                <Sparkles size={14} /> {brandName}{brandSuffix ? ` ${brandSuffix}` : ''}
            </span>
            <h1>{title || `Bienvenido a ${brandName}`}</h1>
            <p>{subtitle || 'Tu tienda está lista. Agrega campañas e inventario cuando quieras empezar a vender.'}</p>
            <span className="empty-store-hero-note store-guide-banner"><Images size={15} /> Haz tu primer pedido mayorista a ORVEX para surtir tu inventario</span>
        </section>
    );
}
