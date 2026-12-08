import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MessageCircle, Send, X } from 'lucide-react';
import { apiFetch } from '../../services/api';

export type ChatRole = 'admin' | 'b2b' | 'b2c' | 'visitante_publico';

export interface AIChatWidgetProps {
    webhookUrl?: string;
    storeName?: string;
    primaryColor?: string;
    whatsappNumber?: string;
    role?: ChatRole;
    userName?: string;
    currentRoute?: string;
}

interface Mensaje {
    id: string;
    autor: 'cliente' | 'asesor';
    texto: string;
}

const CLAVE_SESION = 'orvex_chat_session_id';
const WEBHOOK_OFICIAL = 'https://n8n.proyectoscampus.top/webhook/f40e7ebd-00d4-4648-8e52-c5dc78a6840a/chat';

function obtenerSessionId(): string {
    try {
        const existente = sessionStorage.getItem(CLAVE_SESION);
        if (existente) return existente;
        const nuevo = `orvex_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        sessionStorage.setItem(CLAVE_SESION, nuevo);
        return nuevo;
    } catch {
        return `orvex_${Date.now()}`;
    }
}

function sugerenciasPorContexto(role: ChatRole, storeName: string): string[] {
    const esTiendaBlanca = storeName.trim() !== '' && storeName.trim().toLowerCase() !== 'orvex';
    if (esTiendaBlanca) {
        if (role === 'b2c' || role === 'visitante_publico') {
            return [
                `?Qu? productos puedo comprar en ${storeName}?`,
                `?C?mo hago seguimiento a mi pedido en ${storeName}?`,
                `?Cu?les son los m?todos de pago disponibles en ${storeName}?`,
            ];
        }
        if (role === 'b2b') {
            return [
                `?C?mo gestiono mi inventario en ${storeName}?`,
                `?C?mo comparto el enlace de ${storeName}?`,
                `?C?mo veo pedidos y comisiones de ${storeName}?`,
            ];
        }
        if (role === 'admin') {
            return [
                `?C?mo revisar el rendimiento de ${storeName}?`,
                '?Qu? productos tienen riesgo de quiebre de stock?',
                '?C?mo validar pedidos pendientes hoy?',
            ];
        }
    }

    switch (role) {
        case 'admin':
            return [
                '?Qu? pedidos pendientes debo revisar hoy?',
                'Mu?strame riesgos de quiebre de stock',
                '?C?mo apruebo una solicitud B2B?',
            ];
        case 'b2b':
            return [
                '?C?mo funciona el pedido mayorista B2B?',
                '?C?mo solicito reposici?n a la matriz ORVEX?',
                '?D?nde veo mi cupo y mis pedidos?',
            ];
        case 'b2c':
            return [
                '?C?mo hago seguimiento a mi pedido?',
                '?Qu? m?todos de pago puedo usar?',
                'Quiero personalizar una gorra en 3D',
            ];
        case 'visitante_publico':
        default:
            return [
                '?C?mo funciona el pedido mayorista B2B?',
                'Quiero personalizar gorras en 3D',
                'M?todos de pago por pa?s',
            ];
    }
}

function saludoPorContexto(role: ChatRole, storeName: string, userName: string): string {
    const esTiendaBlanca = storeName.trim() !== '' && storeName.trim().toLowerCase() !== 'orvex';
    const nombre = userName.trim() && userName.trim().toLowerCase() !== 'visitante' ? ` ${userName.trim().split(/\s+/)[0]}` : '';
    if (esTiendaBlanca) {
        return `?Hola${nombre}! Soy el asistente virtual de ${storeName}. ?En qu? puedo ayudarte hoy?`;
    }
    if (role === 'admin') return `?Hola${nombre}! Soy el asistente ORVEX. Puedo ayudarte con operaci?n, inventario y pedidos.`;
    if (role === 'b2b') return `?Hola${nombre}! Soy el asistente ORVEX para clientes mayoristas. ?Qu? necesitas gestionar hoy?`;
    return `?Hola${nombre}! Soy el Asesor Virtual de ORVEX. ?En qu? puedo ayudarte hoy?`;
}

/**
 * Consulta el contexto vivo autorizado del backend. Nunca bloquea el chat:
 * si tarda m?s de 6 s o falla, se omite silenciosamente y n8n responde solo
 * con el `metadata` RBAC habitual.
 */
async function contextoVivo(): Promise<Record<string, unknown> | null> {
    const control = new AbortController();
    const temporizador = window.setTimeout(() => control.abort(), 6000);
    try {
        const respuesta = await apiFetch('/api/ai/context', { signal: control.signal });
        if (!respuesta.ok) return null;
        const datos: unknown = await respuesta.json();
        if (!datos || typeof datos !== 'object' || Array.isArray(datos)) return null;
        const contexto = (datos as Record<string, unknown>).live_context;
        return contexto && typeof contexto === 'object' && !Array.isArray(contexto)
            ? contexto as Record<string, unknown>
            : null;
    } catch {
        return null;
    } finally {
        window.clearTimeout(temporizador);
    }
}

/** Convierte **negritas** en <strong> sin HTML crudo ni dangerouslySetInnerHTML (CSP-safe). */
function resaltarNegritas(texto: string): ReactNode[] {
    return texto.split(/(\*\*[^*]+\*\*)/g).map((parte, indice) => {
        if (parte.startsWith('**') && parte.endsWith('**') && parte.length > 4) {
            return <strong key={indice}>{parte.slice(2, -2)}</strong>;
        }
        return parte;
    });
}

/** Widget oficial ORVEX: conecta con el flujo n8n + DeepSeek del manual t?cnico. */
export function AIChatWidget({
    webhookUrl = import.meta.env.VITE_N8N_CHAT_WEBHOOK_URL || WEBHOOK_OFICIAL,
    storeName = 'ORVEX',
    primaryColor = '#d4af37',
    whatsappNumber,
    role = 'visitante_publico',
    userName = 'Visitante',
    currentRoute = '/',
}: AIChatWidgetProps) {
    const reduceMotion = useReducedMotion() ?? false;
    const [abierto, setAbierto] = useState(false);
    const [mensajes, setMensajes] = useState<Mensaje[]>([]);
    const [entrada, setEntrada] = useState('');
    const [escribiendo, setEscribiendo] = useState(false);
    const [error, setError] = useState('');
    const sessionId = useRef<string>('');
    const finLista = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const sugerencias = useMemo(() => sugerenciasPorContexto(role, storeName), [role, storeName]);
    const saludo = useMemo(() => saludoPorContexto(role, storeName, userName), [role, storeName, userName]);

    useEffect(() => {
        const identidad = `${role}:${userName}:${storeName}`;
        const identidadPrev = sessionStorage.getItem('orvex_chat_identity') ?? '';
        if (identidadPrev !== identidad) {
            sessionStorage.removeItem(CLAVE_SESION);
            sessionStorage.setItem('orvex_chat_identity', identidad);
        }
        sessionId.current = obtenerSessionId();
    }, [role, userName, storeName]);

    useEffect(() => {
        const abrir = () => setAbierto(true);
        window.addEventListener('orvex:open-chat', abrir);
        return () => window.removeEventListener('orvex:open-chat', abrir);
    }, []);

    useEffect(() => {
        if (!abierto) return;
        const alPresionar = (evento: KeyboardEvent) => {
            if (evento.key === 'Escape') setAbierto(false);
        };
        window.addEventListener('keydown', alPresionar);
        const foco = window.setTimeout(() => inputRef.current?.focus(), 120);
        return () => {
            window.removeEventListener('keydown', alPresionar);
            window.clearTimeout(foco);
        };
    }, [abierto]);

    useEffect(() => {
        finLista.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'end' });
    }, [mensajes, escribiendo, reduceMotion]);

    const enviar = async (texto: string) => {
        const mensaje = texto.trim();
        if (!mensaje || escribiendo || !webhookUrl) return;

        setError('');
        setMensajes(actual => [...actual, { id: `c-${Date.now()}`, autor: 'cliente', texto: mensaje }]);
        setEntrada('');
        setEscribiendo(true);

        const liveContext = await contextoVivo();

        try {
            const respuesta = await fetch(webhookUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    action: 'sendMessage',
                    chatInput: mensaje,
                    sessionId: sessionId.current,
                    ...(liveContext ? { live_context: liveContext } : {}),
                    metadata: {
                        role,
                        userName,
                        storeName,
                        currentRoute: window.location.pathname || currentRoute,
                        ...(liveContext ? { live_context: liveContext } : {}),
                    },
                }),
            });
            if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);

            const datos: unknown = await respuesta.json();
            const objeto = Array.isArray(datos)
                ? (datos[0] && typeof datos[0] === 'object' ? datos[0] as Record<string, unknown> : {})
                : (datos && typeof datos === 'object' ? datos as Record<string, unknown> : {});
            const textoRespuesta = objeto.output ?? objeto.text ?? objeto.message ?? objeto.response;
            const contenido = typeof textoRespuesta === 'string' && textoRespuesta.trim()
                ? textoRespuesta.trim()
                : 'Lo siento, no pude generar una respuesta. Intenta de nuevo.';

            setMensajes(actual => [...actual, { id: `a-${Date.now()}`, autor: 'asesor', texto: contenido }]);
        } catch {
            setError('No fue posible contactar al asesor. Intenta nuevamente.');
        } finally {
            setEscribiendo(false);
        }
    };

    const alEnviar = (evento: FormEvent) => {
        evento.preventDefault();
        void enviar(entrada);
    };

    const enlaceWhatsApp = whatsappNumber
        ? `https://wa.me/${whatsappNumber.replace(/\D/g, '')}`
        : null;

    return (
        <div className="ai-chat-widget" style={{ '--ai-primary': primaryColor } as React.CSSProperties}>
            <AnimatePresence>
                {abierto && (
                    <motion.section
                        className="ai-chat-panel"
                        role="dialog"
                        aria-label={`Asesor virtual de ${storeName}`}
                        aria-modal="false"
                        initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={reduceMotion ? undefined : { opacity: 0, y: 12, scale: 0.97 }}
                        transition={reduceMotion ? { duration: 0 } : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    >
                        <header className="ai-chat-header">
                            <div>
                                <span className="ai-chat-kicker">{storeName} ? En l?nea</span>
                                <strong>Asesor Inteligente</strong>
                            </div>
                            <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar chat">
                                <X size={18} />
                            </button>
                        </header>

                        <div className="ai-chat-messages" aria-live="polite" aria-busy={escribiendo}>
                            <div className="ai-chat-bienvenida">{saludo}</div>
                            {mensajes.map(mensaje => (
                                <div key={mensaje.id} className={`ai-chat-burbuja ${mensaje.autor}`}>
                                    {resaltarNegritas(mensaje.texto)}
                                </div>
                            ))}
                            <AnimatePresence initial={false}>
                                {escribiendo && (
                                    <motion.div
                                        className="ai-chat-escribiendo"
                                        role="status"
                                        aria-live="polite"
                                        initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={reduceMotion ? undefined : { opacity: 0, y: 4 }}
                                    >
                                        <span className="ai-chat-thinking-dots" aria-hidden="true">
                                            <motion.span animate={reduceMotion ? undefined : { opacity: [0.3, 1, 0.3] }} transition={reduceMotion ? undefined : { duration: 1, repeat: Infinity, delay: 0 }} />
                                            <motion.span animate={reduceMotion ? undefined : { opacity: [0.3, 1, 0.3] }} transition={reduceMotion ? undefined : { duration: 1, repeat: Infinity, delay: 0.2 }} />
                                            <motion.span animate={reduceMotion ? undefined : { opacity: [0.3, 1, 0.3] }} transition={reduceMotion ? undefined : { duration: 1, repeat: Infinity, delay: 0.4 }} />
                                        </span>
                                        Pensando...
                                    </motion.div>
                                )}
                            </AnimatePresence>
                            {error && <div className="ai-chat-error" role="alert">{error}</div>}
                            <div ref={finLista} />
                        </div>

                        {mensajes.length === 0 && (
                            <div className="ai-chat-sugerencias" aria-label="Sugerencias r?pidas">
                                {sugerencias.map(sugerencia => (
                                    <button key={sugerencia} type="button" onClick={() => void enviar(sugerencia)} disabled={escribiendo}>
                                        {sugerencia}
                                    </button>
                                ))}
                            </div>
                        )}

                        <form className="ai-chat-form" onSubmit={alEnviar}>
                            <input
                                ref={inputRef}
                                value={entrada}
                                onChange={evento => setEntrada(evento.target.value)}
                                placeholder="Escribe tu mensaje..."
                                aria-label="Mensaje para el asesor"
                                maxLength={800}
                                disabled={escribiendo}
                            />
                            <button type="submit" disabled={!entrada.trim() || escribiendo || !webhookUrl} aria-label="Enviar mensaje" aria-busy={escribiendo}>
                                <Send size={16} />
                            </button>
                        </form>
                        {enlaceWhatsApp && (
                            <a className="ai-chat-whatsapp" href={enlaceWhatsApp} target="_blank" rel="noopener noreferrer">
                                ?Prefieres hablar con una persona? Escr?benos por WhatsApp
                            </a>
                        )}
                    </motion.section>
                )}
            </AnimatePresence>

            <motion.button
                type="button"
                className="ai-chat-flotante"
                onClick={() => setAbierto(actual => !actual)}
                aria-label={abierto ? 'Cerrar asesor virtual' : 'Abrir asesor virtual'}
                aria-expanded={abierto}
                aria-haspopup="dialog"
                whileHover={reduceMotion ? undefined : { scale: 1.05 }}
                whileTap={reduceMotion ? undefined : { scale: 0.95 }}
            >
                {abierto ? <X size={22} /> : <MessageCircle size={22} />}
            </motion.button>
        </div>
    );
}
