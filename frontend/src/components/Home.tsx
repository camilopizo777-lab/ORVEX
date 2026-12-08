import type { Campaign } from './OrvexCampaignCarousel';
import { AdvancedFilterBar, type FilterState } from './AdvancedFilterBar';
import { BrandLogos } from './BrandLogos';
import { CategoryGrid, type CategoryGridItem } from './CategoryGrid';
import { HeroCarousel, type BannerSlide } from './HeroCarousel';
import { EmptyStoreHero } from './EmptyStoreHero';
import { ProductGrid, type WholesaleProduct } from './ProductGrid';
import { VolumeDiscount } from './VolumeDiscount';
import { useState } from 'react';
import { getMediaUrl } from '../config/storage';
import { useBranding } from '../store/BrandingContext';
import { OfficialStoresStrip } from './store/OfficialStoresStrip';
import { useOfficialStores } from '../hooks/useOfficialStores';

interface HomeProps {
    campaigns: Campaign[];
    /** Storefront B2B: arranca vacío y usa la identidad de la tienda, no la de ORVEX. */
    esTiendaB2B?: boolean;
    hero?: { brandName: string; brandSuffix: string | null; title: string | null; subtitle: string | null } | null;
    categories: CategoryGridItem[];
    products: WholesaleProduct[];
    activeCategory: string;
    currency: string;
    onCategory: (category: string) => void;
    onAdd: (product: WholesaleProduct) => void;
    onOpenProduct?: (product: WholesaleProduct) => void;
    filterState: FilterState;
    resultCount: number;
    onFilterChange: (value: FilterState) => void;
    onClearFilters: () => void;
    activeBrand: string;
    onBrandSelect: (brand: string) => void;
    favorites: number[];
    onToggleFavorite: (productId: number) => void;
    onOpenCustomizer: () => void;
    loading?: boolean;
    modoDetalle?: boolean;
    soloConsulta?: boolean;
    onOpenStore?: (slug: string) => void;
}

const capCampaigns: BannerSlide[] = [
    { id: 'offers', title: 'Ofertas locas de este mes', subtitle: 'Hasta 50% de descuento en referencias seleccionadas para tu tienda.', image: getMediaUrl('imagenes', 'campaigns/oferta-descuento-poster.jpg'), imageAlt: 'Ofertas ORVEX de gorras', actionLabel: 'Ver ofertas', category: 'Gorras Clásicas', video: getMediaUrl('videos', 'oferta-descuento.mp4') },
    { id: 'combos', title: 'Combos perfectos: arma tu set', subtitle: 'Combina colores y estilos para aumentar tu rotación B2B.', image: getMediaUrl('imagenes', 'campaigns/combo-poster.jpg'), imageAlt: 'Combos ORVEX de gorras', actionLabel: 'Armar combo', category: 'Gorras Urbanas / Flat Caps', video: getMediaUrl('videos', 'coleccion-combos.mp4') },
    { id: 'trucker', title: 'Colección Trucker', subtitle: 'Ventilación, color y referencias comerciales para tu negocio.', image: getMediaUrl('imagenes', 'campaigns/gorras-trucker-poster.jpg'), imageAlt: 'Colección ORVEX de gorras trucker', actionLabel: 'Ver Trucker', category: 'Gorras de Malla (Trucker)', video: getMediaUrl('videos', 'gorras-trucker.mp4') },
    { id: 'urban', title: 'Colección Urbana', subtitle: 'Diseños sofisticados y modernos para una vitrina con identidad.', image: getMediaUrl('imagenes', 'campaigns/urbana-poster.jpg'), imageAlt: 'Colección urbana ORVEX', actionLabel: 'Descubrir urbana', category: 'Gorras Elegantes', video: getMediaUrl('videos', 'gorras-urbanas.mp4') },
    { id: 'streetwear', title: 'Streetwear y Hiphop', subtitle: 'Gorras con actitud para clientes que buscan destacar.', image: getMediaUrl('imagenes', 'campaigns/gorras-hiphoop-poster.jpg'), imageAlt: 'Colección streetwear ORVEX', actionLabel: 'Explorar streetwear', category: 'Gorras Deportivas', video: getMediaUrl('videos', 'gorras-hiphoop.mp4') },
    { id: 'custom', title: 'Crea tu gorra', subtitle: 'Elige modelo y colores. Vuela tu imaginación y diseña tu propia gorra ORVEX.', image: getMediaUrl('imagenes', 'campaigns/gorras-hiphoop-poster.jpg'), imageAlt: 'Diseña tu propia gorra ORVEX', actionLabel: 'Crea tu gorra', video: getMediaUrl('videos', 'gorras-hiphoop.mp4'), custom: true },
];

export function Home({ campaigns, esTiendaB2B = false, hero = null, categories, products, activeCategory, currency, onCategory, onAdd, onOpenProduct, filterState, resultCount, onFilterChange, onClearFilters, activeBrand, onBrandSelect, favorites, onToggleFavorite, onOpenCustomizer, loading = false, modoDetalle = false, soloConsulta = false, onOpenStore }: HomeProps) {
    const { settings } = useBranding();
    const { stores: officialStores } = useOfficialStores();
    const abrirTienda = (slug: string) => {
        if (onOpenStore) { onOpenStore(slug); return; }
        window.history.pushState({ orvexView: 'tienda' }, '', `/tienda/${encodeURIComponent(slug)}`);
        window.location.reload();
    };
    const slides: BannerSlide[] = campaigns.length > 0
        ? campaigns.map((campaña, index) => ({
            id: `tienda-${campaña.id}`,
            title: campaña.title,
            subtitle: campaña.subtitle ?? campaña.description ?? '',
            image: campaña.image_url ?? capCampaigns[index % capCampaigns.length].image,
            imageAlt: campaña.image_alt ?? campaña.title,
            actionLabel: campaña.button_text || 'Explorar',
            category: campaña.category?.name ?? undefined,
        }))
        : esTiendaB2B
            ? []
            : capCampaigns.map((slide, index) => index === 0
                ? { ...slide, title: settings.hero_title, subtitle: settings.hero_subtitle || slide.subtitle }
                : slide);
    const visiblesSlides = soloConsulta ? slides.filter(slide => !slide.custom) : slides;
    const availableBrands = Array.from(new Set(products.map(product => product.brand).filter((brand): brand is string => Boolean(brand)))).sort();
    const [activeBenefit, setActiveBenefit] = useState<string | null>(null);
    // En la storefront B2B se usan las categorías propias del inventario asignado;
    // solo el catálogo central ORVEX aplica el filtro curado.
    const uniqueCategories = categories.filter((category, index, list) => {
        if (category.name === 'Gorras Urbanas' && list.some(item => item.name === 'Gorras Urbanas / Flat Caps')) return false;
        return list.findIndex(item => item.name === category.name) === index;
    }).filter(category => esTiendaB2B || ['Gorras Clásicas', 'Gorras Urbanas / Flat Caps', 'Gorras de Malla (Trucker)', 'Gorras Elegantes', 'Gorras Deportivas'].includes(category.name));

    return <main className="w-full bg-[#F8F9FA] text-gray-900 dark:bg-[#111827] dark:text-white">
        {esTiendaB2B && visiblesSlides.length === 0 ? (
            <EmptyStoreHero
                brandName={hero?.brandName ?? 'Mi tienda'}
                brandSuffix={hero?.brandSuffix ?? null}
                title={hero?.title ?? null}
                subtitle={hero?.subtitle ?? null}
            />
        ) : (
            <HeroCarousel slides={visiblesSlides} onCategory={onCategory} onCustomize={onOpenCustomizer} />
        )}
        {!soloConsulta && <div className="grid w-full grid-cols-1 gap-3 px-3 pt-5 sm:grid-cols-3 sm:px-5 lg:px-8">
            {['Envío nacional garantizado', 'Compra B2B segura', 'Descuentos por volumen'].map((benefit, index) => (
                <button
                    type="button"
                    key={benefit}
                    onClick={() => setActiveBenefit(benefit)}
                    className="group relative flex min-h-[72px] items-center justify-center gap-3 overflow-hidden rounded-2xl border border-gray-200 bg-white px-5 py-4 text-sm font-bold text-gray-600 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#D4AF37]/50 hover:shadow-[0_18px_40px_-22px_rgba(212,175,55,0.65)] dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
                >
                    <span className="absolute inset-x-0 -bottom-16 h-24 bg-gradient-to-t from-[#D4AF37]/10 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" aria-hidden="true" />
                    <span className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#D4AF37] to-[#A77C00] text-xs font-black text-zinc-950 shadow-md">{String(index + 1).padStart(2, '0')}</span>
                    <span className="relative">{benefit}</span>
                </button>
            ))}
        </div>}
        {!soloConsulta && !esTiendaB2B && (
            <OfficialStoresStrip
                stores={officialStores}
                onSelectStore={abrirTienda}
                onExploreAll={() => document.getElementById('tiendas-oficiales')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            />
        )}
{activeBenefit ? <div className="mx-3 mt-3 flex items-center justify-between gap-4 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-3 text-xs text-gray-700 dark:text-gray-200" role="status"><span><strong>{activeBenefit}:</strong> {activeBenefit === 'Descuentos por volumen' ? '10% desde 10 unidades y 15% desde 25 unidades.' : activeBenefit === 'Compra B2B segura' ? 'Precios mayoristas, inventario visible y confirmación de pedido.' : 'Despachos nacionales coordinados con cada tienda.'}</span><button type="button" onClick={() => setActiveBenefit(null)} className="font-black text-[#A77C00]" aria-label="Cerrar información">Cerrar</button></div> : null}
        <CategoryGrid categories={uniqueCategories} active={activeCategory} onSelect={onCategory} />
        <BrandLogos brands={availableBrands} activeBrand={activeBrand} onBrandSelect={onBrandSelect} />
        <AdvancedFilterBar value={filterState} resultCount={resultCount} onChange={onFilterChange} onClear={onClearFilters} />
        {loading ? (
            <section className="w-full px-2 pt-5 sm:px-4 lg:px-6" aria-label="Cargando catálogo">
                <div className="mb-2 h-7 w-64 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
                <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-2 sm:grid-cols-[repeat(auto-fit,minmax(210px,1fr))] xl:grid-cols-[repeat(auto-fit,minmax(235px,1fr))]">
                    {Array.from({ length: 8 }, (_, i) => (
                        <div key={i} className="min-h-[390px] animate-pulse rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
                            <div className="h-48 rounded-lg bg-gray-200 dark:bg-gray-700" />
                            <div className="mt-3 h-4 w-3/4 rounded bg-gray-200 dark:bg-gray-700" />
                            <div className="mt-2 h-3 w-1/2 rounded bg-gray-200 dark:bg-gray-700" />
                        </div>
                    ))}
                </div>
            </section>
        ) : products.length === 0 ? (
            <section className="mx-3 mt-4 rounded-xl border border-dashed border-[#D4AF37]/50 bg-white px-6 py-10 text-center dark:bg-gray-800" role="status">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#D4AF37]/15 text-2xl">🧢</div>
                <h2 className="text-lg font-black">No encontramos productos con esos filtros</h2>
                <p className="mx-auto mt-1 max-w-md text-sm text-gray-500 dark:text-gray-400">Prueba quitando alguna marca, categoría o color para volver a ver el catálogo completo de gorras.</p>
                <button type="button" onClick={onClearFilters} className="mt-4 rounded-lg bg-[#D4AF37] px-5 py-2 text-sm font-black text-zinc-950 transition hover:bg-yellow-300">Limpiar filtros</button>
            </section>
        ) : (
            <ProductGrid products={products} currency={currency} onAdd={onAdd} onOpen={onOpenProduct} favorites={favorites} onToggleFavorite={onToggleFavorite} modoDetalle={modoDetalle} soloConsulta={soloConsulta} />
        )}
        {!soloConsulta && <VolumeDiscount />}
    </main>;
}
