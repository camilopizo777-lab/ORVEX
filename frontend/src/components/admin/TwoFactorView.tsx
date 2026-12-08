import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { StatusBadge } from '../common/StatusBadge';
import { apiFetch } from '../../services/api';

interface SetupData {
    secret: string;
    url: string;
    qr: string;
    message: string;
}

export function TwoFactorView({ onToast }: { onToast: (mensaje: string) => void }) {
    const [enabled, setEnabled] = useState(false);
    const [pendiente, setPendiente] = useState(false);
    const [setup, setSetup] = useState<SetupData | null>(null);
    const [codigo, setCodigo] = useState('');
    const [password, setPassword] = useState('');
    const [codes, setCodes] = useState<string[]>([]);
    const [cargando, setCargando] = useState(true);
    const [copiado, setCopiado] = useState(false);

    const copiarSecreto = async () => {
        if (!setup?.secret) return;
        try {
            await navigator.clipboard.writeText(setup.secret);
            setCopiado(true);
            window.setTimeout(() => setCopiado(false), 1800);
        } catch {
            onToast('No se pudo copiar. Selecciona el código manualmente.');
        }
    };

    const cargarEstado = () => {
        setCargando(true);
        apiFetch('/api/auth/2fa/status', { headers: { Accept: 'application/json' } })
            .then(async r => { if (r.ok) { const j = await r.json(); setEnabled(j.enabled); setPendiente(j.pendiente); } })
            .catch(() => onToast('No fue posible consultar el estado de la verificación.'))
            .finally(() => setCargando(false));
    };

    useEffect(() => { cargarEstado(); }, []);

    const comenzar = async () => {
        const r = await apiFetch('/api/auth/2fa/setup', { method: 'POST', headers: { Accept: 'application/json' } });
        const j = await r.json();
        if (!r.ok) { onToast(j.message || 'No fue posible iniciar la configuración.'); return; }
        setSetup(j);
        setPendiente(true);
    };

    const confirmar = async () => {
        const r = await apiFetch('/api/auth/2fa/confirm', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ code: codigo }),
        });
        const j = await r.json();
        if (!r.ok) { onToast(j.message || 'Código incorrecto.'); return; }
        setEnabled(true);
        setPendiente(false);
        setSetup(null);
        setCodes(j.recovery_codes || []);
        onToast(j.message);
    };

    const desactivar = async () => {
        const r = await apiFetch('/api/auth/2fa/disable', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ password }),
        });
        const j = await r.json();
        if (!r.ok) { onToast(j.message || 'No fue posible desactivar.'); return; }
        setEnabled(false);
        setPassword('');
        onToast(j.message);
    };

    return (
        <section id="admin-section-2fa" className="admin-panel-section">
            <div className="admin-section-heading">
                <div>
                    <span className="admin-eyebrow">SEGURIDAD</span>
                    <h2>Verificación en dos pasos</h2>
                    <p className="admin-section-description">Protege tu cuenta administradora con un código temporal de 6 dígitos.</p>
                </div>
                <StatusBadge
                    texto={cargando ? 'Consultando…' : enabled ? 'Activada' : 'Desactivada'}
                    tono={enabled ? 'verde' : 'dorado'}
                />
            </div>

            {!enabled && (!pendiente || !setup) ? (
                <button type="button" className="admin-primary-action" onClick={() => void comenzar()}>
                    <Check size={15} aria-hidden="true" /> Activar 2FA
                </button>
            ) : null}

            {pendiente && setup ? (
                <div className="twofa-setup">
                    <div className="twofa-qr"><img src={setup.qr} alt="Código QR para autenticador" /></div>
                    <div className="twofa-steps">
                        <p>1. Escanea el QR con Google Authenticator, Authy o Microsoft Authenticator.</p>
                        <p>2. Si no puedes escanear, copia esta clave secreta:</p>
                        <div className="twofa-secret">
                            <code aria-label="Clave secreta TOTP">{setup.secret}</code>
                            <button type="button" onClick={() => void copiarSecreto()} aria-label="Copiar clave secreta">
                                {copiado ? <Check size={14} /> : <Copy size={14} />}
                                {copiado ? 'Copiado' : 'Copiar'}
                            </button>
                        </div>
                        <label>Código de 6 dígitos
                            <input type="text" inputMode="numeric" maxLength={6} value={codigo} onChange={e => setCodigo(e.target.value.replace(/\D/g, ''))} />
                        </label>
                        <button type="button" className="admin-primary-action" onClick={() => void confirmar()} disabled={codigo.length !== 6}>Confirmar código</button>
                    </div>
                </div>
            ) : null}

            {codes.length > 0 ? (
                <div className="twofa-codes">
                    <h3>Códigos de recuperación</h3>
                    <p>Guárdalos en un lugar seguro. Cada uno sirve una sola vez.</p>
                    <div>{codes.map(c => <code key={c}>{c}</code>)}</div>
                </div>
            ) : null}

            {enabled && !pendiente ? (
                <div className="twofa-disable">
                    <label>Contraseña actual
                        <input type="password" value={password} onChange={e => setPassword(e.target.value)} />
                    </label>
                    <button type="button" className="admin-secondary-action" onClick={() => void desactivar()} disabled={!password}>Desactivar verificación</button>
                </div>
            ) : null}
        </section>
    );
}
