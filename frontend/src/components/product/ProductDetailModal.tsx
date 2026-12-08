import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Store, ArrowRight } from 'lucide-react';
import { apiFetch } from '../../services/api';
import type { CountryCode, Producto, TiendaB2B } from '../../types';
import { modalVariants, overlayVariants } from '../../motion';
import { calcularPrecioFinal, formatearPrecio, recuperarImagenProducto } from '../../utils/format';

interface ProductDetailModalProps {
    producto: Producto | null;
    reduceMotion: boolean;
    paisSeleccionado: CountryCode;
    tiendaB2B: TiendaB2B | null;
    onClose: () => void;
    onAddToCart: (producto: Producto) => void;
    soloConsulta?: boolean;
    ocultarTiendasAliadas?: boolean;
}

export function ProductDetailModal({
    producto,
    reduceMotion,
    paisSeleccionado,
    tiendaB2B,
    onClose,
    onAddToCart,
    soloConsulta = false,
    ocultarTiendasAliadas = false,
}: ProductDetailModalProps) {
    const [tiendasAliadas, setTiendasAliadas] = useState<{ slug: string; name: string; price: number | null }[]>([]);

    useEffect(() => {
        if (!producto || tiendaB2B || soloConsulta || ocultarTiendasAliadas) {
            setTiendasAliadas([]);
            return;
        }
        const control = new AbortController();
        const temporizador = window.setTimeout(() => control.abort(), 6000);
        apiFetch(`/api/products/${producto.id}/stores?country=${encodeURIComponent(paisSeleccionado)}`, { signal: control.signal })
            .then(r => r.ok ? r.json() : Promise.reject(new Error('No disponible')))
            .then((d: { stores?: { slug: string; name: string; price: number | null }[] }) => setTiendasAliadas(d.stores ?? []))
            .catch(() => setTiendasAliadas([]))
            .finally(() => window.clearTimeout(temporizador));
        return () => control.abort();
    }, [producto?.id, paisSeleccionado, tiendaB2B, soloConsulta, ocultarTiendasAliadas]);

    if (!producto) return null;

    const precioFinal = calcularPrecioFinal(producto, paisSeleccionado);

    return (
        <motion.div
            className="ficha-modal-backdrop"
            onClick={onClose}
            variants={reduceMotion ? undefined : overlayVariants}
            initial={reduceMotion ? false : 'hidden'}
            animate={reduceMotion ? undefined : 'visible'}
            exit={reduceMotion ? undefined : 'exit'}
        >
            <motion.section
                className="ficha-modal-box light-theme"
                role="dialog"
                aria-modal="true"
                aria-labelledby="product-sheet-title"
                onClick={e => e.stopPropagation()}
                variants={reduceMotion ? undefined : modalVariants}
                initial={reduceMotion ? false : 'hidden'}
                animate={reduceMotion ? undefined : 'visible'}
                exit={reduceMotion ? undefined : 'exit'}
            >
                <button type="button" className="btn-close-modal" onClick={onClose} aria-label="Cerrar ficha técnica">×</button>
                <div className="ficha-modal-heading">
                    <span className="product-category-tag">{producto.categoria}</span>
                    <h2 id="product-sheet-title">{producto.nombre}</h2>
                    <p>Referencia {producto.referencia}</p>
                </div>
                <div className="ficha-modal-grid">
                    <div className="ficha-modal-img-col">
                        <img
                            src={producto.imagen}
                            alt={producto.nombre}
                            decoding="async"
                            loading="lazy"
                            onError={event => recuperarImagenProducto(event, producto)}
                        />
                        {producto.imagen.startsWith('/media/imagenes/categories/') && (
                            <span className="image-demo-caption">Imagen referencial; no es una fotografía del producto.</span>
                        )}
                    </div>
                    <div className="ficha-modal-info-col">
                        {producto.esDemo && (
                            <div className="demo-notice">
                                Demostración: la imagen es ilustrativa. El producto, sus especificaciones, precio y disponibilidad deben confirmarse antes de una venta.
                            </div>
                        )}
                        <p className="product-desc-text">{producto.descripcion}</p>
                        <div className="sheet-status-row">
                            <span>Disponibilidad</span>
                            <strong>{producto.esDemo ? 'Por confirmar' : producto.stock > 0 ? `${producto.stock} unidades` : 'Sin stock'}</strong>
                        </div>
                        <div className="sheet-price-row">
                            <span>Precio</span>
                            <strong>{formatearPrecio(precioFinal, paisSeleccionado)}</strong>
                        </div>
                        {!soloConsulta && !ocultarTiendasAliadas && tiendasAliadas.length > 0 && (
                            <div className="sheet-allied-stores">
                                <span><Store size={15} /> Disponible en Tienda Oficial Aliada</span>
                                {tiendasAliadas.map(tienda => (
                                    <button key={tienda.slug} type="button"
                                        onClick={() => {
                                            const enApp = sessionStorage.getItem('orvex_app_b2c') === '1'
                                                || new URLSearchParams(window.location.search).get('app') === 'b2c';
                                            window.location.assign(enApp ? `/${tienda.slug}?app=b2c` : `/${tienda.slug}`);
                                        }}>
                                        {tienda.name}{tienda.price !== null ? ` · ${formatearPrecio(tienda.price, paisSeleccionado)}` : ''}
                                        <ArrowRight size={13} />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
                <section className="sheet-specs-section" aria-labelledby="product-specs-title">
                    <div className="sheet-section-heading">
                        <span>DETALLES</span>
                        <h3 id="product-specs-title">Ficha técnica</h3>
                    </div>
                    {Object.entries(producto.especificaciones).length > 0 ? (
                        <dl className="specs-table-list">
                            {Object.entries(producto.especificaciones).map(([label, value]) => (
                                <div key={label} className="spec-row">
                                    <dt>{label}</dt>
                                    <dd>{value}</dd>
                                </div>
                            ))}
                        </dl>
                    ) : (
                        <p className="spec-empty-state">Las especificaciones están pendientes de confirmación.</p>
                    )}
                </section>
                {producto.caracteristicas.length > 0 && (
                    <section className="sheet-features-section" aria-label="Características">
                        {producto.caracteristicas.map(feature => (
                            <span className="sheet-feature-chip" key={feature}>{feature}</span>
                        ))}
                    </section>
                )}
                {!soloConsulta && !producto.esDemo && producto.stock > 0 && precioFinal !== null && (
                    <button
                        className="sheet-add-button"
                        onClick={() => {
                            onAddToCart(producto);
                            onClose();
                        }}
                    >
                        {tiendaB2B ? 'Agregar al carrito' : 'Agregar al pedido B2B'}
                    </button>
                )}
            </motion.section>
        </motion.div>
    );
}
