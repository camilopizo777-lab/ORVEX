import { motion } from 'motion/react';

interface BrandLogosProps {
    brands: string[];
    activeBrand: string;
    onBrandSelect: (brand: string) => void;
}

export function BrandLogos({ brands, activeBrand, onBrandSelect }: BrandLogosProps) {
    if (brands.length === 0) return null;

    return (
        <section className="w-full px-2 pt-4 sm:px-4 lg:px-6" aria-labelledby="brands-title">
            <p id="brands-title" className="mb-2 text-[10px] font-bold uppercase tracking-[0.25em] text-gray-500 dark:text-gray-400">Marcas aliadas</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {brands.map(brand => (
                    <motion.button
                        type="button"
                        key={brand}
                        whileHover={{ scale: 1.02 }}
                        onClick={() => onBrandSelect(activeBrand === brand ? '' : brand)}
                        aria-pressed={activeBrand === brand}
                        className={`flex h-14 items-center justify-center rounded-lg border bg-white text-center text-xs font-black tracking-tight transition-all dark:bg-gray-800 dark:text-gray-200 ${activeBrand === brand ? 'border-[#D4AF37] text-[#A77C00] shadow-md ring-2 ring-[#D4AF37]/25' : 'border-gray-200 text-gray-700 grayscale hover:grayscale-0 dark:border-gray-700'}`}
                    >
                        {brand}
                    </motion.button>
                ))}
            </div>
        </section>
    );
}
