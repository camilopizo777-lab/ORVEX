import { useEffect, useState } from 'react';
import { ArrowRight, BadgeCheck, MapPin, Package, Store as StoreIcon } from 'lucide-react';
import { apiFetch } from '../../services/api';

interface TiendaPublica {
    id: number;
    name: string;
    slug: string;
    country: string;
    city?: string | null;
    logo?: string | null;
    available_products_count: number;
    total_units: number;
    url: string;
}

function iniciales(nombre: string): string {
    return nombre.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('');
}

/** Directorio elegante de Tiendas Oficiales B2B — estilo marketplace premium. */
export function AlliedStoresSection({ compacta = false, country }: { compacta?: boolean; country?: string }) {
    const [tiendas, setTiendas] = useState<TiendaPublica[]>([]);

    useEffect(() => {
        const control = new AbortController();
        const temporizador = window.setTimeout(() => control.abort(), 6000);
        apiFetch('/api/public-stores', { signal: control.signal })
            .then(r => r.ok ? r.json() : Promise.reject(new Error('No disponible')))
            .then((d: { stores?: TiendaPublica[] }) => setTiendas(
                country ? (d.stores ?? []).filter(t => t.country === country) : (d.stores ?? []),
            ))
            .catch(() => setTiendas([]))
            .finally(() => window.clearTimeout(temporizador));
        return () => control.abort();
    }, [country]);

    if (tiendas.length === 0) return null;

    const irATienda = (tienda: TiendaPublica) => {
        const enApp = sessionStorage.getItem('orvex_app_b2c') === '1'
            || new URLSearchParams(window.location.search).get('app') === 'b2c';
        window.location.assign(`/tienda/${tienda.slug}${enApp ? '?app=b2c' : ''}`);
    };

    return (
        <section id={compacta ? undefined : 'tiendas-oficiales'} className={compacta ? 'm-allied' : 'allied-stores'} aria-label="Tiendas Oficiales Aliadas">
            <header className="allied-header">
                <div className="allied-heading">
                    <span className="allied-icon"><StoreIcon size={19} /></span>
                    <div>
                        <h2>Tiendas Oficiales</h2>
                        <p>Compra directamente a distribuidores verificados de ORVEX</p>
                    </div>
                </div>
                <span className="allied-count">{tiendas.length} tiendas activas</span>
            </header>

            <div className="allied-grid">
                {tiendas.map(tienda => (
                    <button
                        type="button"
                        key={tienda.id}
                        className="allied-card"
                        onClick={() => irATienda(tienda)}
                        aria-label={`Visitar ${tienda.name}`}
                    >
                        <span className="allied-avatar">
                            {tienda.logo
                                ? <img src={tienda.logo} alt="" decoding="async" loading="lazy" />
                                : iniciales(tienda.name)}
                        </span>
                        <span className="allied-info">
                            <strong>{tienda.name}</strong>
                            <small className="allied-verified"><BadgeCheck size={13} /> Tienda Verificada</small>
                            <small className="allied-location"><MapPin size={12} /> {tienda.city || tienda.country}</small>
                            <small className="allied-stats"><Package size={12} /> {tienda.available_products_count} referencias · {tienda.total_units.toLocaleString('es-CO')} uds.</small>
                        </span>
                        <ArrowRight size={17} className="allied-arrow" aria-hidden="true" />
                    </button>
                ))}
            </div>
        </section>
    );
}
