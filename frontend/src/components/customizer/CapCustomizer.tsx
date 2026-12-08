import { lazy, Suspense, useCallback, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
    ArrowUp,
    Check,
    Eye,
    ImagePlus,
    Layers,
    Minus,
    Pause,
    Plus,
    RotateCcw,
    RotateCw,
    Sparkles,
    Trash2,
} from 'lucide-react';
import { CapColorStudio, fondoDegradado } from './CapColorStudio';
import { CapErrorBoundary } from './CapErrorBoundary';
import { CapFallbackSvg } from './CapFallbackSvg';
import { CapStylePicker } from './CapStylePicker';
import { useWebglDisponible } from './useWebglDisponible';
import { procesarLogo } from './capLogo';
import { type CapLogo } from './capTypes';
import {
    ACABADOS,
    CANTIDADES,
    COLORES_INICIALES,
    ESTILOS,
    ZONAS,
    acabadoSeleccionado,
    etiquetaEstilo,
    metalSeleccionado,
    resumenColorCorto,
    type CapFinish,
    type CapMetal,
    type CapObjetivo,
    type CapStyle,
    type CapVista,
    type CapZone,
    type ZoneColors,
} from './capTypes';

const CapPreview3D = lazy(() =>
    import('./CapPreview3D').then(modulo => ({ default: modulo.CapPreview3D }))
);

export interface DisenoQuote {
    code: string;
    tipo: string;
    corona: string;
    visera: string;
    detalle: string;
    cantidad: number;
}

interface CapCustomizerProps {
    onBack: () => void;
    onRequestQuote: (diseno: DisenoQuote) => Promise<{ ok: boolean; mensaje: string }>;
}

interface VistaBoton {
    id: CapVista | '360';
    etiqueta: string;
    icono: 'frente' | 'perfil' | 'atras' | 'superior' | 'visera' | '360';
}

const VISTAS: readonly VistaBoton[] = [
    { id: 'frente', etiqueta: 'Frontal', icono: 'frente' },
    { id: 'visera', etiqueta: 'Visera', icono: 'visera' },
    { id: 'perfil', etiqueta: 'Lateral', icono: 'perfil' },
    { id: 'atras', etiqueta: 'Trasera', icono: 'atras' },
    { id: '360', etiqueta: 'Vista 360°', icono: '360' },
];

const MINIMO = 12;
const MAXIMO = 10000;

function IconoVista({ tipo }: { tipo: VistaBoton['icono'] }) {
    if (tipo === 'superior') return <ArrowUp size={15} />;
    if (tipo === 'atras') return <RotateCcw size={15} />;
    if (tipo === 'perfil') return <Eye size={15} />;
    if (tipo === 'visera') return <Layers size={15} />;
    if (tipo === '360') return <RotateCw size={15} />;
    return <Layers size={15} />;
}

function NuevoDiseno() {
    return (
        <div className="capx-loader" role="status" aria-live="polite">
            <span className="gorra-loader-ring" aria-hidden="true" />
            <span>Preparando el estudio 3D…</span>
        </div>
    );
}

export function CapCustomizer({ onBack, onRequestQuote }: CapCustomizerProps) {
    const [estilo, setEstilo] = useState<CapStyle>('clasica');
    const [colores, setColores] = useState<ZoneColors>(COLORES_INICIALES);
    const [acabado, setAcabado] = useState<CapFinish>('algodon');
    const [metal, setMetal] = useState<CapMetal>('dorado');
    const [sticker, setSticker] = useState(true);
    const [zona, setZona] = useState<CapZone>('corona');
    const [objetivo, setObjetivo] = useState<CapObjetivo>('frente');
    const [secuencia, setSecuencia] = useState(0);
    const [autoRotar, setAutoRotar] = useState(false);
    const [cantidad, setCantidad] = useState(24);
    const [guardado, setGuardado] = useState<string | null>(null);
    const [mensaje, setMensaje] = useState('');
    const [error, setError] = useState(false);
    const [enviando, setEnviando] = useState(false);
    const [mostrarPistaTrucker, setMostrarPistaTrucker] = useState(false);
    const [logo, setLogo] = useState<CapLogo | null>(null);
    const [imagenLogo, setImagenLogo] = useState<HTMLImageElement | null>(null);
    const [procesandoLogo, setProcesandoLogo] = useState(false);
    const webglDisponible = useWebglDisponible();

    const subirLogo = async (evento: ChangeEvent<HTMLInputElement>) => {
        const archivo = evento.target.files?.[0];
        evento.target.value = '';
        if (!archivo) return;
        setProcesandoLogo(true);
        setMensaje('');
        try {
            const procesado = await procesarLogo(archivo, Date.now());
            setLogo(procesado.logo);
            setImagenLogo(procesado.imagen);
            setMensaje(`Logo "${procesado.logo.nombre}" aplicado al panel frontal.`);
        } catch (fallo) {
            setMensaje(fallo instanceof Error ? fallo.message : 'No fue posible procesar el logo.');
        } finally {
            setProcesandoLogo(false);
        }
    };

    const cambiarEscalaLogo = (escala: number) => {
        setLogo(actual => actual ? { ...actual, escala, version: actual.version + 1 } : actual);
    };

    const quitarLogo = () => {
        setLogo(null);
        setImagenLogo(null);
        setMensaje('Logo retirado del diseño.');
    };

    /** Auto-enfoco de malla: solo la primera vez que se elige Trucker por pestaña. */
    const CLAVE_AUTO_TRUCKER = 'orvex_auto_trucker_done';
    const autoTruckerHecho = useRef(false);
    if (typeof window !== 'undefined' && !autoTruckerHecho.current) {
        try {
            autoTruckerHecho.current = window.sessionStorage.getItem(CLAVE_AUTO_TRUCKER) === '1';
        } catch {
            autoTruckerHecho.current = false;
        }
    }

    const estiloActual = useMemo(
        () => ESTILOS.find(item => item.id === estilo) ?? ESTILOS[0],
        [estilo]
    );

    const enfocar = useCallback((destino: CapObjetivo) => {
        setObjetivo(destino);
        setSecuencia(valor => valor + 1);
    }, []);

    const seleccionarZona = (siguiente: CapZone) => {
        setZona(siguiente);
        enfocar(siguiente);
    };

    const seleccionarEstilo = (siguiente: CapStyle) => {
        setEstilo(siguiente);
        setMostrarPistaTrucker(siguiente === 'trucker');

        if (siguiente === 'trucker' && !autoTruckerHecho.current) {
            autoTruckerHecho.current = true;
            try {
                window.sessionStorage.setItem(CLAVE_AUTO_TRUCKER, '1');
            } catch {
                // sessionStorage no disponible: el auto-enfoco solo aplica a este montaje.
            }
            setZona('malla');
            enfocar('trucker');
            return;
        }

        // Si la malla ya se mostró, vuelve a la vista frontal para no secuestrar la cámara.
        if (autoTruckerHecho.current && siguiente !== 'trucker' && objetivo === 'trucker') {
            enfocar('frente');
        }
    };

    const actualizarZona = (actualizar: ZoneColors[CapZone]) => {
        setColores(actual => ({ ...actual, [zona]: actualizar }));
    };

    const aplicarAToda = () => {
        const base = colores[zona];
        setColores({
            corona: { ...base, degradado: { ...base.degradado } },
            visera: { ...base, degradado: { ...base.degradado } },
            malla: { ...base, degradado: { ...base.degradado } },
            ojales: { ...colores.ojales },
        });
    };

    const resetVista = () => {
        setAutoRotar(false);
        enfocar('frente');
    };

    const ajustarCantidad = (delta: number) => {
        setCantidad(actual => Math.min(MAXIMO, Math.max(MINIMO, actual + delta)));
    };

    const guardar = async () => {
        const codigo = guardado ?? `ORV-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
        const metalActual = metalSeleccionado(metal);
        const acabadoActual = acabadoSeleccionado(acabado);

        localStorage.setItem(
            'orvex_diseno_gorra',
            JSON.stringify({ estilo, colores, acabado, metal, sticker, codigo, cantidad })
        );

        setGuardado(codigo);
        setMensaje('');
        setError(false);
        setEnviando(true);

        const detalle = [
            metalActual.nombre,
            acabadoActual.nombre,
            estilo === 'hiphop' && sticker ? 'sticker' : null,
        ]
            .filter((parte): parte is string => Boolean(parte))
            .join(' · ')
            .slice(0, 40);

        try {
            const resultado = await onRequestQuote({
                code: codigo,
                tipo: etiquetaEstilo(estilo).slice(0, 40),
                corona: resumenColorCorto(colores.corona),
                visera: resumenColorCorto(colores.visera),
                detalle,
                cantidad,
            });
            setMensaje(resultado.mensaje);
            setError(!resultado.ok);
        } finally {
            setEnviando(false);
        }
    };

    return (
        <main className="cap-customizer capx">
            <header className="capx-head">
                <div className="capx-head-crumb">
                    <button type="button" onClick={onBack}>
                        ← Catálogo
                    </button>
                    <span aria-hidden="true">/</span>
                    <span className="admin-eyebrow">PERSONALIZACIÓN ORVEX</span>
                </div>
                <div className="capx-head-copy">
                    <h1>
                        Crea tu gorra <em>a tu medida</em>
                    </h1>
                    <p>
                        Elige el estilo, mezcla colores y revisa cada detalle en 3D antes de solicitar tu
                        cotización mayorista.
                    </p>
                </div>
                <div className="capx-head-badge">
                    <Sparkles size={14} />
                    <span>Vista previa en vivo</span>
                </div>
            </header>

            <div className="capx-layout">
                <section className="capx-viewer" aria-label="Estudio 3D de la gorra">
                    <div className="capx-viewer-top">
                        <span className="capx-live">
                            <i aria-hidden="true" /> {webglDisponible ? 'EN VIVO' : 'VISTA 2D'}
                        </span>
                        <span className="capx-viewer-style">
                            {estiloActual.nombre} · {estiloActual.etiqueta}
                        </span>
                    </div>
                    <div className="capx-hud" aria-label="Resumen del diseño">
                        <span><strong>Estilo</strong> {estiloActual.nombre}</span>
                        <span><strong>Acabado</strong> {acabado}</span>
                        <span><strong>Cantidad</strong> {cantidad} uds.</span>
                        {logo ? <span><strong>Logo</strong> {logo.nombre}</span> : null}
                    </div>

                    {estilo === 'trucker' && mostrarPistaTrucker ? (
                        <div className="capx-trucker-tip" role="status">
                            <span className="capx-trucker-dots" aria-hidden="true">
                                <i /><i /><i /><i /><i /><i />
                            </span>
                            <span>
                                <strong>Malla perforada</strong>
                                <small>Gira la gorra para ver la malla hexagonal del panel trasero.</small>
                            </span>
                            <button type="button" onClick={() => seleccionarZona('malla')}>
                                Ver malla
                            </button>
                            <button
                                type="button"
                                className="capx-trucker-close"
                                onClick={() => setMostrarPistaTrucker(false)}
                                aria-label="Ocultar pista"
                            >
                                ×
                            </button>
                        </div>
                    ) : null}

                    <div className="capx-canvas">
                        {webglDisponible ? (
                            <CapErrorBoundary
                                retryKey={estilo}
                                fallback={
                                    <CapFallbackSvg
                                        estilo={estilo}
                                        colores={colores}
                                        metal={metal}
                                        sticker={sticker}
                                    />
                                }
                            >
                                <Suspense fallback={<NuevoDiseno />}>
                                    <CapPreview3D
                                        estilo={estilo}
                                        colores={colores}
                                        acabado={acabado}
                                        metal={metal}
                                        sticker={sticker}
                                        objetivo={objetivo}
                                        secuencia={secuencia}
                                        autoRotar={autoRotar}
                                        logo={logo}
                                        imagenLogo={imagenLogo}
                                    />
                                </Suspense>
                            </CapErrorBoundary>
                        ) : (
                            <CapFallbackSvg
                                estilo={estilo}
                                colores={colores}
                                metal={metal}
                                sticker={sticker}
                            />
                        )}
                    </div>

                    <div className="capx-viewbar" role="toolbar" aria-label="Controles de cámara">
                        {VISTAS.map(vista => (
                            <button
                                key={vista.id}
                                type="button"
                                className={vista.id === '360'
                                    ? (autoRotar ? 'activo' : '')
                                    : (objetivo === vista.id && !autoRotar ? 'activo' : '')}
                                onClick={() => {
                                    if (vista.id === '360') {
                                        setAutoRotar(true);
                                        return;
                                    }
                                    setAutoRotar(false);
                                    enfocar(vista.id);
                                }}
                                disabled={!webglDisponible}
                                aria-pressed={vista.id === '360'
                                    ? autoRotar
                                    : (objetivo === vista.id && !autoRotar)}
                            >
                                <IconoVista tipo={vista.icono} />
                                {vista.etiqueta}
                            </button>
                        ))}
                        <span className="capx-viewbar-sep" aria-hidden="true" />
                        <button
                            type="button"
                            className={autoRotar ? 'activo' : ''}
                            onClick={() => setAutoRotar(valor => !valor)}
                            disabled={!webglDisponible}
                            aria-pressed={autoRotar}
                        >
                            {autoRotar ? <Pause size={15} /> : <RotateCw size={15} />}
                            Auto-rotar
                        </button>
                        <button type="button" onClick={resetVista} disabled={!webglDisponible}>
                            <RotateCcw size={15} />
                            Reset vista
                        </button>
                    </div>

                    <p className="capx-viewer-tip">
                        {webglDisponible
                            ? 'Arrastra para girar · Rueda para acercar · Toca una zona para enfocarla'
                            : 'Vista 2D activada: tu navegador no soporta WebGL. Los colores y el diseño se mantienen.'}
                    </p>
                </section>

                <aside className="capx-panel" aria-label="Panel de personalización">
                    <div className="capx-panel-scroll">
                        <section className="capx-block">
                            <div className="capx-block-head">
                                <span className="capx-step">1</span>
                                <div>
                                    <h2>Estilo de gorra</h2>
                                    <small>{estiloActual.descripcion}</small>
                                </div>
                            </div>
                            <CapStylePicker valor={estilo} onChange={seleccionarEstilo} />
                        </section>

                        <section className="capx-block">
                            <div className="capx-block-head">
                                <span className="capx-step">2</span>
                                <div>
                                    <h2>Zona a personalizar</h2>
                                    <small>Cada zona guarda su propio color o degradado.</small>
                                </div>
                            </div>

                            <div className="capx-zones" role="tablist" aria-label="Zonas de la gorra">
                                {ZONAS.map(item => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={zona === item.id}
                                        className={`capx-zone ${zona === item.id ? 'activo' : ''}`}
                                        onClick={() => seleccionarZona(item.id)}
                                    >
                                        <span className="capx-zone-swatch" style={estiloDeMuestra(colores[item.id])} />
                                        <span className="capx-zone-text">
                                            <strong>{item.nombre}</strong>
                                            <small>
                                                {item.id === 'malla' && estilo !== 'trucker'
                                                    ? 'Activa Trucker'
                                                    : item.ayuda}
                                            </small>
                                        </span>
                                    </button>
                                ))}
                            </div>

                            <CapColorStudio
                                zona={zona}
                                valor={colores[zona]}
                                onChange={actualizarZona}
                                onAplicarToda={aplicarAToda}
                                metal={metal}
                                onMetal={setMetal}
                                sticker={sticker}
                                onSticker={setSticker}
                                mostrarSticker={estilo === 'hiphop' && zona !== 'malla'}
                            />
                        </section>

                        <section className="capx-block capx-logo-block">
                            <div className="capx-block-head">
                                <span className="capx-step"><ImagePlus size={14} /></span>
                                <div>
                                    <h2>Tu logo en la gorra</h2>
                                    <small>Se proyecta en el panel frontal antes de cotizar. PNG o SVG, máx. 2 MB.</small>
                                </div>
                            </div>
                            <label className="capx-logo-upload">
                                <input
                                    type="file"
                                    accept="image/png,image/svg+xml,.svg"
                                    onChange={evento => void subirLogo(evento)}
                                    disabled={procesandoLogo}
                                    aria-label="Subir logo para la gorra"
                                />
                                <ImagePlus size={15} />
                                {procesandoLogo ? 'Procesando…' : (logo ? 'Cambiar logo' : 'Subir logo')}
                            </label>
                            {logo ? (
                                <div className="capx-logo-controls">
                                    <img src={logo.src} alt="Logo aplicado" />
                                    <div className="capx-logo-scale">
                                        <label htmlFor="capx-logo-escala">Escala · {Math.round(logo.escala * 100)}%</label>
                                        <input
                                            id="capx-logo-escala"
                                            type="range"
                                            min={50}
                                            max={120}
                                            step={5}
                                            value={Math.round(logo.escala * 100)}
                                            onChange={evento => cambiarEscalaLogo(Number(evento.target.value) / 100)}
                                        />
                                    </div>
                                    <button type="button" className="capx-logo-remove" onClick={quitarLogo}>
                                        <Trash2 size={14} /> Quitar logo
                                    </button>
                                </div>
                            ) : null}
                        </section>

                        <section className="capx-block">
                            <div className="capx-block-head">
                                <span className="capx-step">3</span>
                                <div>
                                    <h2>Acabado del material</h2>
                                    <small>Define el brillo y la textura de la tela.</small>
                                </div>
                            </div>
                            <div className="capx-finish" role="radiogroup" aria-label="Acabado del material">
                                {ACABADOS.map(opcion => (
                                    <button
                                        key={opcion.id}
                                        type="button"
                                        role="radio"
                                        aria-checked={acabado === opcion.id}
                                        className={`capx-finish-card ${acabado === opcion.id ? 'activo' : ''}`}
                                        onClick={() => setAcabado(opcion.id)}
                                        title={opcion.descripcion}
                                    >
                                        <span className={`capx-finish-swatch ${opcion.id}`} aria-hidden="true" />
                                        <span>
                                            <strong>{opcion.nombre}</strong>
                                            <small>{opcion.descripcion}</small>
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </section>
                    </div>

                    <div className="capx-footer">
                        <div className="capx-qty-row">
                            <div>
                                <span className="capx-mini-label">Cantidad</span>
                                <small>Mínimo mayorista: {MINIMO} unidades</small>
                            </div>
                            <div className="capx-qty">
                                <button
                                    type="button"
                                    onClick={() => ajustarCantidad(-1)}
                                    disabled={cantidad <= MINIMO}
                                    aria-label="Quitar una gorra"
                                >
                                    <Minus size={15} />
                                </button>
                                <input
                                    type="number"
                                    min={MINIMO}
                                    max={MAXIMO}
                                    value={cantidad}
                                    onChange={evento => {
                                        const valor = Math.round(Number(evento.target.value) || MINIMO);
                                        setCantidad(Math.min(MAXIMO, Math.max(MINIMO, valor)));
                                    }}
                                    aria-label="Cantidad de gorras"
                                />
                                <button
                                    type="button"
                                    onClick={() => ajustarCantidad(1)}
                                    disabled={cantidad >= MAXIMO}
                                    aria-label="Agregar una gorra"
                                >
                                    <Plus size={15} />
                                </button>
                            </div>
                        </div>

                        <div className="capx-qty-quick" role="group" aria-label="Cantidades sugeridas">
                            {CANTIDADES.map(opcion => (
                                <button
                                    key={opcion}
                                    type="button"
                                    className={cantidad === opcion ? 'activo' : ''}
                                    onClick={() => setCantidad(opcion)}
                                >
                                    {opcion}
                                </button>
                            ))}
                        </div>

                        <div className="capx-summary" aria-label="Resumen de colores">
                            {ZONAS.map(item => (
                                <span key={item.id} className="capx-summary-chip">
                                    <i style={estiloDeMuestra(colores[item.id])} aria-hidden="true" />
                                    {item.nombre}
                                </span>
                            ))}
                        </div>

                        {mensaje ? (
                            <p className={`capx-message ${error ? 'is-error' : ''}`} role="status">
                                {mensaje}
                            </p>
                        ) : null}

                        <button
                            type="button"
                            className="admin-primary-action capx-cta"
                            onClick={() => void guardar()}
                            disabled={enviando}
                        >
                            <Check size={17} />
                            {enviando ? 'Enviando solicitud…' : 'Guardar diseño y cotizar'}
                        </button>

                        <p className="capx-footer-note">
                            {guardado ? (
                                <>
                                    Diseño <strong>{guardado}</strong> guardado. Puedes ajustar y volver a
                                    cotizar.
                                </>
                            ) : (
                                'Te responderemos con precio unitario y tiempos de producción.'
                            )}
                        </p>
                    </div>
                </aside>
            </div>
        </main>
    );
}

function estiloDeMuestra(zona: ZoneColors[CapZone]): { background: string } {
    return {
        background: zona.modo === 'solido' ? zona.color : fondoDegradado(zona.degradado),
    };
}
