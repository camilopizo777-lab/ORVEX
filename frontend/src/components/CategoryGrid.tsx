import { motion } from 'motion/react';
import { getMediaUrl } from '../config/storage';

export interface CategoryGridItem {
    id: number;
    name: string;
    slug: string;
    icon?: string;
}

interface CategoryGridProps {
    categories: CategoryGridItem[];
    active: string;
    onSelect: (category: string) => void;
}

const pastelSurfaces = ['bg-sky-50', 'bg-emerald-50', 'bg-violet-50', 'bg-amber-50'];
const categoryImages = [
    getMediaUrl('imagenes', 'catalog/cap-classic.webp'),
    getMediaUrl('imagenes', 'catalog/cap-urban.webp'),
    getMediaUrl('imagenes', 'catalog/cap-trucker.webp'),
    getMediaUrl('imagenes', 'catalog/cap-elegant.avif'),
    getMediaUrl('imagenes', 'catalog/cap-sport.avif'),
];

export function CategoryGrid({ categories, active, onSelect }: CategoryGridProps) {
    const visibleCategories = categories.slice(0, 5);
    return (
        <section className="w-full px-2 pt-5 sm:px-4 lg:px-6" aria-labelledby="category-grid-title">
            <div className="mb-2 flex items-end justify-between gap-2">
                <div><p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#D4AF37]">Catálogo especializado</p><h2 id="category-grid-title" className="text-xl font-black text-gray-900 dark:text-white sm:text-2xl">Encuentra el estilo que tu tienda necesita.</h2></div>
                <span className="hidden text-xs text-gray-500 sm:block">75 referencias B2B</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                <CategoryTile active={active === 'Todas'} title="Ver todas" count="75 referencias" imageOffset={0} onClick={() => onSelect('Todas')} />
                {visibleCategories.map((category, index) => <CategoryTile key={category.id} active={active === category.name} title={`${category.name} >`} count="15 referencias" imageOffset={index + 1} onClick={() => onSelect(category.name)} />)}
            </div>
        </section>
    );
}

function CategoryTile({ active, title, count, imageOffset = 0, onClick }: { active: boolean; title: string; count: string; imageOffset?: number; onClick: () => void }) {
    return (
        <motion.button type="button" whileHover={{ y: -4 }} transition={{ duration: 0.2 }} onClick={onClick} className={`flex min-h-[270px] h-full flex-col justify-between rounded-xl border p-3 text-left shadow-sm transition-colors ${active ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/30' : 'border-gray-200 dark:border-gray-700'} bg-white dark:bg-gray-800`}>
            <strong className="mb-3 min-h-8 text-sm font-extrabold text-gray-900 dark:text-white">{title}</strong>
            <div className="grid grid-cols-2 gap-2">
                {pastelSurfaces.map((surface, index) => <span key={surface} className={`relative flex aspect-square items-center justify-center overflow-hidden rounded-md ${surface}`} aria-label={`${title}, miniatura ${index + 1}`}>
                    <img className="h-full w-full object-contain mix-blend-multiply" src={categoryImages[(imageOffset + index) % categoryImages.length]} alt="" aria-hidden="true" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = getMediaUrl('imagenes', 'catalog/cap-fallback.png'); }} />{index === 1 ? <b className="absolute right-0.5 top-0.5 rounded bg-red-600 px-1 text-[8px] leading-4 text-white">-30%</b> : null}
                </span>)}
            </div>
            <small className="mt-3 text-xs text-gray-500 dark:text-gray-400">{count}</small>
        </motion.button>
    );
}
