/**
 * ORVEX B2B Marketplace - Constants & Configuration
 */

import type { FilterCategory } from '../components/AdvancedFilterBar';
import type { CountryCode } from '../types';
import { getMediaUrl } from '../config/storage';

export const advancedCategoryMap: Record<FilterCategory, string> = {
    Todas: 'Todas',
    Clásicas: 'Gorras Clásicas',
    Trucker: 'Gorras de Malla (Trucker)',
    Urbanas: 'Gorras Urbanas / Flat Caps',
    Deportivas: 'Gorras Deportivas',
    Elegantes: 'Gorras Elegantes',
    Streetwear: 'Gorras Deportivas',
};

export const imagenesDemostracion: Record<string, string> = {
    'Electrodomésticos': getMediaUrl('imagenes', 'categories/electrodomesticos.svg'),
    'Ropa de Moda': getMediaUrl('imagenes', 'categories/ropa.svg'),
    'Accesorios': getMediaUrl('imagenes', 'categories/accesorios.svg'),
    'Maquinaria de Trabajo': getMediaUrl('imagenes', 'categories/maquinaria.svg'),
    'Utensilios de Cocina': getMediaUrl('imagenes', 'categories/cocina.svg'),
    'Gorras Clásicas': getMediaUrl('imagenes', 'catalog/cap-classic.webp'),
    'Gorras Urbanas / Flat Caps': getMediaUrl('imagenes', 'catalog/cap-urban.webp'),
    'Gorras de Malla (Trucker)': getMediaUrl('imagenes', 'catalog/cap-trucker.webp'),
    'Gorras Elegantes': getMediaUrl('imagenes', 'catalog/cap-elegant.avif'),
    'Gorras Deportivas': getMediaUrl('imagenes', 'catalog/cap-sport.avif'),
};

export const imagenesCatalogoGorras = [
    getMediaUrl('imagenes', 'catalog/cap-classic.webp'),
    getMediaUrl('imagenes', 'catalog/cap-urban.webp'),
    getMediaUrl('imagenes', 'catalog/cap-trucker.webp'),
    getMediaUrl('imagenes', 'catalog/cap-elegant.avif'),
    getMediaUrl('imagenes', 'catalog/cap-sport.avif'),
];

export interface PaisConfig {
    moneda: string;
    simbolo: string;
    pais: string;
}

export const PAISES_CONFIG: Record<CountryCode, PaisConfig> = {
    'Colombia': { moneda: 'COP', simbolo: '$', pais: 'Colombia 🇨🇴' },
    'Venezuela': { moneda: 'VES', simbolo: 'Bs.', pais: 'Venezuela 🇻🇪' },
    'Ecuador': { moneda: 'USD', simbolo: '$', pais: 'Ecuador 🇪🇨' },
    'Panamá': { moneda: 'USD', simbolo: '$', pais: 'Panamá 🇵🇦' },
};
