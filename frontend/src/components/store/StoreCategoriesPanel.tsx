import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { FolderTree, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../../services/api';

interface CategoriaPropia {
    id: number;
    name: string;
    slug: string;
    icon: string | null;
    position: number;
}

interface ProductoTienda {
    id: number;
    name: string;
    reference: string;
    store_category_id: number | null;
}

/** Gestión de categorías propias y asignación de productos de la vitrina B2B. */
export function StoreCategoriesPanel({ mensaje }: { mensaje: (texto: string) => void }) {
    const [categorias, setCategorias] = useState<CategoriaPropia[]>([]);
    const [productos, setProductos] = useState<ProductoTienda[]>([]);
    const [nombre, setNombre] = useState('');
    const [cargando, setCargando] = useState(true);

    const cargar = useCallback(async () => {
        setCargando(true);
        try {
            const [cats, inv] = await Promise.all([
                apiFetch('/api/stores/mine/categories', { headers: { Accept: 'application/json' } }),
                apiFetch('/api/stores/mine/orders', { headers: { Accept: 'application/json' } }),
            ]);
            if (cats.ok) {
                const datos = await cats.json();
                setCategorias(datos.categories ?? []);
            }
            if (inv.ok) {
                const datos = await inv.json();
                setProductos(datos.inventory ?? datos.products ?? []);
            }
        } catch {
            mensaje('No fue posible cargar tus categorías.');
        } finally {
            setCargando(false);
        }
    }, [mensaje]);

    useEffect(() => { void cargar(); }, [cargar]);

    const crear = async (evento: FormEvent) => {
        evento.preventDefault();
        if (!nombre.trim()) return;
        const respuesta = await apiFetch('/api/stores/mine/categories', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ name: nombre.trim() }),
        });
        if (respuesta.ok) {
            setNombre('');
            mensaje('Categoría creada. Ya puedes asignarle productos.');
            await cargar();
        } else {
            mensaje('No fue posible crear la categoría.');
        }
    };

    const eliminar = async (id: number) => {
        const respuesta = await apiFetch(`/api/stores/mine/categories/${id}`, {
            method: 'DELETE', headers: { Accept: 'application/json' },
        });
        if (respuesta.ok) {
            mensaje('Categoría eliminada.');
            await cargar();
        }
    };

    const asignar = async (productoId: number, categoriaId: string) => {
        const respuesta = await apiFetch(`/api/stores/mine/inventory/${productoId}/category`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ store_category_id: categoriaId ? Number(categoriaId) : null }),
        });
        if (respuesta.ok) {
            mensaje('Categoría del producto actualizada.');
            await cargar();
        } else {
            mensaje('No fue posible asignar la categoría.');
        }
    };

    return (
        <section className="store-categories-panel" aria-label="Categorías de mi tienda">
            <header className="store-branding-head">
                <span className="admin-eyebrow">VITRINA PROPIA</span>
                <h3><FolderTree size={16} /> Mis categorías</h3>
                <p>Crea categorías propias y asígnalas a los productos de tu inventario. Aparecerán en tu tienda pública.</p>
            </header>

            <form className="store-category-form" onSubmit={evento => void crear(evento)}>
                <input
                    value={nombre}
                    onChange={evento => setNombre(evento.target.value)}
                    placeholder="Ej. Gorras Premium"
                    maxLength={120}
                    aria-label="Nombre de la nueva categoría"
                />
                <button type="submit" className="admin-secondary-action" disabled={!nombre.trim()}>
                    <Plus size={14} /> Crear categoría
                </button>
            </form>

            {cargando ? <p className="admin-status-message" role="status">Cargando categorías…</p> : (
                <>
                    {categorias.length === 0 ? (
                        <p className="admin-status-message">Todavía no tienes categorías propias.</p>
                    ) : (
                        <ul className="store-category-list">
                            {categorias.map(categoria => (
                                <li key={categoria.id}>
                                    <strong>{categoria.icon ? `${categoria.icon} ` : ''}{categoria.name}</strong>
                                    <small>/{categoria.slug} · pos. {categoria.position}</small>
                                    <button type="button" onClick={() => void eliminar(categoria.id)} aria-label={`Eliminar ${categoria.name}`}>
                                        <Trash2 size={14} />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    {productos.length > 0 ? (
                        <div className="store-category-assign">
                            <h4>Asignar productos</h4>
                            {productos.map(producto => (
                                <label key={producto.id}>
                                    <span><strong>{producto.name}</strong><small>{producto.reference}</small></span>
                                    <select
                                        value={producto.store_category_id ?? ''}
                                        onChange={evento => void asignar(producto.id, evento.target.value)}
                                        aria-label={`Categoría de ${producto.name}`}
                                    >
                                        <option value="">Sin categoría propia</option>
                                        {categorias.map(categoria => (
                                            <option key={categoria.id} value={categoria.id}>{categoria.name}</option>
                                        ))}
                                    </select>
                                </label>
                            ))}
                        </div>
                    ) : null}
                </>
            )}
        </section>
    );
}
