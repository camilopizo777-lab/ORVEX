import { useEffect, useState, type FormEvent } from 'react';
import { Camera, CheckCircle2, MapPinned, Save, UserRound } from 'lucide-react';
import { apiFetch, mensajeDeError } from '../../services/api';

export interface CustomerProfile {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    country: string;
    photo_path: string | null;
    photo_url: string | null;
    address: string | null;
    city: string | null;
    region: string | null;
    postal_code: string | null;
}

/** Perfil del cliente ordinario, diligenciado después de iniciar sesión. */
export function CustomerProfilePanel() {
    const [perfil, setPerfil] = useState<CustomerProfile | null>(null);
    const [mensaje, setMensaje] = useState('');
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        apiFetch('/api/profile', { headers: { Accept: 'application/json' } })
            .then(async r => r.ok ? r.json() : null)
            .then(datos => { if (datos) setPerfil(datos); })
            .catch(() => setMensaje('No fue posible cargar tu perfil.'));
    }, []);

    const campo = (clave: keyof CustomerProfile, valor: string) => {
        setPerfil(actual => actual ? { ...actual, [clave]: valor } : actual);
    };

    const guardar = async (evento: FormEvent) => {
        evento.preventDefault();
        if (!perfil) return;
        setGuardando(true);
        setMensaje('');
        try {
            const respuesta = await apiFetch('/api/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(perfil),
            });
            const datos = await respuesta.json();
            if (!respuesta.ok) throw new Error(datos.message ?? 'No se pudo guardar.');
            setPerfil(datos.profile);
            setMensaje('Perfil actualizado correctamente.');
        } catch (error) {
            setMensaje(mensajeDeError(error, 'No se pudo guardar el perfil.'));
        } finally {
            setGuardando(false);
        }
    };

    const subirFoto = async (archivo: File) => {
        const cuerpo = new FormData();
        cuerpo.append('photo', archivo);
        setMensaje('');
        try {
            const respuesta = await apiFetch('/api/profile/photo', {
                method: 'POST',
                headers: { Accept: 'application/json' },
                body: cuerpo,
            });
            const datos = await respuesta.json();
            if (!respuesta.ok) throw new Error(datos.message ?? 'No se pudo subir la foto.');
            setPerfil(datos.profile);
            setMensaje('Foto de perfil actualizada.');
        } catch (error) {
            setMensaje(mensajeDeError(error, 'No se pudo subir la foto.'));
        }
    };

    if (!perfil) return <p className="admin-status-message" role="status">Cargando tu perfil…</p>;

    return (
        <section className="customer-profile-panel" aria-label="Mi perfil">
            <header>
                <span className="admin-eyebrow">MI PERFIL</span>
                <h2>Tus datos personales</h2>
                <p>Completa tu información para que ORVEX sepa dónde entregar tus compras.</p>
            </header>

            {mensaje ? <p className="customer-toast" role="status"><CheckCircle2 size={15} /> {mensaje}</p> : null}

            <form onSubmit={guardar}>
                <div className="customer-profile-photo">
                    <span className="customer-profile-avatar">
                        {perfil.photo_url ? <img src={perfil.photo_url} alt="Tu foto de perfil" /> : <UserRound size={30} />}
                    </span>
                    <label>
                        <Camera size={15} /> Cambiar foto
                        <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={event => {
                            const archivo = event.target.files?.[0];
                            if (archivo) void subirFoto(archivo);
                            event.target.value = '';
                        }} />
                    </label>
                </div>

                <div className="customer-profile-grid">
                    <label>Nombre completo
                        <input value={perfil.name} onChange={e => campo('name', e.target.value)} required maxLength={255} />
                    </label>
                    <label>Correo electrónico
                        <input value={perfil.email} readOnly />
                    </label>
                    <label>Teléfono
                        <input value={perfil.phone ?? ''} onChange={e => campo('phone', e.target.value)} maxLength={40} placeholder="3001234567" />
                    </label>
                    <label>País
                        <input value={perfil.country} readOnly />
                    </label>
                    <label className="customer-profile-wide">Dirección
                        <input value={perfil.address ?? ''} onChange={e => campo('address', e.target.value)} maxLength={255} placeholder="Calle 1 # 2-3" />
                    </label>
                    <label>Ciudad
                        <input value={perfil.city ?? ''} onChange={e => campo('city', e.target.value)} maxLength={120} placeholder="Bogotá" />
                    </label>
                    <label>Departamento / región
                        <input value={perfil.region ?? ''} onChange={e => campo('region', e.target.value)} maxLength={120} />
                    </label>
                    <label>Código postal
                        <input value={perfil.postal_code ?? ''} onChange={e => campo('postal_code', e.target.value)} maxLength={30} />
                    </label>
                </div>

                <button type="submit" className="admin-primary-action" disabled={guardando}>
                    <Save size={15} /> {guardando ? 'Guardando…' : 'Guardar dirección'}
                </button>
            </form>

            <p className="customer-profile-hint"><MapPinned size={14} /> Esta dirección se usará para seguir tu pedido hasta la puerta de tu casa.</p>
        </section>
    );
}
