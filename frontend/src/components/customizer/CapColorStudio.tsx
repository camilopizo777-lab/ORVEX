import { useEffect, useState } from 'react';
import { Check, Palette, PaintBucket, Sparkles, Sticker } from 'lucide-react';
import {
    METALES,
    PALETA,
    type CapGradientType,
    type CapMetal,
    type CapZone,
    type DegradadoConfig,
    type ZoneColor,
} from './capTypes';

const NOMBRE_ZONA: Record<CapZone, string> = {
    corona: 'Corona',
    visera: 'Visera',
    malla: 'Malla trasera',
    ojales: 'Ojales y botón',
};

export function fondoDegradado(degradado: DegradadoConfig): string {
    const paradas = degradado.usarMedio
        ? `${degradado.inicio}, ${degradado.medio}, ${degradado.fin}`
        : `${degradado.inicio}, ${degradado.fin}`;
    return degradado.tipo === 'radial'
        ? `radial-gradient(circle at 50% 42%, ${paradas})`
        : `linear-gradient(${degradado.angulo}deg, ${paradas})`;
}

interface HexFieldProps {
    etiqueta: string;
    valor: string;
    onChange: (valor: string) => void;
}

/** Selector de color libre: muestra nativa + campo HEX validado. */
function HexField({ etiqueta, valor, onChange }: HexFieldProps) {
    const [texto, setTexto] = useState(valor);

    useEffect(() => {
        setTexto(valor);
    }, [valor]);

    const aplicar = (siguiente: string) => {
        const normalizado = siguiente.startsWith('#') ? siguiente : `#${siguiente}`;
        if (/^#[0-9a-fA-F]{6}$/.test(normalizado)) {
            onChange(normalizado.toLowerCase());
        }
    };

    return (
        <label className="capx-hex">
            <span className="capx-hex-label">{etiqueta}</span>
            <span className="capx-hex-control">
                <input
                    type="color"
                    value={valor}
                    onChange={evento => aplicar(evento.target.value)}
                    aria-label={`${etiqueta}: selector de color`}
                />
                <input
                    type="text"
                    value={texto}
                    maxLength={7}
                    spellCheck={false}
                    onChange={evento => {
                        setTexto(evento.target.value);
                        aplicar(evento.target.value);
                    }}
                    onBlur={() => setTexto(valor)}
                    aria-label={`${etiqueta}: código hexadecimal`}
                />
            </span>
        </label>
    );
}

interface CapColorStudioProps {
    zona: CapZone;
    valor: ZoneColor;
    onChange: (valor: ZoneColor) => void;
    onAplicarToda: () => void;
    metal: CapMetal;
    onMetal: (metal: CapMetal) => void;
    sticker: boolean;
    onSticker: (valor: boolean) => void;
    mostrarSticker: boolean;
}

export function CapColorStudio({
    zona,
    valor,
    onChange,
    onAplicarToda,
    metal,
    onMetal,
    sticker,
    onSticker,
    mostrarSticker,
}: CapColorStudioProps) {
    const actualizarDegradado = (parcial: Partial<DegradadoConfig>) => {
        onChange({ ...valor, degradado: { ...valor.degradado, ...parcial } });
    };

    const cambiarModo = (modo: ZoneColor['modo']) => {
        onChange({ ...valor, modo });
    };

    const cambiarTipoDegradado = (tipo: CapGradientType) => {
        actualizarDegradado({ tipo });
    };

    return (
        <section className="capx-card capx-color" aria-label={`Estudio de color: ${NOMBRE_ZONA[zona]}`}>
            <header className="capx-card-head">
                <span className="capx-card-icon"><Palette size={16} /></span>
                <div>
                    <strong>Estudio de color</strong>
                    <small>Editando {NOMBRE_ZONA[zona].toLowerCase()}</small>
                </div>
            </header>

            <div className="capx-mode-switch" role="tablist" aria-label="Modo de color">
                <button
                    type="button"
                    role="tab"
                    aria-selected={valor.modo === 'solido'}
                    className={valor.modo === 'solido' ? 'activo' : ''}
                    onClick={() => cambiarModo('solido')}
                >
                    <PaintBucket size={14} /> Color sólido
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={valor.modo === 'degradado'}
                    className={valor.modo === 'degradado' ? 'activo' : ''}
                    onClick={() => cambiarModo('degradado')}
                >
                    <Sparkles size={14} /> Degradado
                </button>
            </div>

            {valor.modo === 'solido' ? (
                <div className="capx-solid">
                    <div className="capx-palette" role="group" aria-label="Paleta streetwear">
                        {PALETA.map(color => (
                            <button
                                key={color.valor}
                                type="button"
                                className={`capx-dot ${valor.color.toLowerCase() === color.valor.toLowerCase() ? 'activo' : ''}`}
                                style={{ backgroundColor: color.valor }}
                                title={color.nombre}
                                aria-label={color.nombre}
                                aria-pressed={valor.color.toLowerCase() === color.valor.toLowerCase()}
                                onClick={() => onChange({ ...valor, color: color.valor })}
                            />
                        ))}
                    </div>

                    <div className="capx-solid-foot">
                        <HexField etiqueta="HEX libre" valor={valor.color} onChange={color => onChange({ ...valor, color })} />
                        <span className="capx-color-preview" style={{ background: valor.color }} aria-hidden="true" />
                    </div>
                </div>
            ) : (
                <div className="capx-gradient">
                    <div className="capx-segment" role="group" aria-label="Tipo de degradado">
                        {(['lineal', 'radial'] as const).map(tipo => (
                            <button
                                key={tipo}
                                type="button"
                                className={valor.degradado.tipo === tipo ? 'activo' : ''}
                                onClick={() => cambiarTipoDegradado(tipo)}
                            >
                                {tipo === 'lineal' ? 'Lineal' : 'Radial'}
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        className={`capx-toggle ${valor.degradado.usarMedio ? 'activo' : ''}`}
                        onClick={() => actualizarDegradado({ usarMedio: !valor.degradado.usarMedio })}
                        aria-pressed={valor.degradado.usarMedio}
                    >
                        <span className="capx-toggle-track"><span className="capx-toggle-thumb" /></span>
                        {valor.degradado.usarMedio ? '3 colores' : '2 colores'}
                    </button>

                    <div className="capx-stops">
                        <HexField
                            etiqueta="Color inicio"
                            valor={valor.degradado.inicio}
                            onChange={inicio => actualizarDegradado({ inicio })}
                        />
                        {valor.degradado.usarMedio ? (
                            <HexField
                                etiqueta="Color medio"
                                valor={valor.degradado.medio}
                                onChange={medio => actualizarDegradado({ medio })}
                            />
                        ) : null}
                        <HexField
                            etiqueta="Color fin"
                            valor={valor.degradado.fin}
                            onChange={fin => actualizarDegradado({ fin })}
                        />
                    </div>

                    {valor.degradado.tipo === 'lineal' ? (
                        <label className="capx-angle">
                            <span>Ángulo <strong>{valor.degradado.angulo}°</strong></span>
                            <input
                                type="range"
                                min={0}
                                max={360}
                                step={1}
                                value={valor.degradado.angulo}
                                onChange={evento => actualizarDegradado({ angulo: Number(evento.target.value) })}
                                aria-label="Ángulo del degradado"
                            />
                        </label>
                    ) : (
                        <small className="capx-hint-inline">El degradado radial crece desde el centro de la zona.</small>
                    )}

                    <div
                        className="capx-gradient-preview"
                        style={{ background: fondoDegradado(valor.degradado) }}
                        role="img"
                        aria-label="Vista previa del degradado"
                    >
                        <span>Sarga textil fusionada</span>
                    </div>
                </div>
            )}

            {zona === 'ojales' ? (
                <div className="capx-metals">
                    <span className="capx-mini-label">Acabado metálico</span>
                    <div className="capx-metal-grid" role="group" aria-label="Metal de ojales y botón">
                        {METALES.map(opcion => (
                            <button
                                key={opcion.id}
                                type="button"
                                className={`capx-metal ${metal === opcion.id ? 'activo' : ''}`}
                                aria-pressed={metal === opcion.id}
                                onClick={() => {
                                    onMetal(opcion.id);
                                    onChange({ ...valor, modo: 'solido', color: opcion.valor });
                                }}
                            >
                                <span style={{ backgroundColor: opcion.valor }} />
                                {opcion.nombre}
                                {metal === opcion.id ? <Check size={13} /> : null}
                            </button>
                        ))}
                    </div>
                </div>
            ) : null}

            {mostrarSticker ? (
                <button
                    type="button"
                    className={`capx-sticker ${sticker ? 'activo' : ''}`}
                    onClick={() => onSticker(!sticker)}
                    aria-pressed={sticker}
                >
                    <Sticker size={16} />
                    <span>
                        <strong>Sticker metálico en la visera</strong>
                        <small>Detalle circular estilo snapback</small>
                    </span>
                    <span className={`capx-toggle-track ${sticker ? 'on' : ''}`}><span className="capx-toggle-thumb" /></span>
                </button>
            ) : null}

            <button type="button" className="capx-apply-all" onClick={onAplicarToda}>
                <PaintBucket size={15} /> Aplicar color a toda la gorra
            </button>
        </section>
    );
}
