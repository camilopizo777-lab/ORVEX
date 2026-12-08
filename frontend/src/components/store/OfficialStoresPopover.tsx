import { useEffect, useMemo, useRef, useState } from 'react';
import { BadgeCheck, ChevronRight, Search, Store } from 'lucide-react';
import { initialsOf, type OfficialStore } from '../../hooks/useOfficialStores';

interface OfficialStoresPopoverProps {
    stores: OfficialStore[];
    onSelectStore: (slug: string) => void;
    onExploreAll: () => void;
}

/** Desplegable flotante de Tiendas Oficiales con buscador en vivo. */
export function OfficialStoresPopover({ stores, onSelectStore, onExploreAll }: OfficialStoresPopoverProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const wrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (event: MouseEvent) => {
            if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    const filtradas = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return stores;
        return stores.filter(store =>
            store.name.toLowerCase().includes(q) || (store.country ?? '').toLowerCase().includes(q),
        );
    }, [query, stores]);

    return (
        <div className="orvex-stores-popover-wrap" ref={wrapperRef}>
            <button
                type="button"
                className={`nav-stores-link${open ? ' is-open' : ''}`}
                onClick={() => setOpen(value => !value)}
                aria-expanded={open}
                aria-haspopup="dialog"
                aria-label="Ver Tiendas Oficiales"
            >
                <Store size={13} aria-hidden="true" /> Tiendas Oficiales
            </button>
            {open && (
                <div className="orvex-stores-popover" role="dialog" aria-label="Tiendas Oficiales">
                    <label className="orvex-stores-search">
                        <Search size={16} aria-hidden="true" />
                        <input
                            autoFocus
                            type="search"
                            value={query}
                            onChange={event => setQuery(event.target.value)}
                            placeholder="Buscar tiendas..."
                            aria-label="Buscar tiendas por nombre o país"
                        />
                    </label>
                    <div className="orvex-stores-grid">
                        {filtradas.length === 0 ? (
                            <p className="orvex-stores-empty">No hay tiendas que coincidan con “{query}”.</p>
                        ) : filtradas.map(store => (
                            <button
                                type="button"
                                key={store.id}
                                className="orvex-stores-card"
                                onClick={() => { setOpen(false); onSelectStore(store.slug); }}
                            >
                                <div className="orvex-stores-card-head">
                                    <span className="orvex-stores-avatar">
                                        {store.logo
                                            ? <img src={store.logo} alt="" loading="lazy" />
                                            : initialsOf(store.name)}
                                    </span>
                                    <span className="orvex-stores-flag" aria-label={store.country}>
                                        {store.country === 'Colombia' ? '🇨🇴' : store.country === 'Ecuador' ? '🇪🇨' : store.country === 'Panamá' ? '🇵🇦' : '🇻🇪'}
                                    </span>
                                </div>
                                <strong>{store.name}</strong>
                                <span className="orvex-stores-verified"><BadgeCheck size={12} aria-hidden="true" /> Tienda Verificada</span>
                                <span className="orvex-stores-count">{store.available_products_count} referencias</span>
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        className="orvex-stores-explore"
                        onClick={() => { setOpen(false); onExploreAll(); }}
                    >
                        Explorar todas las tiendas <ChevronRight size={15} aria-hidden="true" />
                    </button>
                </div>
            )}
        </div>
    );
}
