export type MediaCategory = 'imagenes' | 'gifs' | 'documentos' | 'videos';

const productReferences = Array.from({ length: 5 }, (_, category) =>
    Array.from({ length: 15 }, (_, product) => `catalog/products/GOR-0${category + 1}-${String(product + 1).padStart(2, '0')}.webp`),
).flat();

export const MEDIA_ASSETS = {
    imagenes: {
        catalog: [
            'catalog/cap-classic.webp',
            'catalog/cap-elegant.avif',
            'catalog/cap-fallback.png',
            'catalog/cap-sport.avif',
            'catalog/cap-trucker.webp',
            'catalog/cap-urban.webp',
            'catalog/caps-banner.jpg',
            ...productReferences,
        ],
        campaigns: [
            'campaigns/accesorios.png',
            'campaigns/caps-combos.jpg',
            'campaigns/caps-offers.jpg',
            'campaigns/caps-streetwear.jpg',
            'campaigns/caps-trucker.jpg',
            'campaigns/caps-urban.jpg',
            'campaigns/cocina.png',
            'campaigns/electrodomesticos.png',
            'campaigns/hero.png',
            'campaigns/maquinaria.png',
            'campaigns/ropa.png',
        ],
        categories: ['categories/accesorios.svg', 'categories/cocina.svg', 'categories/electrodomesticos.svg', 'categories/maquinaria.svg', 'categories/ropa.svg'],
        ui: ['demo-product.svg'],
    },
    gifs: [
        'promo-01-ofertas-mes.gif',
        'promo-02-combos-perfectos.gif',
        'promo-03-coleccion-trucker.gif',
        'promo-04-coleccion-urbana.gif',
        'promo-05-estilo-streetwear.gif',
    ],
    documentos: [] as string[],
} as const;

export function getMediaUrl(category: MediaCategory, filename: string): string {
    const baseUrl = (import.meta.env.VITE_OBJECT_STORAGE_URL as string | undefined)?.trim().replace(/\/+$/, '');
    const normalizedFilename = filename.replace(/^\/+/, '');
    return baseUrl ? `${baseUrl}/${category}/${normalizedFilename}` : `/media/${category}/${normalizedFilename}`;
}
