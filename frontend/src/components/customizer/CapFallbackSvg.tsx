import { useId } from 'react';
import {
    metalSeleccionado,
    type CapMetal,
    type CapStyle,
    type ZoneColor,
    type ZoneColors,
} from './capTypes';

export interface CapFallbackSvgProps {
    estilo: CapStyle;
    colores: ZoneColors;
    metal: CapMetal;
    sticker: boolean;
}

/** Pinta un rectángulo con color sólido o degradado (lineal/radial) en SVG. */
function relleno(zona: ZoneColor, idLineal: string, idRadial: string): string {
    if (zona.modo === 'solido') return zona.color;
    return `url(#${zona.degradado.tipo === 'radial' ? idRadial : idLineal})`;
}

/**
 * Vista 2D de la gorra cuando WebGL no está disponible o el Canvas 3D falla.
 * Mantiene los colores y el estilo elegidos para que el configurador siga siendo útil.
 */
export function CapFallbackSvg({ estilo, colores, metal, sticker }: CapFallbackSvgProps) {
    const uid = useId().replace(/:/g, '');
    const idCoronaL = `corona-l-${uid}`;
    const idCoronaR = `corona-r-${uid}`;
    const idViseraL = `visera-l-${uid}`;
    const idViseraR = `visera-r-${uid}`;
    const idMalla = `malla-${uid}`;
    const idSombra = `sombra-${uid}`;
    const colorMetal = metalSeleccionado(metal).valor;

    const corona = relleno(colores.corona, idCoronaL, idCoronaR);
    const visera = relleno(colores.visera, idViseraL, idViseraR);
    const malla = relleno(colores.malla, idMalla, idMalla);

    const degradado = (id: string, zona: ZoneColor) => {
        const d = zona.degradado;
        if (d.tipo === 'radial') {
            return (
                <radialGradient id={id} cx="50%" cy="42%" r="62%">
                    <stop offset="0%" stopColor={d.inicio} />
                    {d.usarMedio ? <stop offset="52%" stopColor={d.medio} /> : null}
                    <stop offset="100%" stopColor={d.fin} />
                </radialGradient>
            );
        }
        const rad = (d.angulo * Math.PI) / 180;
        const x1 = 50 - Math.cos(rad) * 50;
        const y1 = 50 - Math.sin(rad) * 50;
        const x2 = 50 + Math.cos(rad) * 50;
        const y2 = 50 + Math.sin(rad) * 50;
        return (
            <linearGradient id={id} x1={`${x1}%`} y1={`${y1}%`} x2={`${x2}%`} y2={`${y2}%`}>
                <stop offset="0%" stopColor={d.inicio} />
                {d.usarMedio ? <stop offset="50%" stopColor={d.medio} /> : null}
                <stop offset="100%" stopColor={d.fin} />
            </linearGradient>
        );
    };

    const esPlana = estilo === 'hiphop';
    const esTrucker = estilo === 'trucker';
    const copaAlta = estilo === 'hiphop';
    const copaBaja = estilo === 'urbana';
    const copaY = copaAlta ? 96 : copaBaja ? 132 : 118;
    const paneles = estilo === 'urbana' ? 5 : 6;

    return (
        <div className="capx-fallback" role="img" aria-label={`Vista 2D de la gorra ${estilo}`}>
            <svg viewBox="130 80 470 290" aria-hidden="true">
                <defs>
                    {degradado(idCoronaL, colores.corona)}
                    {degradado(idCoronaR, colores.corona)}
                    {degradado(idViseraL, colores.visera)}
                    {degradado(idViseraR, colores.visera)}
                    {degradado(idMalla, colores.malla)}
                    <linearGradient id={idSombra} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#a77c00" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#a77c00" stopOpacity="0" />
                    </linearGradient>
                    <pattern id={`twill-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                        <line x1="0" y1="0" x2="0" y2="6" stroke="#000" strokeOpacity="0.09" strokeWidth="1.5" />
                    </pattern>
                    <pattern id={`mesh-${uid}`} width="12" height="12" patternUnits="userSpaceOnUse">
                        <circle cx="6" cy="6" r="2.4" fill="#000" fillOpacity="0.5" />
                        <circle cx="0" cy="0" r="2.4" fill="#000" fillOpacity="0.5" />
                    </pattern>
                </defs>

                <ellipse cx="310" cy="366" rx="205" ry="22" fill={`url(#${idSombra})`} />

                {/* Malla trasera del trucker (detrás de la copa frontal). */}
                {esTrucker ? (
                    <path
                        d="M 152 288 C 150 160 470 160 468 288 C 468 300 152 300 152 288 Z"
                        fill={malla}
                        stroke="rgba(0,0,0,.35)"
                        strokeWidth="3"
                    />
                ) : null}

                {/* Visera (detrás de la corona para que la unión quede limpia). */}
                {esPlana ? (
                    <path
                        d="M 400 282 L 580 282 L 580 306 L 400 306 Z"
                        fill={visera}
                        stroke="rgba(0,0,0,.45)"
                        strokeWidth="3"
                    />
                ) : (
                    <path
                        d="M 400 280 C 510 276 566 296 580 326 C 584 344 500 352 398 322 C 382 312 384 288 400 280 Z"
                        fill={visera}
                        stroke="rgba(0,0,0,.45)"
                        strokeWidth="3"
                    />
                )}
                <path
                    d={esPlana ? 'M 400 298 L 580 298' : 'M 398 304 C 500 320 548 330 574 332'}
                    fill="none"
                    stroke="rgba(0,0,0,.28)"
                    strokeWidth="3"
                    strokeDasharray="9 7"
                />

                {/* Corona. */}
                <path
                    d={`M 152 288 C 152 ${copaY - 22} 468 ${copaY - 22} 468 288 C 468 302 152 302 152 288 Z`}
                    fill={corona}
                    stroke="rgba(0,0,0,.42)"
                    strokeWidth="3"
                />
                <path
                    d={`M 152 288 C 152 ${copaY - 22} 468 ${copaY - 22} 468 288 C 468 302 152 302 152 288 Z`}
                    fill={`url(#twill-${uid})`}
                />

                {/* Malla visible sobre la corona en trucker. */}
                {esTrucker ? (
                    <path
                        d={`M 190 288 C 190 ${copaY + 8} 430 ${copaY + 8} 430 288 Z`}
                        fill={`url(#mesh-${uid})`}
                        opacity="0.55"
                    />
                ) : null}

                {/* Costuras de paneles en relieve: del ápice a la base de la copa. */}
                {Array.from({ length: paneles - 1 }, (_, i) => {
                    const x = 160 + ((i + 1) * 300) / paneles;
                    return (
                        <path
                            key={`costura-${i}`}
                            d={`M 310 ${copaY - 18} Q ${310 + (x - 310) * 0.85} ${copaY + 44} ${x} 289`}
                            fill="none"
                            stroke="rgba(0,0,0,.4)"
                            strokeWidth="2.6"
                            strokeLinecap="round"
                        />
                    );
                })}

                {/* Botón superior forrado. */}
                <circle cx="310" cy={copaY - 16} r="10" fill={corona} stroke="rgba(0,0,0,.45)" strokeWidth="2.5" />

                {/* Ojales metálicos (6). */}
                {[0, 1, 2, 3, 4, 5].map(i => {
                    const ang = (i / 6) * Math.PI * 2;
                    const cx = 310 + Math.cos(ang) * 118;
                    const cy = 202 + Math.sin(ang) * 38;
                    return (
                        <g key={`ojal-${i}`}>
                            <circle cx={cx} cy={cy} r="5.5" fill={colorMetal} stroke="rgba(0,0,0,.4)" strokeWidth="1.5" />
                            <circle cx={cx} cy={cy} r="2.2" fill="rgba(0,0,0,.35)" />
                        </g>
                    );
                })}

                {/* Sticker metálico del snapback. */}
                {esPlana && sticker ? (
                    <g>
                        <circle cx="522" cy="294" r="15" fill="#1c1917" opacity="0.85" />
                        <circle cx="522" cy="294" r="12" fill={colorMetal} stroke="rgba(255,255,255,.45)" strokeWidth="1.5" />
                        <circle cx="522" cy="294" r="5.5" fill={colorMetal} stroke="#1c1917" strokeWidth="1.5" />
                    </g>
                ) : null}

                {/* Broche trasero del trucker. */}
                {esTrucker ? (
                    <g>
                        <rect x="126" y="258" width="30" height="16" rx="5" fill={corona} stroke="rgba(0,0,0,.4)" strokeWidth="2" />
                        <rect x="120" y="255" width="8" height="22" rx="3" fill={colorMetal} />
                    </g>
                ) : null}
            </svg>
            <span className="capx-fallback-note">
                Vista 2D · tu diseño se conserva correctamente
            </span>
        </div>
    );
}
