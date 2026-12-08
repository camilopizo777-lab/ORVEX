import { useEffect, useState, type FormEvent } from 'react';
import { CreditCard, Plus, Trash2 } from 'lucide-react';
import { apiFetch, mensajeDeError } from '../../services/api';

interface TarjetaGuardada {
    id: number;
    label: string;
    brand: string;
    last_four: string;
    expiry_month: number;
    expiry_year: number;
    is_default: boolean;
    masked: string;
}

/** Tarjetas guardadas del cliente ordinario (solo últimos 4 dígitos). */
export function SavedPaymentMethodsPanel() {
    const [tarjetas, setTarjetas] = useState<TarjetaGuardada[]>([]);
    const [mensaje, setMensaje] = useState('');
    const [formulario, setFormulario] = useState({ label: '', brand: 'visa', last_four: '', expiry_month: 12, expiry_year: 2030 });

    const cargar = () => {
        apiFetch('/api/saved-payment-methods', { headers: { Accept: 'application/json' } })
            .then(async r => r.ok ? r.json() : null)
            .then(datos => { if (datos) setTarjetas(datos.payment_methods ?? []); })
            .catch(() => undefined);
    };

    useEffect(() => { cargar(); }, []);

    const guardar = async (evento: FormEvent) => {
        evento.preventDefault();
        setMensaje('');
        try {
            const respuesta = await apiFetch('/api/saved-payment-methods', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(formulario),
            });
            const datos = await respuesta.json();
            if (!respuesta.ok) throw new Error(datos.message ?? 'No se pudo guardar la tarjeta.');
            setMensaje('Tarjeta guardada de forma segura.');
            setFormulario({ label: '', brand: 'visa', last_four: '', expiry_month: 12, expiry_year: 2030 });
            cargar();
        } catch (error) {
            setMensaje(mensajeDeError(error, 'No se pudo guardar la tarjeta.'));
        }
    };

    const eliminar = async (id: number) => {
        const respuesta = await apiFetch(`/api/saved-payment-methods/${id}`, { method: 'DELETE', headers: { Accept: 'application/json' } });
        if (respuesta.ok) cargar();
    };

    return (
        <section className="saved-cards-panel" aria-label="Métodos de pago guardados">
            <header>
                <span className="admin-eyebrow">PAGOS GUARDADOS</span>
                <h2>Tus tarjetas</h2>
                <p>Guarda solo los últimos 4 dígitos para pagar más rápido. Nunca almacenamos datos reales.</p>
            </header>

            {mensaje ? <p className="admin-status-message" role="status">{mensaje}</p> : null}

            {tarjetas.length > 0 ? (
                <ul className="saved-cards-list">
                    {tarjetas.map(tarjeta => (
                        <li key={tarjeta.id}>
                            <span className="saved-card-icon"><CreditCard size={18} /></span>
                            <span className="saved-card-info">
                                <strong>{tarjeta.label}{tarjeta.is_default ? ' · Principal' : ''}</strong>
                                <small>{tarjeta.brand.toUpperCase()} {tarjeta.masked} · exp. {tarjeta.expiry_month}/{tarjeta.expiry_year}</small>
                            </span>
                            <button type="button" onClick={() => void eliminar(tarjeta.id)} aria-label={`Eliminar ${tarjeta.label}`}><Trash2 size={14} /></button>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="saved-cards-empty">Todavía no tienes tarjetas guardadas.</p>
            )}

            <form onSubmit={guardar} className="saved-cards-form">
                <label>Etiqueta<input value={formulario.label} onChange={e => setFormulario({ ...formulario, label: e.target.value })} required maxLength={80} placeholder="Mi Visa" /></label>
                <label>Marca
                    <select value={formulario.brand} onChange={e => setFormulario({ ...formulario, brand: e.target.value })}>
                        <option value="visa">Visa</option>
                        <option value="mastercard">Mastercard</option>
                        <option value="amex">American Express</option>
                        <option value="other">Otra</option>
                    </select>
                </label>
                <label>Últimos 4 dígitos<input value={formulario.last_four} onChange={e => setFormulario({ ...formulario, last_four: e.target.value.replace(/\D/g, '').slice(0, 4) })} required pattern="\d{4}" maxLength={4} placeholder="4242" /></label>
                <label>Vencimiento
                    <span className="saved-cards-expiry">
                        <input type="number" min={1} max={12} value={formulario.expiry_month} onChange={e => setFormulario({ ...formulario, expiry_month: Number(e.target.value) })} />
                        <input type="number" min={2026} max={2100} value={formulario.expiry_year} onChange={e => setFormulario({ ...formulario, expiry_year: Number(e.target.value) })} />
                    </span>
                </label>
                <button type="submit" className="admin-secondary-action"><Plus size={14} /> Guardar tarjeta</button>
            </form>
        </section>
    );
}
