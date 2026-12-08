import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle } from 'lucide-react';
import { modalVariants, overlayVariants } from '../../motion';

interface OpcionesConfirmacion {
    titulo: string;
    mensaje: string;
    confirmLabel?: string;
    cancelLabel?: string;
   /** Requiere texto: reemplaza a window.prompt (motivos de rechazo/observaciones). */
    requireInput?: boolean;
    inputPlaceholder?: string;
    inputLabel?: string;
    valorInicial?: string;
    peligroso?: boolean;
    /** Diálogo informativo: oculta "Cancelar" (reemplazo de alert()). */
    soloAceptar?: boolean;
}

type Resolucion = string | boolean;

interface ConfirmState extends OpcionesConfirmacion {
    resolve: (valor: Resolucion) => void;
}

const ConfirmContext = createContext<((opciones: OpcionesConfirmacion) => Promise<Resolucion>) | null>(null);

/** Reemplazo accesible de alert(), confirm() y prompt() dentro del design system ORVEX. */
export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
    const [estado, setEstado] = useState<ConfirmState | null>(null);
    const [texto, setTexto] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);
    const botonCancelarRef = useRef<HTMLButtonElement>(null);

    const confirmar = useCallback((opciones: OpcionesConfirmacion): Promise<Resolucion> => {
        return new Promise(resolve => {
            setTexto(opciones.valorInicial ?? '');
            setEstado({ ...opciones, resolve });
        });
    }, []);

    const cerrar = useCallback((valor: Resolucion) => {
        estado?.resolve(valor);
        setEstado(null);
        setTexto('');
    }, [estado]);

    useEffect(() => {
        if (!estado) return;
        const anterior = document.activeElement as HTMLElement | null;
        const temporizador = window.setTimeout(() => {
            if (estado.requireInput) inputRef.current?.focus();
            else if (estado.soloAceptar) document.querySelector<HTMLElement>('[data-confirm-aceptar]')?.focus();
            else botonCancelarRef.current?.focus();
        }, 40);
        const onKeyDown = (evento: KeyboardEvent) => {
            if (evento.key === 'Escape') {
                evento.preventDefault();
                cerrar(false);
                return;
            }
            if (evento.key !== 'Tab') return;
            // Focus trap mínimo: el diálogo solo tiene input + 2 botones.
            const foco = document.querySelectorAll<HTMLElement>('[data-confirm-focusable]');
            if (!foco.length) return;
            const primero = foco[0];
            const ultimo = foco[foco.length - 1];
            if (evento.shiftKey && document.activeElement === primero) {
                evento.preventDefault();
                ultimo.focus();
            } else if (!evento.shiftKey && document.activeElement === ultimo) {
                evento.preventDefault();
                primero.focus();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => {
            window.clearTimeout(temporizador);
            document.removeEventListener('keydown', onKeyDown);
            anterior?.focus?.();
        };
    }, [estado, cerrar]);

    const confirmarAccion = () => {
        if (estado?.requireInput && !texto.trim()) {
            inputRef.current?.focus();
            return;
        }
        cerrar(estado?.requireInput ? texto.trim() : true);
    };

    return (
        <ConfirmContext.Provider value={confirmar}>
            {children}
            <AnimatePresence>
                {estado ? (
                    <motion.div
                        className="orvex-confirm-backdrop"
                        variants={overlayVariants}
                        initial="hidden"
                        animate="visible"
                        exit="exit"
                        onMouseDown={evento => { if (evento.target === evento.currentTarget) cerrar(false); }}
                    >
                        <motion.div
                            className="orvex-confirm-box"
                            role="alertdialog"
                            aria-modal="true"
                            aria-labelledby="orvex-confirm-titulo"
                            aria-describedby="orvex-confirm-mensaje"
                            variants={modalVariants}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                        >
                            <span className={`orvex-confirm-icono${estado.peligroso ? ' es-peligroso' : ''}${estado.soloAceptar ? ' es-info' : ''}`}>
                                <AlertTriangle size={20} aria-hidden="true" />
                            </span>
                            <h2 id="orvex-confirm-titulo">{estado.titulo}</h2>
                            <p id="orvex-confirm-mensaje">{estado.mensaje}</p>
                            {estado.requireInput ? (
                                <label className="orvex-confirm-campo">
                                    <span>{estado.inputLabel ?? 'Observaciones'}</span>
                                    <input
                                        ref={inputRef}
                                        data-confirm-focusable
                                        type="text"
                                        value={texto}
                                        placeholder={estado.inputPlaceholder ?? 'Escribe aquí…'}
                                        onChange={evento => setTexto(evento.target.value)}
                                        onKeyDown={evento => { if (evento.key === 'Enter') confirmarAccion(); }}
                                    />
                                </label>
                            ) : null}
                            <div className="orvex-confirm-acciones">
                                {!estado.soloAceptar ? (
                                    <button
                                        ref={botonCancelarRef}
                                        type="button"
                                        data-confirm-focusable
                                        className="orvex-confirm-cancelar"
                                        onClick={() => cerrar(false)}
                                    >
                                        {estado.cancelLabel ?? 'Cancelar'}
                                    </button>
                                ) : null}
                                <button
                                    type="button"
                                    data-confirm-focusable
                                    data-confirm-aceptar
                                    className={`orvex-confirm-aceptar${estado.peligroso ? ' es-peligroso' : ''}`}
                                    onClick={confirmarAccion}
                                    disabled={estado.requireInput && !texto.trim()}
                                >
                                    {estado.confirmLabel ?? 'Confirmar'}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                ) : null}
            </AnimatePresence>
        </ConfirmContext.Provider>
    );
}

export function useConfirm(): (opciones: OpcionesConfirmacion) => Promise<Resolucion> {
    const contexto = useContext(ConfirmContext);
    if (!contexto) throw new Error('useConfirm debe usarse dentro de ConfirmDialogProvider.');
    return contexto;
}
