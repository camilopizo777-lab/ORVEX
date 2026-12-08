import { useEffect, useState } from 'react';
import { apiFetch } from '../services/api';

export interface OfficialStore {
    id: number;
    name: string;
    slug: string;
    country: string;
    city?: string | null;
    logo?: string | null;
    available_products_count: number;
    total_units: number;
    url?: string;
}

interface PublicStoresResponse {
    stores?: OfficialStore[];
}

/** Tiendas B2B activas reales, servidas por GET /api/public/stores. */
export function useOfficialStores(): { stores: OfficialStore[]; loading: boolean } {
    const [stores, setStores] = useState<OfficialStore[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const controller = new AbortController();
        apiFetch('/api/public/stores', { headers: { Accept: 'application/json' }, signal: controller.signal })
            .then(async response => {
                if (!response.ok) return { stores: [] } as PublicStoresResponse;
                return await response.json() as PublicStoresResponse;
            })
            .then(data => setStores(Array.isArray(data.stores) ? data.stores : []))
            .catch(() => setStores([]))
            .finally(() => setLoading(false));
        return () => controller.abort();
    }, []);

    return { stores, loading };
}

/** Iniciales para el avatar circular cuando no hay logo. */
export function initialsOf(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(word => word[0]?.toUpperCase() ?? '')
        .join('') || 'OR';
}
