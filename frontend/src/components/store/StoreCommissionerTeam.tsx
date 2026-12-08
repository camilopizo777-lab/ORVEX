import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { apiFetch } from '../../services/api';

interface CommissionerInvite {
    id: number;
    name: string | null;
    email: string;
    commission_rate: number;
    referral_code: string;
    referral_url: string;
    status: 'pending' | 'active' | 'revoked';
}

export function StoreCommissionerTeam() {
    const [items, setItems] = useState<CommissionerInvite[]>([]);
    const [email, setEmail] = useState('');
    const [documentId, setDocumentId] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const response = await apiFetch('/api/stores/mine/commissioners', { headers: { Accept: 'application/json' } });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'No se pudo consultar el equipo.');
            setItems(data.commissioners ?? []);
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'No se pudo consultar el equipo.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { void load(); }, [load]);

    const activos = useMemo(() => items.filter(item => item.status === 'active'), [items]);
    const pendientes = useMemo(() => items.filter(item => item.status === 'pending'), [items]);

    const assign = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (activos.length > 0) {
            setError('Esta tienda ya tiene un comisionista activo. Revoca la asignación actual antes de reemplazarlo.');
            return;
        }
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const response = await apiFetch('/api/stores/mine/commissioner', {
                method: 'POST',
                headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, document_id: documentId }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'No fue posible asignar al comisionista.');
            setEmail('');
            setDocumentId('');
            setMessage(data.message || 'Comisionista asignado.');
            await load();
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'No fue posible asignar al comisionista.');
        } finally {
            setSaving(false);
        }
    };

    const revoke = async (item: CommissionerInvite) => {
        setError('');
        setMessage('');
        try {
            const response = await apiFetch(`/api/stores/mine/commissioners/${item.id}`, {
                method: 'DELETE',
                headers: { Accept: 'application/json' },
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'No se pudo revocar el acceso.');
            setMessage(data.message || 'Acceso revocado.');
            await load();
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'No se pudo revocar el acceso.');
        }
    };

    const copyLink = async (item: CommissionerInvite) => {
        try {
            await navigator.clipboard.writeText(new URL(item.referral_url, window.location.origin).toString());
            setMessage('Enlace de referido copiado.');
        } catch {
            setError('No fue posible copiar el enlace en este navegador.');
        }
    };

    return (
        <section className="store-owner-section">
            <div className="admin-section-heading">
                <div><span className="admin-eyebrow">COMISIÓN FIJA · 5%</span><h2>Comisionista de mi Tienda</h2></div>
            </div>
            <div className="admin-kpi-grid">
                <div className="admin-kpi-card"><span>Comisionista activo</span><b>{activos.length ? '1' : '0'}</b></div>
                <div className="admin-kpi-card"><span>Invitaciones pendientes</span><b>{pendientes.length}</b></div>
                <div className="admin-kpi-card"><span>Comisión fija</span><b>5.00%</b></div>
            </div>
            <form className="store-commissioner-card" onSubmit={event => void assign(event)}>
                <label>Correo electrónico del comisionista<input type="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="persona@correo.com" autoComplete="off" /></label>
                <label>Cédula de ciudadanía<input required maxLength={80} value={documentId} onChange={event => setDocumentId(event.target.value)} placeholder="Número de cédula" /></label>
                <p>Le enviaremos un correo confirmando que su cuenta fue <strong>verificada como comisionista</strong> con un botón que lo lleva directamente a esta tienda, la única donde puede operar (comisión fija 5%).</p>
                <button className="admin-primary-action" type="submit" disabled={saving || activos.length > 0}>{saving ? 'Asignando…' : 'Asignar comisionista'}</button>
            </form>
            {activos.length > 0 && <p className="admin-status-message">Ya hay un comisionista activo. Revócalo para asignar un reemplazo.</p>}
            {message && <p className="admin-status-message" role="status">{message}</p>}
            {error && <p className="admin-status-message" role="alert">{error}</p>}
            {loading ? <p role="status">Cargando equipo…</p> : items.length === 0 ? <p>Aún no hay comisionistas asignados para esta tienda.</p> : (
                <div className="store-owner-product-list">
                    {items.map(item => (
                        <article className="store-owner-product" key={item.id}>
                            <span className="store-commissioner-avatar" aria-hidden="true">{(item.name || item.email).slice(0, 2).toUpperCase()}</span>
                            <div><strong>{item.name || item.email}</strong><span>{item.email} · {item.commission_rate}% · {item.status === 'active' ? 'Activo' : item.status === 'pending' ? 'Pendiente' : 'Revocado'}</span></div>
                            {item.status === 'active' && <button type="button" className="admin-secondary-action" onClick={() => void copyLink(item)}>Copiar enlace</button>}
                            {item.status !== 'revoked' && <button type="button" className="admin-secondary-action" onClick={() => void revoke(item)}>Revocar</button>}
                        </article>
                    ))}
                </div>
            )}
        </section>
    );
}
