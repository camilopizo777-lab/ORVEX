import { motion, useReducedMotion } from 'motion/react';
import { Heart, ShoppingCart } from 'lucide-react';
import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { getMediaUrl } from '../config/storage';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export interface WholesaleProduct {
    id: number;
    name: string;
    reference: string;
    category: string;
    price: number | null;
    stock: number;
    image: string;
    brand?: string;
    lotSize?: number | null;
    discount?: number;
}

interface ProductGridProps {
    products: WholesaleProduct[];
    currency: string;
    onAdd: (product: WholesaleProduct) => void;
    onOpen?: (product: WholesaleProduct) => void;
    favorites: number[];
    onToggleFavorite: (productId: number) => void;
    modoDetalle?: boolean;
    soloConsulta?: boolean;
}

export function ProductGrid({ products, currency, onAdd, onOpen, favorites, onToggleFavorite, modoDetalle = false, soloConsulta = false }: ProductGridProps) {
    const sectionRef = useRef<HTMLElement>(null);
    const reduceMotion = useReducedMotion() ?? false;

    // Reveal escalonado al entrar en viewport; useGSAP revierte todo al desmontar.
    useGSAP(() => {
        if (reduceMotion || !sectionRef.current) return;
        const tarjetas = gsap.utils.toArray<HTMLElement>('#catalog-results article');
        if (!tarjetas.length) return;
        gsap.fromTo(tarjetas,
            { opacity: 0, y: 26 },
            {
                opacity: 1,
                y: 0,
                duration: 0.55,
                ease: 'power2.out',
                stagger: 0.045,
                scrollTrigger: {
                    trigger: sectionRef.current,
                    start: 'top 88%',
                    once: true,
                },
            },
        );
        ScrollTrigger.refresh();
    }, { scope: sectionRef, dependencies: [reduceMotion, products.length] });

    return (
        <section ref={sectionRef} id="catalog-results" className="w-full px-2 pt-5 sm:px-4 lg:px-6" aria-labelledby="products-title">
            <div className="mb-2 flex items-end justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#D4AF37]">Catálogo mayorista</p><h2 id="products-title" className="text-xl font-black text-gray-900 dark:text-white sm:text-2xl">Lotes destacados de la semana</h2></div><span className="text-xs text-gray-500">{products.length} productos</span></div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-2 sm:grid-cols-[repeat(auto-fit,minmax(210px,1fr))] xl:grid-cols-[repeat(auto-fit,minmax(235px,1fr))]">
                {products.map((product, indice) => <ProductTile key={product.id} product={product} currency={currency} onAdd={onAdd} onOpen={onOpen} isFavorite={favorites.includes(product.id)} onToggleFavorite={onToggleFavorite} modoDetalle={modoDetalle} soloConsulta={soloConsulta} prioritaria={indice < 4} />)}
            </div>
        </section>
    );
}

function ProductTile({ product, currency, onAdd, onOpen, isFavorite, onToggleFavorite, modoDetalle = false, soloConsulta = false, prioritaria = false }: { product: WholesaleProduct; currency: string; onAdd: (product: WholesaleProduct) => void; onOpen?: (product: WholesaleProduct) => void; isFavorite: boolean; onToggleFavorite: (productId: number) => void; modoDetalle?: boolean; soloConsulta?: boolean; prioritaria?: boolean }) {
    const price = product.price === null ? 'Por confirmar' : new Intl.NumberFormat('es-CO', { style: 'currency', currency, maximumFractionDigits: currency === 'USD' ? 2 : 0 }).format(product.price);
    return <motion.article whileHover={{ y: -4 }} className="group flex min-h-[390px] min-w-0 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-all duration-300 hover:border-[#D4AF37]/60 hover:shadow-xl dark:border-gray-700 dark:bg-gray-800">
        <div className="relative aspect-square w-full shrink-0 bg-[#F6F3EC] p-3" style={{ imageRendering: 'auto' }}>
            {product.discount ? <span className="absolute left-1 top-1 z-10 rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold text-white">-{product.discount}%</span> : null}
            {!soloConsulta && <button type="button" onClick={() => onToggleFavorite(product.id)} aria-label={isFavorite ? `Quitar ${product.name} de favoritos` : `Agregar ${product.name} a favoritos`} className={`absolute right-3 top-3 z-10 rounded-full p-2 transition ${isFavorite ? 'bg-red-100 text-red-600' : 'bg-white/90 text-gray-500 hover:text-red-600'}`}><Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} /></button>}
            <button type="button" className="h-full w-full" onClick={() => onOpen?.(product)} aria-label={`Ver ${product.name}`}><img className="h-full w-full object-contain transition-transform duration-300 hover:scale-105" src={product.image} alt={product.name} loading={prioritaria ? 'eager' : 'lazy'} decoding="async" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = getMediaUrl('imagenes', 'catalog/cap-fallback.png'); }} /></button>
        </div>
        <div className="flex flex-1 flex-col gap-2 p-3">{product.brand && <span className="product-brand-badge">{product.brand}</span>}<h3 className="line-clamp-2 min-h-10 text-sm font-extrabold text-gray-900 dark:text-white">{product.name}</h3><p className="text-xs text-gray-500">Ref. {product.reference}</p><strong className="text-base font-black text-[#D4AF37]">{price}{currency === 'COP' ? ' COP' : ''}</strong><span className="text-xs text-gray-600 dark:text-gray-300">{product.stock > 0 ? `Stock disponible · ${product.stock}` : 'Sin stock'}{product.lotSize ? ` · Lote x${product.lotSize}` : ''}</span>{soloConsulta ? <span className="mt-auto rounded-lg bg-[#FAF8F5] px-3 py-3 text-center text-xs font-bold text-[#6b6459]">Consulta de inventario activa</span> : <button type="button" disabled={product.stock < 1} onClick={() => onAdd(product)} className="mt-auto flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-black text-gray-950 transition-colors hover:bg-yellow-300 disabled:cursor-not-allowed disabled:opacity-50"><ShoppingCart size={15} />{modoDetalle ? 'Agregar al carrito' : 'Agregar al Pedido B2B'}</button>}</div>
    </motion.article>;
}
