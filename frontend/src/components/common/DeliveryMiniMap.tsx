import { CheckCircle2, Clock, MapPin, Truck } from 'lucide-react';

interface Punto {
    lat: number;
    lng: number;
    etiqueta: string;
}

interface DeliveryMiniMapProps {
    origen: Punto;
    destino: Punto;
    eta?: string | null;
    estado?: string;
}

/** Mapa estimado de origen a destino. Sin APIs externas: solo proyecta coordenadas. */
export function DeliveryMiniMap({ origen, destino, eta, estado }: DeliveryMiniMapProps) {
    const lats = [origen.lat, destino.lat];
    const minLat = Math.min(...lats) - 0.8;
    const maxLat = Math.max(...lats) + 0.8;

    // Ruta esquemática: origen siempre a la izquierda y destino a la derecha.
    // La altura conserva la posición geográfica aproximada por latitud.
    const proyectar = (punto: Punto, x: number) => ({
        x,
        y: 166 - ((punto.lat - minLat) / (maxLat - minLat || 1)) * 128,
    });

    const a = proyectar(origen, 82);
    const b = proyectar(destino, 518);
    const curva = `M ${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - 34} ${b.x} ${b.y}`;
    const entregado = estado === 'entregado';
    const enCamino = estado === 'en_transito' || estado === 'cerca_destino';
    const cerca = estado === 'cerca_destino';
    const distanciaKm = Math.round(Math.abs(origen.lat - destino.lat) * 111 + Math.abs(origen.lng - destino.lng) * 97);

    return (
        <div className="delivery-minimap">
            <div className="delivery-minimap-canvas" aria-label="Mapa estimado de la ruta del pedido">
                <svg viewBox="0 0 600 210" preserveAspectRatio="xMidYMid meet" role="img">
                    <rect width="600" height="210" rx="16" fill="#fffaf0" />
                    {[42, 84, 126, 168].map(y => <line key={`h${y}`} x1="20" y1={y} x2="580" y2={y} stroke="#efe4c8" strokeWidth="1" />)}
                    {[90, 190, 290, 390, 490].map(x => <line key={`v${x}`} x1={x} y1="18" x2={x} y2="192" stroke="#efe4c8" strokeWidth="1" />)}
                    <rect x="170" y="26" width="74" height="32" rx="7" fill="#f7edcf" />
                    <rect x="320" y="118" width="92" height="38" rx="7" fill="#f7edcf" />
                    <path d={curva} fill="none" stroke={entregado ? '#16a34a' : '#d4af37'} strokeWidth="4" strokeDasharray="8 6" strokeLinecap="round" />
                    <circle cx={a.x} cy={a.y} r="15" fill="#f7edcf" stroke="#d4af37" strokeWidth="2" />
                    <circle cx={b.x} cy={b.y} r="15" fill={entregado ? '#e7f6ec' : '#fdf3d8'} stroke={entregado ? '#16a34a' : '#a77c00'} strokeWidth="2" />
                    <text x={a.x} y={a.y + 5} textAnchor="middle" fontSize="14">📦</text>
                    <text x={b.x} y={b.y + 5} textAnchor="middle" fontSize="14">{entregado ? '✅' : '🏬'}</text>
                    <text x={a.x} y={a.y + 32} textAnchor="middle" fill="#a77c00" fontSize="12" fontWeight="bold">{origen.etiqueta}</text>
                    <text x={b.x} y={b.y + 32} textAnchor="middle" fill={entregado ? '#15803d' : '#8a6d2f'} fontSize="12" fontWeight="bold">{destino.etiqueta}</text>
                </svg>
                {enCamino ? <span className="delivery-minimap-truck" aria-hidden="true"><Truck size={17} /></span> : null}
            </div>
            {eta ? (
                <div className="delivery-minimap-eta">
                    <Clock size={15} aria-hidden="true" />
                    <span>Llegada estimada: <strong>{new Date(eta).toLocaleString('es')}</strong></span>
                </div>
            ) : (
                <div className="delivery-minimap-eta">
                    <MapPin size={15} aria-hidden="true" />
                    <span>Ruta estimada hacia <strong>{destino.etiqueta}</strong></span>
                </div>
            )}
            <div className="delivery-progress" role="progressbar" aria-label="Progreso del envío">
                {['pendiente_despacho', 'en_proceso', 'en_transito', 'cerca_destino', 'entregado'].map((paso, idx) => (
                    <span key={paso} className={idx <= Math.max(0, ['pendiente_despacho', 'en_proceso', 'en_transito', 'cerca_destino', 'entregado'].indexOf(estado ?? 'pendiente_despacho')) ? 'is-done' : ''} />
                ))}
            </div>
            <div className="delivery-courier-card">
                <span aria-hidden="true"><Truck size={17} /></span>
                <div>
                    <strong>{entregado ? 'Entrega completada' : cerca ? 'Tu pedido está cerca' : enCamino ? 'Repartidor en ruta' : 'Logística ORVEX'}</strong>
                    <small>{destino.etiqueta} · {estado?.replace(/_/g, ' ') ?? 'pendiente'}{!entregado ? ` · ${distanciaKm} km aprox.` : ''}</small>
                </div>
            </div>
            {entregado ? (
                <div className="delivery-minimap-entregado"><CheckCircle2 size={14} aria-hidden="true" /> Entregado</div>
            ) : null}
        </div>
    );
}
