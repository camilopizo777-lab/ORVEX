import React, { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, LoaderCircle, Package, UploadCloud, X } from 'lucide-react';
import { motion } from 'motion/react';
import type { CategoriaProducto } from '../../types';
import { modalVariants, overlayVariants } from '../../motion';

interface AddProductModalProps {
    open: boolean;
    reduceMotion: boolean;
    publicando: boolean;
    categoriasProducto: CategoriaProducto[];
    nuevoProdNombre: string;
    onNuevoProdNombreChange: (val: string) => void;
    nuevoProdReferencia: string;
    onNuevoProdReferenciaChange: (val: string) => void;
    nuevoProdPrecio: string;
    onNuevoProdPrecioChange: (val: string) => void;
    nuevoProdPreciosPais: { Venezuela: string; Ecuador: string; Panamá: string };
    onNuevoProdPreciosPaisChange: React.Dispatch<React.SetStateAction<{ Venezuela: string; Ecuador: string; Panamá: string }>>;
    nuevoProdCat: string;
    onNuevoProdCatChange: (val: string) => void;
    nuevoProdDesc: string;
    onNuevoProdDescChange: (val: string) => void;
    nuevoProdGarantia: string;
    onNuevoProdGarantiaChange: (val: string) => void;
    nuevoProdOrigen: string;
    onNuevoProdOrigenChange: (val: string) => void;
    nuevoProdImg: string;
    onNuevoProdImgChange: (val: string) => void;
    nuevoProdImgPreview: string;
    onNuevoProdImgFileChange: (file: File | null) => void;
    onNuevoProdImgPreviewChange: (val: string) => void;
    nuevoProdStock: string;
    onNuevoProdStockChange: (val: string) => void;
    onClose: () => void;
    onSubmit: (e: React.FormEvent) => void;
    creandoCategoria: boolean;
    errorCategoria: string;
    onCreateCategory: (nombre: string, descripcion: string) => Promise<boolean>;
}

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function FieldLabel({ children, optional = false }: { children: React.ReactNode; optional?: boolean }) {
    return (
        <span className="admin-product-label">
            {children}
            <span className={`admin-product-field-badge${optional ? ' is-optional' : ''}`}>
                {optional ? 'Opcional' : 'Requerido'}
            </span>
        </span>
    );
}

export function AddProductModal({
    open,
    reduceMotion,
    publicando,
    categoriasProducto,
    nuevoProdNombre,
    onNuevoProdNombreChange,
    nuevoProdReferencia,
    onNuevoProdReferenciaChange,
    nuevoProdPrecio,
    onNuevoProdPrecioChange,
    nuevoProdPreciosPais,
    onNuevoProdPreciosPaisChange,
    nuevoProdCat,
    onNuevoProdCatChange,
    nuevoProdDesc,
    onNuevoProdDescChange,
    nuevoProdGarantia,
    onNuevoProdGarantiaChange,
    nuevoProdOrigen,
    onNuevoProdOrigenChange,
    nuevoProdImg,
    onNuevoProdImgChange,
    nuevoProdImgPreview,
    onNuevoProdImgFileChange,
    onNuevoProdImgPreviewChange,
    nuevoProdStock,
    onNuevoProdStockChange,
    onClose,
    onSubmit,
    creandoCategoria,
    errorCategoria,
    onCreateCategory,
}: AddProductModalProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [arrastrando, setArrastrando] = useState(false);
    const [errorImagen, setErrorImagen] = useState('');
    const [intentoPublicar, setIntentoPublicar] = useState(false);
    const [mostrarNuevaCategoria, setMostrarNuevaCategoria] = useState(false);
    const [nombreCategoria, setNombreCategoria] = useState('');
    const [descripcionCategoria, setDescripcionCategoria] = useState('');
    const nombreRef = useRef<HTMLInputElement>(null);
    const nombreValido = Boolean(nuevoProdNombre.trim());
    const referenciaValida = Boolean(nuevoProdReferencia.trim());
    const descripcionValida = Boolean(nuevoProdDesc.trim());
    const precio = Number(nuevoProdPrecio);
    const precioValido = Number.isFinite(precio) && precio > 0;
    const formularioValido = nombreValido && referenciaValida && descripcionValida && precioValido;
    const imagenPreview = nuevoProdImgPreview || nuevoProdImg.trim();

    useEffect(() => {
        if (open) {
            setIntentoPublicar(false);
            setErrorImagen('');
            window.setTimeout(() => nombreRef.current?.focus(), 80);
        }
    }, [open]);

    if (!open) return null;

    const seleccionarImagen = (archivo: File | null) => {
        setErrorImagen('');
        if (!archivo) return;
        if (!ACCEPTED_IMAGE_TYPES.has(archivo.type)) {
            setErrorImagen('Usa una imagen JPG, PNG o WebP.');
            return;
        }
        if (archivo.size > MAX_IMAGE_SIZE_BYTES) {
            setErrorImagen('La imagen debe pesar 5 MB o menos.');
            return;
        }
        onNuevoProdImgFileChange(archivo);
        onNuevoProdImgChange('');
    };

    const quitarImagen = () => {
        onNuevoProdImgFileChange(null);
        onNuevoProdImgChange('');
        onNuevoProdImgPreviewChange('');
        setErrorImagen('');
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const manejarEnvio = (event: React.FormEvent) => {
        if (publicando) {
            event.preventDefault();
            return;
        }
        if (!formularioValido) {
            event.preventDefault();
            setIntentoPublicar(true);
            return;
        }
        onSubmit(event);
    };

    const soltarImagen = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setArrastrando(false);
        seleccionarImagen(event.dataTransfer.files[0] ?? null);
    };

    return (
        <motion.div
                className="admin-product-modal-backdrop"
            onClick={() => { if (!publicando) onClose(); }}
            variants={reduceMotion ? undefined : overlayVariants}
            initial={reduceMotion ? false : 'hidden'}
            animate={reduceMotion ? undefined : 'visible'}
            exit={reduceMotion ? undefined : 'exit'}
        >
            <motion.section
                className="ficha-modal-box admin-product-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="admin-product-modal-title"
                onClick={event => event.stopPropagation()}
                variants={reduceMotion ? undefined : modalVariants}
                initial={reduceMotion ? false : 'hidden'}
                animate={reduceMotion ? undefined : 'visible'}
                exit={reduceMotion ? undefined : 'exit'}
            >
                <form className="admin-product-form" onSubmit={manejarEnvio} noValidate>
                    <header className="admin-product-modal-header">
                        <span className="admin-product-modal-icon" aria-hidden="true"><Package size={19} /></span>
                        <div className="admin-product-modal-heading">
                            <h2 id="admin-product-modal-title">Publicar Suministro y Ficha Técnica</h2>
                            <p>Catálogo maestro multimoneda ORVEX</p>
                        </div>
                        <button type="button" className="admin-product-modal-close" onClick={onClose} disabled={publicando} aria-label="Cerrar modal">
                            <X size={19} />
                        </button>
                    </header>

                    <div className="admin-product-modal-body">
                        <section className="admin-product-block" aria-labelledby="admin-product-identity">
                            <div className="admin-product-block-heading">
                                <span>01</span><h3 id="admin-product-identity">Identidad y categoría</h3>
                            </div>
                            <label className="admin-product-field">
                                <FieldLabel>Nombre del producto</FieldLabel>
                                <input
                                    ref={nombreRef}
                                    type="text"
                                    placeholder="Ej. Gorra Urbana Black Edition"
                                    value={nuevoProdNombre}
                                    onChange={event => onNuevoProdNombreChange(event.target.value)}
                                    aria-required="true"
                                    aria-invalid={intentoPublicar && !nombreValido}
                                    maxLength={255}
                                />
                            </label>
                            <div className="admin-product-grid-two">
                                <label className="admin-product-field">
                                    <FieldLabel>Referencia única (SKU)</FieldLabel>
                                    <input
                                        type="text"
                                        value={nuevoProdReferencia}
                                        onChange={event => onNuevoProdReferenciaChange(event.target.value)}
                                        aria-required="true"
                                        aria-invalid={intentoPublicar && !referenciaValida}
                                        maxLength={80}
                                    />
                                </label>
                                <label className="admin-product-field">
                                    <FieldLabel>Categoría</FieldLabel>
                                    <select value={nuevoProdCat} onChange={event => onNuevoProdCatChange(event.target.value)}>
                                        {categoriasProducto.map(category => (
                                            <option key={category.id} value={category.name}>{category.name}</option>
                                        ))}
                                    </select>
                                    <button type="button" className="admin-category-toggle" onClick={() => setMostrarNuevaCategoria(value => !value)}>{mostrarNuevaCategoria ? 'Cancelar categoría' : '+ Nueva categoría'}</button>
                                </label>
                            </div>
                            {mostrarNuevaCategoria && <div className="admin-inline-category" aria-label="Crear nueva categoría">
                                <label>Nombre de categoría<input value={nombreCategoria} onChange={event => setNombreCategoria(event.target.value)} maxLength={120} /></label>
                                <label>Descripción (opcional)<input value={descripcionCategoria} onChange={event => setDescripcionCategoria(event.target.value)} maxLength={500} /></label>
                                {errorCategoria && <p role="alert">{errorCategoria}</p>}
                                <button type="button" disabled={creandoCategoria || !nombreCategoria.trim()} onClick={async () => {
                                    const creada = await onCreateCategory(nombreCategoria.trim(), descripcionCategoria.trim());
                                    if (creada) { setNombreCategoria(''); setDescripcionCategoria(''); setMostrarNuevaCategoria(false); }
                                }}>{creandoCategoria ? 'Guardando…' : 'Crear y seleccionar categoría'}</button>
                            </div>}
                            <label className="admin-product-field">
                                <FieldLabel>Descripción técnica</FieldLabel>
                                <textarea
                                    value={nuevoProdDesc}
                                    onChange={event => onNuevoProdDescChange(event.target.value)}
                                    aria-required="true"
                                    aria-invalid={intentoPublicar && !descripcionValida}
                                    maxLength={2000}
                                    rows={2}
                                    placeholder="Materiales, ajuste y características del suministro"
                                />
                            </label>
                        </section>

                        <section className="admin-product-block" aria-labelledby="admin-product-pricing">
                            <div className="admin-product-block-heading">
                                <span>02</span><h3 id="admin-product-pricing">Precios e inventario</h3>
                            </div>
                            <div className="admin-product-grid-two">
                                <label className="admin-product-field">
                                    <FieldLabel>Precio base (COP)</FieldLabel>
                                    <span className={`admin-product-input-group${intentoPublicar && !precioValido ? ' is-invalid' : ''}`}>
                                        <span className="admin-product-prefix">$ COP</span>
                                        <input
                                            type="number"
                                            min="1"
                                            step="1"
                                            placeholder="0"
                                            value={nuevoProdPrecio}
                                            onChange={event => onNuevoProdPrecioChange(event.target.value)}
                                            aria-required="true"
                                            aria-invalid={intentoPublicar && !precioValido}
                                        />
                                    </span>
                                </label>
                                <label className="admin-product-field">
                                    <FieldLabel optional>Stock inicial</FieldLabel>
                                    <span className="admin-product-input-group">
                                        <span className="admin-product-prefix">Und.</span>
                                        <input
                                            type="number"
                                            min="0"
                                            step="1"
                                            placeholder="0"
                                            value={nuevoProdStock}
                                            onChange={event => onNuevoProdStockChange(event.target.value)}
                                        />
                                    </span>
                                </label>
                            </div>
                            <div className="admin-product-grid-three">
                                <label className="admin-product-field">
                                    <FieldLabel optional>Venezuela</FieldLabel>
                                    <span className="admin-product-input-group">
                                        <span className="admin-product-prefix">VES</span>
                                        <input type="number" min="1" step="1" placeholder="0" aria-label="Precio opcional Venezuela en VES" value={nuevoProdPreciosPais.Venezuela} onChange={event => onNuevoProdPreciosPaisChange(current => ({ ...current, Venezuela: event.target.value }))} />
                                    </span>
                                </label>
                                <label className="admin-product-field">
                                    <FieldLabel optional>Ecuador</FieldLabel>
                                    <span className="admin-product-input-group">
                                        <span className="admin-product-prefix">USD</span>
                                        <input type="number" min="1" step="1" placeholder="0" aria-label="Precio opcional Ecuador en USD" value={nuevoProdPreciosPais.Ecuador} onChange={event => onNuevoProdPreciosPaisChange(current => ({ ...current, Ecuador: event.target.value }))} />
                                    </span>
                                </label>
                                <label className="admin-product-field">
                                    <FieldLabel optional>Panamá</FieldLabel>
                                    <span className="admin-product-input-group">
                                        <span className="admin-product-prefix">USD</span>
                                        <input type="number" min="1" step="1" placeholder="0" aria-label="Precio opcional Panamá en USD" value={nuevoProdPreciosPais.Panamá} onChange={event => onNuevoProdPreciosPaisChange(current => ({ ...current, Panamá: event.target.value }))} />
                                    </span>
                                </label>
                            </div>
                            <div className="admin-product-grid-two">
                                <label className="admin-product-field">
                                    <FieldLabel optional>Garantía</FieldLabel>
                                    <input type="text" value={nuevoProdGarantia} onChange={event => onNuevoProdGarantiaChange(event.target.value)} maxLength={500} />
                                </label>
                                <label className="admin-product-field">
                                    <FieldLabel optional>Origen</FieldLabel>
                                    <input type="text" value={nuevoProdOrigen} onChange={event => onNuevoProdOrigenChange(event.target.value)} maxLength={500} />
                                </label>
                            </div>
                        </section>

                        <section className="admin-product-block admin-product-media-block" aria-labelledby="admin-product-media">
                            <div className="admin-product-block-heading">
                                <span>03</span><h3 id="admin-product-media">Imagen del suministro</h3>
                                <span className="admin-product-field-badge is-optional">Opcional</span>
                            </div>
                            <input
                                ref={fileInputRef}
                                className="admin-product-file-input"
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={event => {
                                    seleccionarImagen(event.target.files?.[0] ?? null);
                                    event.currentTarget.value = '';
                                }}
                            />
                            {imagenPreview ? (
                                <div className="admin-product-image-preview">
                                    <img src={imagenPreview} alt="Vista previa del producto" />
                                    <div className="admin-product-image-actions">
                                        <span><ImageIcon size={15} /> Vista previa</span>
                                        <button type="button" onClick={() => fileInputRef.current?.click()}>Cambiar</button>
                                        <button type="button" className="is-remove" onClick={quitarImagen}>Quitar</button>
                                    </div>
                                </div>
                            ) : (
                                <div
                                    className={`admin-product-dropzone${arrastrando ? ' is-dragging' : ''}`}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => fileInputRef.current?.click()}
                                    onKeyDown={event => {
                                        if (event.key === 'Enter' || event.key === ' ') {
                                            event.preventDefault();
                                            fileInputRef.current?.click();
                                        }
                                    }}
                                    onDragOver={event => { event.preventDefault(); setArrastrando(true); }}
                                    onDragLeave={() => setArrastrando(false)}
                                    onDrop={soltarImagen}
                                >
                                    <span className="admin-product-dropzone-icon"><UploadCloud size={21} /></span>
                                    <strong>Arrastra una foto o haz clic para subir</strong>
                                    <small>JPG, PNG o WebP · Máx. 5 MB</small>
                                </div>
                            )}
                            {errorImagen && <p className="admin-product-image-error" role="alert">{errorImagen}</p>}
                            <label className="admin-product-field">
                                <FieldLabel optional>O pega una URL de imagen</FieldLabel>
                                <input
                                    type="url"
                                    placeholder="https://..."
                                    value={nuevoProdImg}
                                    onChange={event => {
                                        onNuevoProdImgChange(event.target.value);
                                        onNuevoProdImgFileChange(null);
                                        onNuevoProdImgPreviewChange('');
                                        setErrorImagen('');
                                    }}
                                />
                            </label>
                        </section>
                        {intentoPublicar && !formularioValido && (
                            <p className="admin-product-validation" role="alert">
                                Completa el nombre, la referencia SKU, la descripción y un precio COP mayor que cero para publicar.
                            </p>
                        )}
                    </div>

                    <footer className="admin-product-modal-footer">
                        <button type="button" className="admin-product-cancel" onClick={onClose} disabled={publicando}>Cancelar</button>
                        <button type="submit" className="admin-product-submit" disabled={publicando}>
                            {publicando ? <><LoaderCircle size={16} className="is-spinning" /> Publicando...</> : 'Publicar en Base de Datos'}
                        </button>
                    </footer>
                </form>
            </motion.section>
        </motion.div>
    );
}
