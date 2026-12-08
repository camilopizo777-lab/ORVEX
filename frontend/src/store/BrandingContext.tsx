import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiFetch } from '../services/api';
import { coloresB2B } from '../utils/brandColor';

export interface BrandSettings {
    id?: number;
    brand_name: string;
    brand_suffix: string;
    tagline: string | null;
    description: string | null;
    logo_path: string | null;
    logo_url: string | null;
    primary_color: string;
    accent_color: string;
    product_label: string;
    category_label: string;
    hero_title: string;
    hero_subtitle: string | null;
}

const defaults: BrandSettings = {
    brand_name: 'ORVEX',
    brand_suffix: 'B2B',
    tagline: 'Marketplace mayorista multi-tienda',
    description: null,
    logo_path: null,
    logo_url: null,
    primary_color: '#fbbf24',
    accent_color: '#16202E',
    product_label: 'Productos',
    category_label: 'Categorías',
    hero_title: 'Ofertas locas de este mes',
    hero_subtitle: 'Hasta 50% de descuento en referencias seleccionadas para tu tienda.',
};

interface BrandingContextValue {
    settings: BrandSettings;
    loading: boolean;
    refresh: () => Promise<void>;
    logoUrl: string;
}

const BrandingContext = createContext<BrandingContextValue | null>(null);

export function BrandingProvider({ children }: { children: ReactNode }) {
    const [settings, setSettings] = useState<BrandSettings>(defaults);
    const [loading, setLoading] = useState(true);

    const refresh = async () => {
        try {
            const response = await apiFetch('/api/settings', { headers: { Accept: 'application/json' } });
            if (response.ok) {
                const data = await response.json();
                setSettings({ ...defaults, ...data });
            }
        } catch {
            // Se conservan los valores por defecto si la API no responde.
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void refresh();
    }, []);

    useEffect(() => {
        const root = document.documentElement;
        const colores = coloresB2B(settings.primary_color, settings.accent_color, '#d4af37', '#a77c00');
        root.style.setProperty('--brand-primary', colores.primary);
        root.style.setProperty('--brand-accent', colores.accent);
        root.style.setProperty('--orvex-gold-fg', colores.foreground);
        document.title = `${settings.brand_name} ${settings.brand_suffix} | ${settings.tagline || 'Marketplace'}`;

        const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
        if (favicon) {
            favicon.href = settings.logo_url || '/media/imagenes/orvex-logo-mark.svg';
        }
    }, [settings]);

    const value: BrandingContextValue = {
        settings,
        loading,
        refresh,
        logoUrl: settings.logo_url || '/media/imagenes/orvex-logo.svg',
    };

    return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
}

export function useBranding(): BrandingContextValue {
    const context = useContext(BrandingContext);
    if (!context) throw new Error('useBranding debe usarse dentro de BrandingProvider.');
    return context;
}
