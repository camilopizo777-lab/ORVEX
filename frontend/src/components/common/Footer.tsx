import type { CategoriaProducto, CountryCode } from '../../types';
import { useBranding } from '../../store/BrandingContext';
import { PaymentMethodLogos } from '../PaymentMethodLogos';
import { LEGAL_SECTIONS, type LegalSlug } from '../legal/LegalCenterView';
import { SocialLinks } from './SocialLinks';

interface FooterProps {
    paisSeleccionado: CountryCode;
    onPaisChange: (pais: CountryCode) => void;
    categorias: CategoriaProducto[];
    onSelectCategory: (name: string) => void;
    onViewAll: () => void;
    onOpenLegal: (slug: LegalSlug) => void;
}

const footerCategories = [
    { label: 'Gorras Clásicas', category: 'Gorras Clásicas' },
    { label: 'Gorras Urbanas', category: 'Gorras Urbanas / Flat Caps' },
    { label: 'Gorras Beisboleras / Flat Caps', category: 'Gorras Urbanas / Flat Caps' },
    { label: 'Gorras de Malla (Trucker)', category: 'Gorras de Malla (Trucker)' },
    { label: 'Gorras Elegantes', category: 'Gorras Elegantes' },
    { label: 'Gorras Deportivas', category: 'Gorras Deportivas' },
];

export function Footer({ paisSeleccionado, onPaisChange, categorias, onSelectCategory, onViewAll, onOpenLegal }: FooterProps) {
    const { settings, logoUrl } = useBranding();
    const categoryName = (name: string) => categorias.find(category => category.name === name)?.name ?? name;

    return (
        <footer className="marketplace-footer">
            <div className="marketplace-footer-main">
                <div className="marketplace-footer-brand">
                    <img src={logoUrl} alt={`${settings.brand_name} ${settings.brand_suffix}`} className="auth-mark-img" style={{ height: 38, width: 'auto' }} />
                    <p>Marketplace mayorista y tiendas independientes para negocios que quieren crecer.</p>
                    <SocialLinks />
                </div>
                <nav className="marketplace-footer-categories" aria-label="Explorar catálogo">
                    <strong>Explorar catálogo</strong>
                    <button type="button" onClick={onViewAll}>Ver todo el catálogo</button>
                    {footerCategories.map(category => <button type="button" key={category.label} onClick={() => onSelectCategory(categoryName(category.category))}>{category.label}</button>)}
                </nav>
                <nav className="marketplace-footer-legal" aria-label="Legal y protección al consumidor">
                    <strong>Legal y protección al consumidor</strong>
                    {LEGAL_SECTIONS.map(section => <button type="button" key={section.slug} onClick={() => onOpenLegal(section.slug)}>{section.title}</button>)}
                </nav>
                <div className="marketplace-footer-commercial">
                    <div className="marketplace-footer-operations">
                        <strong>Información comercial</strong>
                        <p>Mercados disponibles: Colombia, Venezuela, Ecuador y Panamá.</p>
                        <p>Los métodos de pago se configuran por comercio y se verifican manualmente.</p>
                    </div>
                    <div className="marketplace-footer-visit">
                        <strong>Visítanos</strong>
                        <p>SENA Centro de Industria y Construcción, Ibagué.</p>
                        <iframe title="Mapa del SENA Centro de Industria y Construcción" src="https://www.google.com/maps?q=SENA%20Centro%20de%20Industria%20y%20Construcci%C3%B3n%20Ibagu%C3%A9%20Tolima&output=embed" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
                    </div>
                </div>
            </div>
            <div className="marketplace-footer-payments">
                <span>Medios de pago aceptados</span>
                <PaymentMethodLogos size="md" showWompi />
            </div>
            <div className="marketplace-footer-bottom">
                <span>© {new Date().getFullYear()} {settings.brand_name} · {settings.tagline || 'Plataforma comercial B2B'}</span>
                <label className="footer-currency">
                    Moneda
                    <select value={paisSeleccionado} onChange={event => onPaisChange(event.target.value as CountryCode)} aria-label="País y moneda">
                        <option value="Colombia">Colombia (COP)</option>
                        <option value="Venezuela">Venezuela (VES)</option>
                        <option value="Ecuador">Ecuador (USD)</option>
                        <option value="Panamá">Panamá (USD)</option>
                    </select>
                </label>
                <span>Las tiendas B2B son independientes y administradas por sus propietarios.</span>
            </div>
        </footer>
    );
}
