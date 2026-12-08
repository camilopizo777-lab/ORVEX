import React from 'react';
import { SkeletonTable } from '../common/Skeleton';
import { motion } from 'motion/react';
import type { DashboardAdmin, HistorialInventarioAdmin, Producto } from '../../types';
import { modalVariants, overlayVariants } from '../../motion';
import { formatearMontoMercado } from '../../utils/format';

interface InventoryModalProps {
    productoAdminActivo: DashboardAdmin['inventory'][number] | null;
    reduceMotion: boolean;
    guardandoInventarioAdmin: boolean;
    mensajeAdmin: string;
    listaProductos: Producto[];
    imagenProductoSubiendoId: number | null;
    cantidadRestock: string;
    motivoRestock: string;
    preciosAdmin: { COP: string; Venezuela: string; Ecuador: string; Panamá: string };
    confirmarProductoReal: boolean;
    historialInventarioAdmin: HistorialInventarioAdmin | null;
    onClose: () => void;
    onUploadImage: (productId: number, file: File) => void;
    onCantidadRestockChange: (val: string) => void;
    onMotivoRestockChange: (val: string) => void;
    onPreciosAdminChange: React.Dispatch<React.SetStateAction<{ COP: string; Venezuela: string; Ecuador: string; Panamá: string }>>;
    onConfirmarProductoRealChange: (val: boolean) => void;
    onSubmitRestock: (e: React.FormEvent) => void;
    onSubmitPrecios: (e: React.FormEvent) => void;
}

export function InventoryModal({
    productoAdminActivo,
    reduceMotion,
    guardandoInventarioAdmin,
    mensajeAdmin,
    listaProductos,
    imagenProductoSubiendoId,
    cantidadRestock,
    motivoRestock,
    preciosAdmin,
    confirmarProductoReal,
    historialInventarioAdmin,
    onClose,
    onUploadImage,
    onCantidadRestockChange,
    onMotivoRestockChange,
    onPreciosAdminChange,
    onConfirmarProductoRealChange,
    onSubmitRestock,
    onSubmitPrecios,
}: InventoryModalProps) {
    if (!productoAdminActivo) return null;

    const productoActual = listaProductos.find(p => p.id === productoAdminActivo.id);

    return (
        <motion.div
            className="admin-modal-backdrop"
            onClick={() => !guardandoInventarioAdmin && onClose()}
            variants={reduceMotion ? undefined : overlayVariants}
            initial={reduceMotion ? false : 'hidden'}
            animate={reduceMotion ? undefined : 'visible'}
            exit={reduceMotion ? undefined : 'exit'}
        >
            <motion.section
                className="admin-inventory-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="admin-inventory-title"
                onClick={e => e.stopPropagation()}
                variants={reduceMotion ? undefined : modalVariants}
                initial={reduceMotion ? false : 'hidden'}
                animate={reduceMotion ? undefined : 'visible'}
                exit={reduceMotion ? undefined : 'exit'}
            >
                <header className="admin-inventory-modal-header">
                    <div>
                        <span className="admin-eyebrow">GESTIÓN COMERCIAL</span>
                        <h2 id="admin-inventory-title">{productoAdminActivo.name}</h2>
                        <p>Ref. {productoAdminActivo.reference} · Stock central actual: {productoAdminActivo.stock}</p>
                    </div>
                    <button
                        type="button"
                        aria-label="Cerrar gestión de inventario"
                        onClick={onClose}
                        disabled={guardandoInventarioAdmin}
                    >
                        ×
                    </button>
                </header>

                {mensajeAdmin && <p className="admin-status-message" role="status">{mensajeAdmin}</p>}

                <div className="admin-catalog-image-upload">
                    <span className="admin-eyebrow">IMAGEN OFICIAL DEL CATÁLOGO</span>
                    {productoActual?.imagen && (
                        <img
                            src={productoActual.imagen}
                            alt={`Imagen actual de ${productoAdminActivo.name}`}
                        />
                    )}
                    <input
                        id={`admin-product-image-${productoAdminActivo.id}`}
                        className="image-file-input"
                        type="file"
                        accept="image/*"
                        aria-label={`Elegir imagen oficial de ${productoAdminActivo.name}`}
                        disabled={imagenProductoSubiendoId !== null}
                        onChange={event => {
                            const file = event.target.files?.[0];
                            event.target.value = '';
                            if (file) onUploadImage(productoAdminActivo.id, file);
                        }}
                    />
                    <label className="admin-image-upload-button" htmlFor={`admin-product-image-${productoAdminActivo.id}`}>
                        {imagenProductoSubiendoId === productoAdminActivo.id ? 'Subiendo foto…' : 'Subir o cambiar imagen oficial'}
                    </label>
                    <small>JPG, PNG o WebP · máximo 5 MB · hasta 4000 × 4000 px.</small>
                </div>

                <div className="admin-inventory-manager-grid">
                    <form className="admin-inventory-form" onSubmit={onSubmitRestock}>
                        <h3>Registrar restock</h3>
                        <p>El restock suma unidades al inventario central y deja un registro auditable.</p>
                        <label>
                            Unidades recibidas
                            <input
                                type="number"
                                min="1"
                                max="1000000"
                                step="1"
                                required
                                value={cantidadRestock}
                                onChange={e => onCantidadRestockChange(e.target.value)}
                            />
                        </label>
                        <label>
                            Motivo o referencia del ingreso
                            <input
                                type="text"
                                maxLength={255}
                                required
                                value={motivoRestock}
                                onChange={e => onMotivoRestockChange(e.target.value)}
                                placeholder="Ej. conteo físico, factura o remisión"
                            />
                        </label>
                        <button type="submit" disabled={guardandoInventarioAdmin}>
                            {guardandoInventarioAdmin ? 'Guardando…' : 'Registrar ingreso'}
                        </button>
                    </form>

                    <form className="admin-inventory-form" onSubmit={onSubmitPrecios}>
                        <h3>Precios por mercado</h3>
                        <p>Solo guarda precios confirmados. Un mercado vacío queda sin precio de venta.</p>
                        <label>
                            Colombia · COP
                            <input
                                type="number"
                                min="1"
                                step="1"
                                required
                                value={preciosAdmin.COP}
                                onChange={e => onPreciosAdminChange(c => ({ ...c, COP: e.target.value }))}
                            />
                        </label>
                        <label>
                            Venezuela · VES
                            <input
                                type="number"
                                min="1"
                                step="1"
                                value={preciosAdmin.Venezuela}
                                onChange={e => onPreciosAdminChange(c => ({ ...c, Venezuela: e.target.value }))}
                            />
                        </label>
                        <label>
                            Ecuador · USD
                            <input
                                type="number"
                                min="1"
                                step="1"
                                value={preciosAdmin.Ecuador}
                                onChange={e => onPreciosAdminChange(c => ({ ...c, Ecuador: e.target.value }))}
                            />
                        </label>
                        <label>
                            Panamá · USD
                            <input
                                type="number"
                                min="1"
                                step="1"
                                value={preciosAdmin.Panamá}
                                onChange={e => onPreciosAdminChange(c => ({ ...c, Panamá: e.target.value }))}
                            />
                        </label>
                        {productoAdminActivo.is_demo && (
                            <label className="admin-inventory-confirm">
                                <input
                                    type="checkbox"
                                    checked={confirmarProductoReal}
                                    onChange={e => onConfirmarProductoRealChange(e.target.checked)}
                                />
                                Confirmo que el producto y los precios fueron verificados; puede publicarse como producto real.
                            </label>
                        )}
                        <button type="submit" disabled={guardandoInventarioAdmin || (productoAdminActivo.is_demo && !confirmarProductoReal)}>
                            {guardandoInventarioAdmin ? 'Guardando…' : 'Guardar precios'}
                        </button>
                    </form>
                </div>

                <section className="admin-inventory-history">
                    <h3>Historial reciente</h3>
                    {!historialInventarioAdmin ? (
                        <SkeletonTable filas={3} columnas={4} />
                    ) : (
                        <div className="admin-history-grid">
                            <div>
                                <h4>Movimientos de stock</h4>
                                {historialInventarioAdmin.stock_movements.length === 0 ? (
                                    <p>Sin movimientos registrados.</p>
                                ) : (
                                    <ul>
                                        {historialInventarioAdmin.stock_movements.map(movement => (
                                            <li key={movement.id}>
                                                <strong>{movement.quantity_change > 0 ? '+' : ''}{movement.quantity_change} · {movement.type}</strong>
                                                <span>{movement.stock_before} → {movement.stock_after} unidades · {movement.user}</span>
                                                <small>{movement.reason || movement.order_number || 'Movimiento registrado'} · {new Date(movement.created_at).toLocaleString('es')}</small>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                            <div>
                                <h4>Historial de precios</h4>
                                {historialInventarioAdmin.price_history.length === 0 ? (
                                    <p>Sin cambios de precio registrados.</p>
                                ) : (
                                    <ul>
                                        {historialInventarioAdmin.price_history.map(history => (
                                            <li key={history.id}>
                                                <strong>{history.country} · {history.currency}</strong>
                                                <span>{history.old_price === null ? 'No definido' : formatearMontoMercado(history.old_price, history.currency)} → {history.new_price === null ? 'No definido' : formatearMontoMercado(history.new_price, history.currency)}</span>
                                                <small>{history.user} · {new Date(history.created_at).toLocaleString('es')}</small>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </div>
                    )}
                </section>
            </motion.section>
        </motion.div>
    );
}
