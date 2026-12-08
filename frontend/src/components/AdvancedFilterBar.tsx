import { motion } from 'motion/react';
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export type FilterCategory = 'Todas' | 'Clásicas' | 'Trucker' | 'Urbanas' | 'Deportivas' | 'Elegantes' | 'Streetwear';
export type FilterPriceMode = 'todos' | 'detal' | 'lote';
export type FilterSort = 'relevancia' | 'menor-precio' | 'mayor-precio' | 'mas-vendidos';

export interface FilterState {
    search: string;
    category: FilterCategory;
    brand: string;
    color: string;
    priceMode: FilterPriceMode;
    sort: FilterSort;
}

interface AdvancedFilterBarProps {
    value: FilterState;
    resultCount: number;
    onChange: (value: FilterState) => void;
    onClear: () => void;
}

const categoryOptions: { value: FilterCategory; label: string }[] = [
    { value: 'Todas', label: 'Todas las categorías' },
    { value: 'Clásicas', label: 'Clásicas' },
    { value: 'Trucker', label: 'Trucker' },
    { value: 'Urbanas', label: 'Urbanas' },
    { value: 'Deportivas', label: 'Deportivas' },
    { value: 'Elegantes', label: 'Elegantes' },
    { value: 'Streetwear', label: 'Streetwear' },
];
const brandOptions = ['', 'NIKE', 'ADIDAS', 'NEW ERA', 'GOORIN BROS', '47 BRAND', 'FLEXFIT', 'YUPOONG'];
const colorOptions = ['', 'Negra', 'Blanca', 'Azul', 'Roja', 'Beige', 'Verde', 'Gris', 'Café'];

export function AdvancedFilterBar({ value, resultCount, onChange, onClear }: AdvancedFilterBarProps) {
    const [draftSearch, setDraftSearch] = useState(value.search);

    useEffect(() => setDraftSearch(value.search), [value.search]);
    useEffect(() => {
        const timer = window.setTimeout(() => {
            if (draftSearch !== value.search) onChange({ ...value, search: draftSearch });
        }, 300);
        return () => window.clearTimeout(timer);
    }, [draftSearch]);

    const update = <K extends keyof FilterState>(key: K, nextValue: FilterState[K]) => onChange({ ...value, [key]: nextValue });
    const activeCount = [value.search, value.category !== 'Todas' ? value.category : '', value.brand, value.color, value.priceMode !== 'todos' ? value.priceMode : '', value.sort !== 'relevancia' ? value.sort : ''].filter(Boolean).length;

    return (
        <motion.section initial={{ opacity: 0, y: -12, height: 0 }} animate={{ opacity: 1, y: 0, height: 'auto' }} transition={{ duration: 0.3 }} className="w-full px-2 pt-4 sm:px-4 lg:px-6" aria-labelledby="advanced-filters-title">
            <div className="rounded-2xl border border-gray-200 bg-white/95 p-3 text-gray-900 shadow-xl backdrop-blur-md dark:border-gray-700 dark:bg-gray-800/95 dark:text-white sm:p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2"><SlidersHorizontal size={16} className="text-[#D4AF37]" /><h2 id="advanced-filters-title" className="text-xs font-black uppercase tracking-[0.2em] text-gray-900 dark:text-white">Filtrar catálogo</h2>{activeCount > 0 ? <span className="rounded-full bg-[#D4AF37] px-2 py-0.5 text-[10px] font-black text-gray-950">{activeCount} {activeCount === 1 ? 'activo' : 'activos'}</span> : null}</div>
                    <span className="text-[11px] text-gray-500 dark:text-gray-400">{resultCount} {resultCount === 1 ? 'resultado' : 'resultados'}</span>
                </div>
                <div className="grid gap-2 md:grid-cols-[minmax(220px,1.8fr)_repeat(5,minmax(130px,1fr))_auto]">
                    <label className="relative block"><span className="sr-only">Buscar en catálogo</span><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={draftSearch} onChange={event => setDraftSearch(event.target.value)} placeholder="Buscar referencia, modelo o marca..." className="h-10 w-full rounded-lg border border-gray-200 bg-gray-50 pl-9 pr-8 text-xs text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#D4AF37] dark:border-gray-600 dark:bg-gray-700 dark:text-white" />{draftSearch ? <button type="button" onClick={() => setDraftSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700" aria-label="Limpiar búsqueda"><X size={14} /></button> : null}</label>
                    <select value={value.category} onChange={event => update('category', event.target.value as FilterCategory)} className="h-10 rounded-lg border border-gray-200 bg-gray-50 px-3 text-xs text-gray-900 outline-none focus:border-[#D4AF37] dark:border-gray-600 dark:bg-gray-700 dark:text-white" aria-label="Categoría">{categoryOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                    <select value={value.brand} onChange={event => update('brand', event.target.value)} className="h-10 rounded-lg border border-gray-200 bg-gray-50 px-3 text-xs text-gray-900 outline-none focus:border-[#D4AF37] dark:border-gray-600 dark:bg-gray-700 dark:text-white" aria-label="Marca"><option value="">Todas las marcas</option>{brandOptions.slice(1).map(brand => <option key={brand} value={brand}>{brand}</option>)}</select>
                    <select value={value.color} onChange={event => update('color', event.target.value)} className="h-10 rounded-lg border border-gray-200 bg-gray-50 px-3 text-xs text-gray-900 outline-none focus:border-[#D4AF37] dark:border-gray-600 dark:bg-gray-700 dark:text-white" aria-label="Color"><option value="">Todos los colores</option>{colorOptions.slice(1).map(color => <option key={color} value={color}>{color}</option>)}</select>
                    <select value={value.priceMode} onChange={event => update('priceMode', event.target.value as FilterPriceMode)} className="h-10 rounded-lg border border-gray-200 bg-gray-50 px-3 text-xs text-gray-900 outline-none focus:border-[#D4AF37] dark:border-gray-600 dark:bg-gray-700 dark:text-white" aria-label="Modalidad de precio"><option value="todos">Detal y mayorista</option><option value="detal">Precio detal</option><option value="lote">Lote mayorista</option></select>
                    <select value={value.sort} onChange={event => update('sort', event.target.value as FilterSort)} className="h-10 rounded-lg border border-gray-200 bg-gray-50 px-3 text-xs text-gray-900 outline-none focus:border-[#D4AF37] dark:border-gray-600 dark:bg-gray-700 dark:text-white" aria-label="Ordenar catálogo"><option value="relevancia">Relevancia</option><option value="menor-precio">Menor precio</option><option value="mayor-precio">Mayor precio</option><option value="mas-vendidos">Más vendidos</option></select>
                    <button type="button" onClick={onClear} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#D4AF37] px-3 text-xs font-black text-[#A77C00] transition hover:bg-[#D4AF37] hover:text-gray-950 dark:text-yellow-300"><RotateCcw size={14} />Limpiar</button>
                </div>
            </div>
        </motion.section>
    );
}
