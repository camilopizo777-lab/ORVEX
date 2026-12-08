import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Search, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import { EmptyState } from './EmptyState';
import { SkeletonTable } from './Skeleton';

export interface ColumnaTabla<T> {
    clave: string;
    encabezado: string;
    /** Valor para ordenar/buscar; por defecto se lee row[clave]. */
    valor?: (fila: T) => string | number;
    render: (fila: T) => ReactNode;
    /** Ocultar en la vista de tarjetas móvil (acciones se suelen mostrar aparte). */
    ocultaEnMovil?: boolean;
    ancho?: string;
    alineacion?: 'left' | 'right' | 'center';
}

export interface FiltroTabla<T> {
    id: string;
    etiqueta: string;
    coincidir: (fila: T) => boolean;
}

interface SmartDataTableProps<T> {
    datos: T[];
    columnas: ColumnaTabla<T>[];
    claveFila: (fila: T) => string | number;
    searchKeys: (fila: T) => string[];
    filtros?: FiltroTabla<T>[];
    pageSize?: 10 | 25;
    cargando?: boolean;
    minWidth?: number;
    mensajeVacio?: string;
    tituloVacio?: string;
    iconoVacio?: LucideIcon;
    toolbarExtra?: ReactNode;
    /** El panel ya trae su propio buscador controlado desde el padre. */
    ocultarBuscador?: boolean;
}

/**
 * Tabla profesional reutilizable: buscador instantáneo, filtros, orden,
 * encabezado fijo, paginación y tarjetas en móvil. 100% tipada (cero any).
 */
export function SmartDataTable<T>({
    datos,
    columnas,
    claveFila,
    searchKeys,
    filtros = [],
    pageSize = 10,
    cargando = false,
    minWidth = 760,
    mensajeVacio = 'No hay registros para mostrar.',
    tituloVacio = 'Sin resultados',
    iconoVacio,
    toolbarExtra,
    ocultarBuscador = false,
}: SmartDataTableProps<T>) {
    const [busqueda, setBusqueda] = useState('');
    const [filtro, setFiltro] = useState('todos');
    const [pagina, setPagina] = useState(0);
    const [filasPorPagina, setFilasPorPagina] = useState<10 | 25>(pageSize);
    const [orden, setOrden] = useState<{ clave: string; direccion: 'asc' | 'desc' } | null>(null);

    const filtrados = useMemo(() => {
        const texto = busqueda.trim().toLowerCase();
        let resultado = datos.filter(fila => {
            const activo = filtros.find(item => item.id === filtro);
            if (activo && !activo.coincidir(fila)) return false;
            if (!texto) return true;
            return searchKeys(fila).some(valor => valor.toLowerCase().includes(texto));
        });
        if (orden) {
            const columna = columnas.find(col => col.clave === orden.clave);
            if (columna?.valor) {
                const factor = orden.direccion === 'asc' ? 1 : -1;
                resultado = [...resultado].sort((a, b) => {
                    const va = columna.valor!(a);
                    const vb = columna.valor!(b);
                    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * factor;
                    return String(va).localeCompare(String(vb), 'es') * factor;
                });
            }
        }
        return resultado;
    }, [datos, busqueda, filtro, filtros, searchKeys, orden, columnas]);

    const totalPaginas = Math.max(1, Math.ceil(filtrados.length / filasPorPagina));
    const paginaSegura = Math.min(pagina, totalPaginas - 1);
    const visibles = filtrados.slice(paginaSegura * filasPorPagina, (paginaSegura + 1) * filasPorPagina);

    const alternarOrden = (clave: string) => {
        setOrden(actual => actual?.clave !== clave
            ? { clave, direccion: 'asc' }
            : { clave, direccion: actual.direccion === 'asc' ? 'desc' : 'asc' });
        setPagina(0);
    };

    return (
        <section className="sdt-root" aria-label="Tabla de datos">
            <div className="sdt-toolbar">
                {!ocultarBuscador ? (
                    <label className="sdt-search">
                        <Search size={15} aria-hidden="true" />
                        <input
                            type="search"
                            value={busqueda}
                            placeholder="Buscar…"
                            aria-label="Buscar en la tabla"
                            onChange={evento => { setBusqueda(evento.target.value); setPagina(0); }}
                        />
                    </label>
                ) : null}
                {filtros.length > 0 ? (
                    <label className="sdt-filter">
                        <SlidersHorizontal size={14} aria-hidden="true" />
                        <select
                            value={filtro}
                            aria-label="Filtrar por estado"
                            onChange={evento => { setFiltro(evento.target.value); setPagina(0); }}
                        >
                            <option value="todos">Todos</option>
                            {filtros.map(item => <option key={item.id} value={item.id}>{item.etiqueta}</option>)}
                        </select>
                    </label>
                ) : null}
                {toolbarExtra}
            </div>

            {cargando ? <SkeletonTable filas={5} /> : filtrados.length === 0 ? (
                <EmptyState titulo={tituloVacio} mensaje={mensajeVacio} icono={iconoVacio} />
            ) : (
                <>
                    <div className="sdt-scroll sdt-desktop">
                        <table className="sdt-table" style={{ minWidth }}>
                            <thead>
                                <tr>
                                    {columnas.map(columna => (
                                        <th
                                            key={columna.clave}
                                            scope="col"
                                            style={{ width: columna.ancho, textAlign: columna.alineacion ?? 'left' }}
                                            aria-sort={orden?.clave === columna.clave
                                                ? (orden.direccion === 'asc' ? 'ascending' : 'descending')
                                                : undefined}
                                        >
                                            {columna.valor ? (
                                                <button type="button" className="sdt-sort" onClick={() => alternarOrden(columna.clave)}>
                                                    {columna.encabezado}
                                                    {orden?.clave === columna.clave
                                                        ? (orden.direccion === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />)
                                                        : null}
                                                </button>
                                            ) : columna.encabezado}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {visibles.map(fila => (
                                    <tr key={claveFila(fila)}>
                                        {columnas.map(columna => (
                                            <td key={columna.clave} style={{ textAlign: columna.alineacion ?? 'left' }}>
                                                {columna.render(fila)}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Móvil: una tarjeta por fila, sin scroll horizontal. */}
                    <div className="sdt-movil">
                        {visibles.map(fila => (
                            <article className="sdt-card" key={claveFila(fila)}>
                                {columnas.filter(col => !col.ocultaEnMovil).map(columna => (
                                    <div className="sdt-card-row" key={columna.clave}>
                                        <span className="sdt-card-label">{columna.encabezado}</span>
                                        <span className="sdt-card-value">{columna.render(fila)}</span>
                                    </div>
                                ))}
                            </article>
                        ))}
                    </div>

                    <footer className="sdt-paginacion">
                        <span>
                            {filtrados.length === 0 ? '0' : `${paginaSegura * filasPorPagina + 1}–${Math.min((paginaSegura + 1) * filasPorPagina, filtrados.length)}`}
                            {' '}de {filtrados.length}
                        </span>
                        <div className="sdt-pag-botones">
                            <button type="button" disabled={paginaSegura === 0} onClick={() => setPagina(p => p - 1)} aria-label="Página anterior">‹</button>
                            <span aria-live="polite">{paginaSegura + 1} / {totalPaginas}</span>
                            <button type="button" disabled={paginaSegura >= totalPaginas - 1} onClick={() => setPagina(p => p + 1)} aria-label="Página siguiente">›</button>
                        </div>
                        <label className="sdt-page-size">
                            Por página
                            <select
                                value={filasPorPagina}
                                aria-label="Filas por página"
                                onChange={evento => { setFilasPorPagina(Number(evento.target.value) as 10 | 25); setPagina(0); }}
                            >
                                <option value={10}>10</option>
                                <option value={25}>25</option>
                            </select>
                        </label>
                    </footer>
                </>
            )}
        </section>
    );
}
