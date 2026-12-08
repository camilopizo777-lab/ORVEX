import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Check, KeyRound, ShieldCheck, UserRound } from 'lucide-react';
import { apiFetch } from '../../services/api';

interface Perfil {
    name: string;
    email: string;
    phone: string | null;
}

/** Mi Perfil y Seguridad: datos personales + cambio de contraseña validado. */
export function ProfileSecurityPanel(): ReactNode {
    const [perfil, setPerfil] = useState<Perfil | null>(null);
    const [mensaje, setMensaje] = useState('');
    const [clave, setClave] = useState({ current_password: '', password: '', password_confirmation: '' });
    const [cambiando, setCambiando] = useState(false);

    useEffect(() => {
        apiFetch('/api/profile', { headers: { Accept: 'application/json' } })
            .then(async r => r.ok ? r.json() : null)
            .then(datos => { if (datos) setPerfil({ name: datos.name, email: datos.email, phone: datos.phone }); })
            .catch(() => setMensaje('No fue posible cargar tu perfil.'));
    }, []);

    const guardar = async (evento: FormEvent): Promise<void> => {
        evento.preventDefault();
        if (!perfil) return;
        setMensaje('');
        try {
            const r = await apiFetch('/api/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ ...perfil, address: '', city: '', region: '', postal_code: '' }),
            });
            const datos = await r.json();
            setMensaje(r.ok ? 'Datos personales actualizados.' : (datos.message ?? 'No se pudo guardar.'));
        } catch {
            setMensaje('No se pudo guardar.');
        }
    };

    const cambiarClave = async (evento: FormEvent): Promise<void> => {
        evento.preventDefault();
        setMensaje('');
        if (clave.password.length < 12) {
            setMensaje('La nueva contraseña debe tener al menos 12 caracteres.');
            return;
        }
        if (clave.password !== clave.password_confirmation) {
            setMensaje('La confirmación no coincide.');
            return;
        }
        setCambiando(true);
        try {
            const r = await apiFetch('/api/auth/change-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(clave),
            });
            const datos = await r.json();
            setMensaje(r.ok ? 'Contraseña actualizada correctamente.' : (datos.message ?? 'No se pudo cambiar la contraseña.'));
            if (r.ok) setClave({ current_password: '', password: '', password_confirmation: '' });
        } catch {
            setMensaje('No se pudo cambiar la contraseña.');
        } finally {
            setCambiando(false);
        }
    };

    return (
        <section className="profile-security">
            <header>
                <span className="admin-eyebrow">MI PERFIL Y SEGURIDAD</span>
                <h2>Tus datos y acceso</h2>
            </header>
            {mensaje && <p className="customer-toast" role="status"><Check size={15} /> {mensaje}</p>}
            <div className="profile-security-grid">
                <form className="ps-card" onSubmit={evento => void guardar(evento)}>
                    <h3><UserRound size={17} /> Datos personales</h3>
                    {perfil ? (
                        <>
                            <label>Nombre completo<input required value={perfil.name} onChange={e => setPerfil({ ...perfil, name: e.target.value })} /></label>
                            <label>Correo electrónico<input readOnly value={perfil.email} /></label>
                            <label>Teléfono<input type="tel" value={perfil.phone ?? ''} onChange={e => setPerfil({ ...perfil, phone: e.target.value })} /></label>
                            <button type="submit" className="admin-primary-action">Guardar cambios</button>
                        </>
                    ) : <p className="admin-status-message">Cargando tu perfil…</p>}
                </form>
                <form className="ps-card" onSubmit={evento => void cambiarClave(evento)}>
                    <h3><KeyRound size={17} /> Cambiar contraseña</h3>
                    <label>Contraseña actual<input type="password" required value={clave.current_password} onChange={e => setClave({ ...clave, current_password: e.target.value })} /></label>
                    <label>Nueva contraseña<input type="password" required minLength={12} value={clave.password} onChange={e => setClave({ ...clave, password: e.target.value })} /></label>
                    <label>Confirmar nueva contraseña<input type="password" required minLength={12} value={clave.password_confirmation} onChange={e => setClave({ ...clave, password_confirmation: e.target.value })} /></label>
                    <button type="submit" className="admin-primary-action" disabled={cambiando}>{cambiando ? 'Actualizando…' : 'Actualizar contraseña'}</button>
                    <p className="ps-hint"><ShieldCheck size={14} /> Mínimo 12 caracteres. Al cambiarla se cierran tus otras sesiones.</p>
                </form>
            </div>
        </section>
    );
}
