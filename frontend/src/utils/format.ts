/**
 * ORVEX B2B Marketplace - Formatting & Domain Helper Utilities
 */

import React from 'react';
import type { CountryCode, Producto, ProductoApi, Usuario } from '../types';
import { getMediaUrl } from '../config/storage';
import { PAISES_CONFIG, imagenesCatalogoGorras } from './constants';

export const normalizarTexto = (value: string): string =>
    value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const imagenCatalogoPorProducto = (productId: number, category: string): string => {
    const categorySeed = category.split('').reduce((total, character) => total + character.charCodeAt(0), 0);
    return imagenesCatalogoGorras[(productId + categorySeed) % imagenesCatalogoGorras.length];
};

export const imagenCatalogoPorReferencia = (reference: string): string =>
    getMediaUrl('imagenes', `catalog/products/${reference}.webp`);

export const recuperarImagenProducto = (
    event: React.SyntheticEvent<HTMLImageElement>,
    producto: Producto
): void => {
    const fallback = imagenCatalogoPorProducto(producto.id, producto.categoria);
    const referenceImage = imagenCatalogoPorReferencia(producto.referencia);
    if (event.currentTarget.getAttribute('src') === referenceImage) {
        event.currentTarget.onerror = null;
        event.currentTarget.src = fallback;
        return;
    }

    if (event.currentTarget.getAttribute('src') === fallback) {
        event.currentTarget.onerror = null;
        return;
    }

    event.currentTarget.src = referenceImage;
};

export const resolverImagenProducto = (producto: ProductoApi): string => {
    if (producto.image_url && !producto.image_url.endsWith('/demo-product.svg')) {
        if (producto.image_url.startsWith('/images/categories/')) {
            return getMediaUrl('imagenes', `categories/${producto.image_url.split('/').pop() ?? ''}`);
        }
        return producto.image_url;
    }

    return imagenCatalogoPorReferencia(producto.reference);
};

export const mapearProductoCatalogo = (producto: ProductoApi): Producto => ({
    id: producto.id,
    nombre: producto.name,
    referencia: producto.reference,
    categoria: producto.category,
    precioBaseCOP: producto.base_price_cop,
    preciosPorPais: producto.country_prices ?? {},
    stock: producto.stock,
    imagen: resolverImagenProducto(producto),
    descripcion: producto.description,
    marca: producto.brand ?? 'ORVEX Collection',
    esDemo: producto.is_demo,
    enPromocion: false,
    porcentajeDescuento: 0,
    estado: 'Nuevo',
    especificaciones: Object.fromEntries(producto.technical_specs.map(({ name, value }) => [name, value])),
    caracteristicas: producto.features,
});

export const mapearRol = (rol: string): Usuario['rol'] => {
    switch (rol) {
        case 'admin':
        case 'administrador':
        case 'superadmin':
            return 'Administrador';
        case 'supplier':
        case 'proveedor':
            return 'Proveedor';
        case 'commissioner':
            return 'Comisionista';
        case 'vendedor':
            return 'Vendedor';
        case 'customer':
        case 'b2c_customer':
            return 'Cliente Ordinario';
        default:
            return 'Cliente';
    }
};

export const calcularPrecioFinal = (
    producto: Producto,
    pais: CountryCode
): number | null => {
    const base = producto.preciosPorPais[pais] ?? (pais === 'Colombia' ? producto.precioBaseCOP : null);
    if (base === null) return null;
    const conDescuento = producto.enPromocion ? base * (1 - producto.porcentajeDescuento / 100) : base;
    return conDescuento;
};

export const formatearPrecio = (
    precioCalculado: number | null,
    pais: CountryCode
): string => {
    if (precioCalculado === null) return 'Precio por confirmar';
    const config = PAISES_CONFIG[pais];
    return new Intl.NumberFormat(pais === 'Colombia' ? 'es-CO' : 'es', {
        style: 'currency',
        currency: config.moneda,
        maximumFractionDigits: pais === 'Colombia' ? 0 : 2,
    }).format(precioCalculado);
};

export const formatearMontoMercado = (amount: number, currency: string): string =>
    new Intl.NumberFormat('es', {
        style: 'currency',
        currency,
        maximumFractionDigits: currency === 'USD' ? 2 : 0,
    }).format(amount);
