interface CatalogSkeletonProps {
  count?: number;
  label?: string;
}

export function CatalogSkeleton({ count = 6, label = 'Cargando catálogo' }: CatalogSkeletonProps) {
  return (
    <div className="catalog-skeleton-grid" role="status" aria-label={label} aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="catalog-skeleton-card" key={index} aria-hidden="true">
          <div className="catalog-skeleton-image" />
          <div className="catalog-skeleton-line" />
          <div className="catalog-skeleton-line short" />
          <div className="catalog-skeleton-action" />
        </div>
      ))}
    </div>
  );
}
