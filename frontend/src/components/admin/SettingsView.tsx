import React, { useState } from 'react';
import type { BrandSettings } from '../../store/BrandingContext';

interface SettingsViewProps {
    settings: BrandSettings;
    saving: boolean;
    message: string;
    onSave: (values: BrandSettings) => void;
    onUploadLogo: (file: File) => void;
}

export function SettingsView({ settings, saving, message, onSave, onUploadLogo }: SettingsViewProps) {
    const [draft, setDraft] = useState<BrandSettings>(settings);
    const [logoFile, setLogoFile] = useState<File | null>(null);

    React.useEffect(() => setDraft(settings), [settings]);

    const set = (key: keyof BrandSettings, value: string) => setDraft(current => ({ ...current, [key]: value }));

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        onSave(draft);
    };

    return (
        <section id="admin-section-settings" className="admin-panel-section">
            <div className="admin-section-heading">
                <div>
                    <span className="admin-eyebrow">WHITE-LABEL</span>
                    <h2>Personalización de la plataforma</h2>
                    <p className="admin-section-description">Cambia marca, colores, textos y logo. Ideal para revender la plataforma a otra distribuidora.</p>
                </div>
            </div>

            {message ? <p className="admin-status-message" role="status">{message}</p> : null}

            <div className="settings-layout">
                <form className="settings-form" onSubmit={submit}>
                    <div className="settings-grid">
                        <label>Nombre de la marca<input required maxLength={120} value={draft.brand_name} onChange={e => set('brand_name', e.target.value)} /></label>
                        <label>Sufijo / siglas<input maxLength={60} value={draft.brand_suffix || ''} onChange={e => set('brand_suffix', e.target.value)} /></label>
                        <label>Eslogan<input maxLength={180} value={draft.tagline || ''} onChange={e => set('tagline', e.target.value)} /></label>
                        <label>Etiqueta de productos<input required maxLength={80} value={draft.product_label} onChange={e => set('product_label', e.target.value)} /></label>
                        <label>Etiqueta de categorías<input required maxLength={80} value={draft.category_label} onChange={e => set('category_label', e.target.value)} /></label>
                        <label>Color primario<input type="color" value={draft.primary_color} onChange={e => set('primary_color', e.target.value)} /></label>
                        <label>Color de acento<input type="color" value={draft.accent_color} onChange={e => set('accent_color', e.target.value)} /></label>
                        <label className="settings-wide">Título del hero<input required maxLength={180} value={draft.hero_title} onChange={e => set('hero_title', e.target.value)} /></label>
                        <label className="settings-wide">Subtítulo del hero<textarea rows={2} maxLength={2000} value={draft.hero_subtitle || ''} onChange={e => set('hero_subtitle', e.target.value)} /></label>
                        <label className="settings-wide">Descripción<textarea rows={2} maxLength={4000} value={draft.description || ''} onChange={e => set('description', e.target.value)} /></label>
                    </div>
                    <button className="admin-primary-action" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar personalización'}</button>
                </form>

                <aside className="settings-preview">
                    <h3>Vista previa</h3>
                    <div className="settings-preview-card" style={{ background: draft.primary_color, color: draft.accent_color }}>
                        {draft.logo_url || settings.logo_url ? (
                            <img src={draft.logo_url || settings.logo_url || ''} alt="Logo actual" />
                        ) : (
                            <strong>{draft.brand_name} {draft.brand_suffix}</strong>
                        )}
                        <p>{draft.tagline}</p>
                    </div>
                    <p className="settings-preview-note">Vista previa del encabezado con la marca y colores elegidos.</p>

                    <label className="settings-upload-label">Subir logo (JPG, PNG, WebP o SVG · máx. 5 MB)
                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            onChange={event => {
                                const file = event.target.files?.[0] ?? null;
                                setLogoFile(file);
                                event.target.value = '';
                            }}
                        />
                    </label>
                    {logoFile ? (
                        <button type="button" className="admin-secondary-action" disabled={saving} onClick={() => { onUploadLogo(logoFile); setLogoFile(null); }}>
                            Aplicar logo: {logoFile.name}
                        </button>
                    ) : null}
                </aside>
            </div>
        </section>
    );
}
