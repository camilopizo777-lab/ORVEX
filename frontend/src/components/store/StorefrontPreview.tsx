import { useMemo, useState, type CSSProperties } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import type { Campaign } from '../OrvexCampaignCarousel';
import type { StoreBrandSettings } from './StoreBrandingPanel';
import { coloresB2B } from '../../utils/brandColor';
import { getMediaUrl } from '../../config/storage';

type Dispositivo = 'desktop' | 'movil';

interface StorefrontPreviewProps {
    settings: StoreBrandSettings | null;
    campaigns: Campaign[];
}

/** Vista previa en vivo del storefront B2B, sin guardar. CSP-safe: solo CSS custom properties. */
export function StorefrontPreview({ settings, campaigns }: StorefrontPreviewProps) {
    const [dispositivo, setDispositivo] = useState<Dispositivo>('desktop');
    const publicadas = useMemo(
        () => (campaigns ?? []).filter(campaña => campaña.status === 'published'),
        [campaigns]
    );
    const colores = coloresB2B(settings?.primary_color, settings?.accent_color);
    const slide = publicadas[0];
    const estilo = {
        '--preview-primary': colores.primary,
        '--preview-accent': colores.accent,
        '--preview-fg': colores.foreground,
    } as CSSProperties;

    return (
        <section className="store-preview" aria-label="Vista previa de tu tienda">
            <header className="store-preview-head">
                <div>
                    <span className="admin-eyebrow">VISTA PREVIA EN VIVO</span>
                    <h3>Así se ve tu tienda</h3>
                </div>
                <div className="store-preview-toggle" role="group" aria-label="Tamaño de vista previa">
                    <button
                        type="button"
                        className={dispositivo === 'desktop' ? 'activo' : ''}
                        onClick={() => setDispositivo('desktop')}
                        aria-pressed={dispositivo === 'desktop'}
                    >
                        <Monitor size={14} /> Desktop
                    </button>
                    <button
                        type="button"
                        className={dispositivo === 'movil' ? 'activo' : ''}
                        onClick={() => setDispositivo('movil')}
                        aria-pressed={dispositivo === 'movil'}
                    >
                        <Smartphone size={14} /> Móvil
                    </button>
                </div>
            </header>

            <div className={`store-preview-frame ${dispositivo}`} style={estilo}>
                <div className="store-preview-navbar">
                    {settings?.logo_url
                        ? <img src={settings.logo_url} alt="Logo de tu tienda" />
                        : <span className="store-preview-logo-vacio">LOGO</span>}
                    <strong>{settings?.brand_name || 'Mi tienda'} <small>{settings?.brand_suffix || 'Store'}</small></strong>
                </div>
                <div className="store-preview-hero">
                    {slide?.image_url ? (
                        <img className="store-preview-hero-img" src={slide.image_url} alt="" />
                    ) : (
                        <img className="store-preview-hero-img" src={getMediaUrl('imagenes', 'campaigns/oferta-descuento-poster.jpg')} alt="" />
                    )}
                    <div className="store-preview-hero-copy">
                        <span>{settings?.brand_name || 'MI TIENDA'} · {settings?.brand_suffix || 'STORE'}</span>
                        <h4>{slide?.title || settings?.hero_title || 'Tu tienda, tu identidad'}</h4>
                        <p>{slide?.subtitle || settings?.hero_subtitle || 'Aquí aparecerá el texto principal de tu vitrina.'}</p>
                        <button type="button">{slide?.button_text || 'Explorar'}</button>
                    </div>
                </div>
                <div className="store-preview-benefits">
                    <span>01 · Tu catálogo</span><span>02 · Tus precios</span><span>03 · Tus campañas</span>
                </div>
                <div className="store-preview-products">
                    {[0, 1, 2].map(index => <span key={index} />)}
                </div>
            </div>
            <p className="store-preview-note">
                {publicadas.length === 0
                    ? 'Aún no tienes campañas publicadas: el preview usa el texto del hero.'
                    : `${publicadas.length} campaña(s) publicada(s) · Cambia colores o textos y mira el resultado al instante.`}
            </p>
        </section>
    );
}
