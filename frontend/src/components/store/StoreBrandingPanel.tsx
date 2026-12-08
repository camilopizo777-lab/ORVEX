import { useEffect, useState, type FormEvent } from 'react';
import { ImagePlus, Palette, Plus, Sparkles, Trash2, Upload } from 'lucide-react';
import type { Campaign } from '../OrvexCampaignCarousel';
import { StorefrontPreview } from './StorefrontPreview';
import { StoreCategoriesPanel } from './StoreCategoriesPanel';

export interface StoreBrandSettings {
    id?: number;
    store_id?: number;
    brand_name: string | null;
    brand_suffix: string | null;
    tagline: string | null;
    logo_path: string | null;
    logo_url: string | null;
    primary_color: string;
    accent_color: string;
    hero_title: string | null;
    hero_subtitle: string | null;
    latitude?: number | null;
    longitude?: number | null;
    coverage_radius_km?: number;
}

interface StoreBrandingPanelProps {
    settings: StoreBrandSettings | null;
    campaigns: Campaign[];
    draft: Partial<Campaign>;
    message: string;
    onDraftChange: (draft: Partial<Campaign>) => void;
    onSaveSettings: (values: StoreBrandSettings) => void;
    onUploadLogo: (file: File) => void;
    onSaveCampaign: (event: FormEvent<HTMLFormElement>) => void;
    onDeleteCampaign: (campaign: Campaign) => void;
    onImageChange: (file: File | null) => void;
}

const BASE_SETTINGS: StoreBrandSettings = {
    brand_name: '', brand_suffix: '', tagline: '', logo_path: null, logo_url: null,
    primary_color: '#D4AF37', accent_color: '#16202E', hero_title: '', hero_subtitle: '',
    latitude: null, longitude: null, coverage_radius_km: 25,
};

export function StoreBrandingPanel({
    settings,
    campaigns,
    draft,
    message,
    onDraftChange,
    onSaveSettings,
    onUploadLogo,
    onSaveCampaign,
    onDeleteCampaign,
    onImageChange,
}: StoreBrandingPanelProps) {
    const [identidad, setIdentidad] = useState<StoreBrandSettings>(BASE_SETTINGS);
    const [archivoLogo, setArchivoLogo] = useState<File | null>(null);
    const [mensajeCategorias, setMensajeCategorias] = useState('');

    useEffect(() => {
        if (settings) setIdentidad({ ...BASE_SETTINGS, ...settings });
    }, [settings]);

    const campo = (clave: keyof StoreBrandSettings, valor: string | number) => {
        setIdentidad(actual => ({ ...actual, [clave]: valor }));
    };

    const set = (clave: keyof Campaign, valor: string | number | null) => {
        onDraftChange({ ...draft, [clave]: valor });
    };

    return (
        <section className="store-branding-panel" aria-label="Personalización de mi tienda">
            <header className="store-branding-head">
                <span className="admin-eyebrow">MI IDENTIDAD Y MI CARRUSEL</span>
                <h2>Haz tuya tu tienda</h2>
                <p>Logo, colores y carrusel propios. Estos cambios solo afectan a tu tienda, no a ORVEX.</p>
            </header>

            {message ? <p className="admin-status-message" role="status">{message}</p> : null}

            <StorefrontPreview settings={identidad} campaigns={campaigns} />

            <div className="store-branding-grid">
                <article className="store-branding-card">
                    <h3><Palette size={16} /> Identidad visual</h3>
                    <div className="store-branding-logo">
                        {identidad.logo_url ? (
                            <img src={identidad.logo_url} alt="Logo actual de tu tienda" />
                        ) : (
                            <span className="store-branding-logo-empty"><ImagePlus size={22} /></span>
                        )}
                        <div>
                            <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                onChange={evento => {
                                    setArchivoLogo(evento.target.files?.[0] ?? null);
                                    evento.target.value = '';
                                }}
                                aria-label="Subir logo de mi tienda"
                            />
                            <button
                                type="button"
                                className="admin-secondary-action"
                                disabled={!archivoLogo}
                                onClick={() => { if (archivoLogo) { onUploadLogo(archivoLogo); setArchivoLogo(null); } }}
                            >
                                <Upload size={14} /> Aplicar logo
                            </button>
                        </div>
                    </div>

                    <div className="store-branding-fields">
                        <label>Nombre de marca
                            <input value={identidad.brand_name ?? ''} onChange={e => campo('brand_name', e.target.value)} maxLength={120} />
                        </label>
                        <label>Sufijo
                            <input value={identidad.brand_suffix ?? ''} onChange={e => campo('brand_suffix', e.target.value)} maxLength={60} />
                        </label>
                        <label className="store-branding-wide">Eslogan
                            <input value={identidad.tagline ?? ''} onChange={e => campo('tagline', e.target.value)} maxLength={180} />
                        </label>
                        <label>Color principal
                            <span className="store-branding-color">
                                <input type="color" value={identidad.primary_color} onChange={e => campo('primary_color', e.target.value)} />
                                <input value={identidad.primary_color} onChange={e => campo('primary_color', e.target.value)} maxLength={7} />
                            </span>
                        </label>
                        <label>Color de acento
                            <span className="store-branding-color">
                                <input type="color" value={identidad.accent_color} onChange={e => campo('accent_color', e.target.value)} />
                                <input value={identidad.accent_color} onChange={e => campo('accent_color', e.target.value)} maxLength={7} />
                            </span>
                        </label>
                        <label className="store-branding-wide">Título principal del carrusel
                            <input value={identidad.hero_title ?? ''} onChange={e => campo('hero_title', e.target.value)} maxLength={180} />
                        </label>
                        <label className="store-branding-wide">Subtítulo
                            <textarea value={identidad.hero_subtitle ?? ''} onChange={e => campo('hero_subtitle', e.target.value)} maxLength={2000} rows={2} />
                        </label>
                        <label className="store-branding-wide">Ubicación de tu tienda (mapa de envíos)
                            <span className="store-geo-fields">
                                <input
                                    type="number" step="0.0000001" min={-90} max={90}
                                    placeholder="Latitud"
                                    value={identidad.latitude ?? ''}
                                    onChange={e => campo('latitude', e.target.value === '' ? '' : Number(e.target.value))}
                                />
                                <input
                                    type="number" step="0.0000001" min={-180} max={180}
                                    placeholder="Longitud"
                                    value={identidad.longitude ?? ''}
                                    onChange={e => campo('longitude', e.target.value === '' ? '' : Number(e.target.value))}
                                />
                                <input
                                    type="number" min={1} max={1000}
                                    placeholder="Radio km"
                                    value={identidad.coverage_radius_km ?? 25}
                                    onChange={e => campo('coverage_radius_km', Number(e.target.value))}
                                />
                            </span>
                        </label>
                    </div>
                    <button type="button" className="admin-primary-action" onClick={() => onSaveSettings(identidad)}>
                        Guardar identidad
                    </button>
                </article>

                <article className="store-branding-card">
                    <h3><Sparkles size={16} /> Mi carrusel ({campaigns.length})</h3>
                    <form className="store-campaign-form" onSubmit={onSaveCampaign}>
                        <label>Nombre interno
                            <input value={draft.internal_name ?? ''} onChange={e => set('internal_name', e.target.value)} required maxLength={120} />
                        </label>
                        <label>Título
                            <input value={draft.title ?? ''} onChange={e => set('title', e.target.value)} required maxLength={120} />
                        </label>
                        <label>Subtítulo
                            <input value={draft.subtitle ?? ''} onChange={e => set('subtitle', e.target.value)} maxLength={180} />
                        </label>
                        <label>Imagen (16:9, mín. 800×450)
                            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => onImageChange(e.target.files?.[0] ?? null)} />
                        </label>
                        <label>Texto del botón
                            <input value={draft.button_text ?? ''} onChange={e => set('button_text', e.target.value)} maxLength={60} />
                        </label>
                        <label>Posición
                            <input type="number" min={0} max={999} value={draft.position ?? 0} onChange={e => set('position', Number(e.target.value))} />
                        </label>
                        <label>Estado
                            <select value={draft.status ?? 'draft'} onChange={e => set('status', e.target.value)}>
                                <option value="draft">Borrador</option>
                                <option value="published">Publicada</option>
                                <option value="paused">Pausada</option>
                            </select>
                        </label>
                        <label>Destino
                            <select value={draft.destination_type ?? 'category'} onChange={e => set('destination_type', e.target.value)}>
                                <option value="category">Categoría</option>
                                <option value="url">URL externa</option>
                            </select>
                        </label>
                        {draft.destination_type === 'category' ? (
                            <label>ID de categoría
                                <input type="number" min={1} value={draft.product_category_id ?? ''} onChange={e => set('product_category_id', e.target.value ? Number(e.target.value) : null)} required />
                            </label>
                        ) : (
                            <label>URL
                                <input type="url" value={draft.destination_url ?? ''} onChange={e => set('destination_url', e.target.value)} required />
                            </label>
                        )}
                        <button type="submit" className="admin-primary-action">
                            {draft.id ? <><Sparkles size={14} /> Actualizar campaña</> : <><Plus size={14} /> Agregar campaña</>}
                        </button>
                        {draft.id ? (
                            <button type="button" className="admin-secondary-action" onClick={() => onDraftChange({})}>Cancelar edición</button>
                        ) : null}
                    </form>

                    <ul className="store-campaign-list">
                        {campaigns.length === 0 ? <li className="store-campaign-empty">Todavía no agregaste slides a tu carrusel.</li> : null}
                        {campaigns.map(campaña => (
                            <li key={campaña.id}>
                                {campaña.image_url ? (
                                    <img
                                        src={campaña.image_url}
                                        alt=""
                                        onError={evento => {
                                            evento.currentTarget.style.display = 'none';
                                            evento.currentTarget.parentElement?.classList.add('campana-img-error');
                                        }}
                                    />
                                ) : <span className="store-campaign-empty-img">Sin imagen</span>}
                                <div>
                                    <strong>{campaña.title}</strong>
                                    <small>{campaña.status} · pos. {campaña.position}</small>
                                </div>
                                <button type="button" onClick={() => onDraftChange(campaña)} aria-label={`Editar ${campaña.title}`}>Editar</button>
                                <button type="button" onClick={() => onDeleteCampaign(campaña)} aria-label={`Eliminar ${campaña.title}`}><Trash2 size={14} /></button>
                            </li>
                        ))}
                    </ul>
                </article>
            </div>

            {mensajeCategorias ? <p className="admin-status-message" role="status">{mensajeCategorias}</p> : null}
            <StoreCategoriesPanel mensaje={setMensajeCategorias} />
        </section>
    );
}
