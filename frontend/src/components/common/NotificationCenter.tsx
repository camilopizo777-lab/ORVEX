import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
    AlertTriangle, Bell, BellOff, Check, CheckCheck, CreditCard, FileText,
    Landmark, Package, Search, ShoppingBag, Trash2, Truck, Wallet, X,
} from 'lucide-react';
import { apiFetch } from '../../services/api';

export interface NotificacionCentro {
    id: number;
    category: string;
    icon: string;
    type: string;
    title: string;
    body: string;
    summary: string;
    reference_code: string | null;
    action_url?: string | null;
    target_module?: string | null;
    is_read: boolean;
    read_at: string | null;
    created_at: string;
    time_ago: string;
}

interface Props {
    open: boolean;
    notificaciones: NotificacionCentro[];
    unreadCount: number;
    readCount: number;
    onClose: () => void;
    onChange: (notificaciones: NotificacionCentro[], unread: number, read: number) => void;
    onNavigate?: (modulo: string, notificacion?: NotificacionCentro) => void;
}

type Filtro = 'todas' | 'no-leidas' | 'leidas';

const ICONOS: Record<string, ReactNode> = {
    'shopping-bag': <ShoppingBag size={17} />,
    'credit-card': <CreditCard size={17} />,
    truck: <Truck size={17} />,
    'file-text': <FileText size={17} />,
    landmark: <Landmark size={17} />,
    wallet: <Wallet size={17} />,
    'alert-triangle': <AlertTriangle size={17} />,
    bell: <Bell size={17} />,
    package: <Package size={17} />,
};

/** Centro de notificaciones unificado para todos los roles. Marcar leída NUNCA borra. */
export function NotificationCenter({
    open, notificaciones, unreadCount, readCount, onClose, onChange, onNavigate,
}: Props): ReactNode {
    const [filtro, setFiltro] = useState<Filtro>('todas');
    const [busqueda, setBusqueda] = useState('');
    const [procesando, setProcesando] = useState(false);

    useEffect(() => {
        if (!open) return;
        const cerrarFuera = (event: MouseEvent) => {
        if (event.target instanceof Element && !event.target.closest('.notification-center, .header-notification-wrap')) onClose();
        };
        const cerrarEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
        document.addEventListener('mousedown', cerrarFuera);
        document.addEventListener('keydown', cerrarEscape);
        return () => {
            document.removeEventListener('mousedown', cerrarFuera);
            document.removeEventListener('keydown', cerrarEscape);
        };
    }, [open, onClose]);

    const visibles = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        return notificaciones.filter(n => {
            if (filtro === 'no-leidas' && n.is_read) return false;
            if (filtro === 'leidas' && ! n.is_read) return false;
            return ! q || `${n.title} ${n.summary} ${n.reference_code ?? ''} ${n.type}`.toLowerCase().includes(q);
        });
    }, [notificaciones, filtro, busqueda]);

    if (! open) return null;

    const aplicarRespuesta = async (respuesta: Response): Promise<boolean> => {
        if (! respuesta.ok) return false;
        const datos = await respuesta.json();
        const lista: NotificacionCentro[] = datos.notifications ?? notificaciones.map(n => ({
            ...n,
            is_read: true,
            read_at: n.read_at ?? new Date().toISOString(),
        }));
        onChange(lista, Number(datos.unread_count ?? 0), Number(datos.read_count ?? readCount));
        return true;
    };

    const marcarUna = async (n: NotificacionCentro): Promise<void> => {
        if (n.is_read) {
            if (n.target_module) onNavigate?.(n.target_module, n);
            onClose();
            return;
        }
        setProcesando(true);
        try {
            const respuesta = await apiFetch(`/api/notifications/${n.id}/read`, {
                method: 'PATCH', headers: { Accept: 'application/json' },
            });
            const actualizada = await aplicarRespuesta(respuesta);
            if (!actualizada) return;
            onClose();
            if (n.target_module) onNavigate?.(n.target_module, n);
        } finally {
            setProcesando(false);
        }
    };

    const marcarTodas = async (): Promise<void> => {
        setProcesando(true);
        try {
            await aplicarRespuesta(await apiFetch('/api/notifications/read-all', {
                method: 'PATCH', headers: { Accept: 'application/json' },
            }));
        } finally {
            setProcesando(false);
        }
    };

    const vaciarLeidas = async (): Promise<void> => {
        setProcesando(true);
        try {
            const respuesta = await apiFetch('/api/notifications/purge-read', {
                method: 'DELETE', headers: { Accept: 'application/json' },
            });
            if (respuesta.ok) {
                const datos = await respuesta.json();
                onChange(
                    notificaciones.filter(n => ! n.is_read),
                    Number(datos.unread_count ?? unreadCount), 0,
                );
            }
        } finally {
            setProcesando(false);
        }
    };

    return (
        <div className="notification-center" role="dialog" aria-modal="false" aria-label="Notificaciones">
            <header className="nc-header">
                <div className="nc-title">
                    <Bell size={18} />
                    <strong>Notificaciones</strong>
                    {unreadCount > 0 && <span className="nc-badge">{unreadCount}</span>}
                </div>
                <button type="button" className="nc-close" onClick={onClose} aria-label="Cerrar notificaciones"><X size={17} /></button>
            </header>

            <div className="nc-actions">
                <button type="button" disabled={procesando || unreadCount === 0} onClick={() => void marcarTodas()}>
                    <CheckCheck size={14} /> Marcar todas como leídas
                </button>
                <button type="button" className="nc-purge" disabled={procesando || readCount === 0} onClick={() => void vaciarLeidas()}>
                    <Trash2 size={14} /> Vaciar leídas ({readCount})
                </button>
            </div>

            <div className="nc-controls">
                <label className="nc-search">
                    <Search size={15} />
                    <input
                        value={busqueda}
                        onChange={e => setBusqueda(e.target.value)}
                        placeholder="Buscar por pedido, guía o evento..."
                        aria-label="Buscar notificaciones"
                    />
                </label>
                <div className="nc-tabs" role="tablist">
                    {([['todas', 'Todas'], ['no-leidas', 'No leídas'], ['leidas', 'Leídas']] as const).map(([clave, etiqueta]) => (
                        <button
                            type="button" role="tab" key={clave}
                            className={filtro === clave ? 'activa' : ''}
                            onClick={() => setFiltro(clave)}
                        >
                            {etiqueta}
                        </button>
                    ))}
                </div>
            </div>

            <div className="nc-list">
                {visibles.length === 0 ? (
                    <div className="nc-empty">
                        <BellOff size={28} />
                        <strong>Estás al día</strong>
                        <span>{busqueda ? 'No hay notificaciones que coincidan con la búsqueda.' : 'No tienes notificaciones pendientes en esta vista.'}</span>
                    </div>
                ) : visibles.map(n => (
                    <button
                        type="button"
                        key={n.id}
                        className={`nc-item${n.is_read ? ' is-read' : ''}`}
                        onClick={() => void marcarUna(n)}
                        disabled={procesando}
                    >
                        <span className={`nc-icon cat-${n.category}`}>{ICONOS[n.icon] ?? <Bell size={16} />}</span>
                        <span className="nc-body">
                            <span className="nc-row">
                                <strong>{n.title}</strong>
                                <small>{n.time_ago}</small>
                            </span>
                            <small className="nc-summary">
                                {n.reference_code && <code>{n.reference_code}</code>}
                                {n.reference_code ? ' · ' : ''}{n.summary}
                            </small>
                        </span>
                        {n.is_read ? <Check size={14} className="nc-check" /> : <span className="nc-dot" aria-label="No leída" />}
                    </button>
                ))}
            </div>
        </div>
    );
}
