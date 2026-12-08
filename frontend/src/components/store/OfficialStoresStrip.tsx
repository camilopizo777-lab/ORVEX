import { BadgeCheck, ChevronRight, Store } from 'lucide-react';
import { initialsOf, type OfficialStore } from '../../hooks/useOfficialStores';

interface OfficialStoresStripProps {
    stores: OfficialStore[];
    onSelectStore: (slug: string) => void;
    onExploreAll: () => void;
}

/** Franja compacta de Tiendas Oficiales sobre el catálogo. */
export function OfficialStoresStrip({ stores, onSelectStore, onExploreAll }: OfficialStoresStripProps) {
    if (stores.length === 0) return null;

    return (
        <section className="orvex-stores-strip" aria-labelledby="orvex-stores-strip-title">
            <div className="orvex-stores-strip-head">
                <h2 id="orvex-stores-strip-title"><Store size={16} aria-hidden="true" /> Tiendas Oficiales</h2>
                <button type="button" className="orvex-stores-strip-all" onClick={onExploreAll}>
                    Ver todas las tiendas <ChevronRight size={14} aria-hidden="true" />
                </button>
            </div>
            <div className="orvex-stores-strip-row">
                {stores.map(store => (
                    <button
                        type="button"
                        key={store.id}
                        className="orvex-stores-strip-card"
                        onClick={() => onSelectStore(store.slug)}
                    >
                        <span className="orvex-stores-strip-avatar">
                            {store.logo
                                ? <img src={store.logo} alt="" loading="lazy" />
                                : initialsOf(store.name)}
                            <span className="orvex-stores-strip-badge" title="Tienda Verificada"><BadgeCheck size={13} aria-hidden="true" /></span>
                        </span>
                        <span className="orvex-stores-strip-copy">
                            <strong>{store.name}</strong>
                            <small>{store.available_products_count} referencias disponibles</small>
                        </span>
                    </button>
                ))}
            </div>
        </section>
    );
}
