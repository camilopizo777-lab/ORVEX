interface SkeletonTableProps {
    filas?: number;
    columnas?: number;
}

/** Esqueleto de tabla mientras llegan los datos del servidor. */
export function SkeletonTable({ filas = 4, columnas = 4 }: SkeletonTableProps) {
    return (
        <div className="orvex-skeleton" role="status" aria-label="Cargando datos">
            {Array.from({ length: filas }).map((_, fila) => (
                <div className="orvex-skeleton-row" key={fila}>
                    {Array.from({ length: columnas }).map((_, columna) => (
                        <span className="orvex-skeleton-cell" key={columna} style={{ width: `${72 + ((fila + columna) % 3) * 9}%` }} />
                    ))}
                </div>
            ))}
        </div>
    );
}

interface SkeletonCardsProps {
    cantidad?: number;
}

/** Esqueleto de tarjetas para listados de pedidos, métricas y campañas. */
export function SkeletonCards({ cantidad = 4 }: SkeletonCardsProps) {
    return (
        <div className="orvex-skeleton-cards" role="status" aria-label="Cargando tarjetas">
            {Array.from({ length: cantidad }).map((_, indice) => (
                <div className="orvex-skeleton-card" key={indice}>
                    <span className="orvex-skeleton-line ancha" />
                    <span className="orvex-skeleton-line media" />
                    <span className="orvex-skeleton-line corta" />
                </div>
            ))}
        </div>
    );
}
