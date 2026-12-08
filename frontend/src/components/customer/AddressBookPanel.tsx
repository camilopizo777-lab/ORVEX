import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Check, MapPin, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import type { DireccionCliente, MunicipioDane } from '../../types';

const VACIA = {
    label: 'Casa', recipient: '', phone: '', department: '',
    city: '', dane_code: '', address: '',
};

/** Libreta de direcciones multi-destino (máximo 5, una predeterminada). */
export function AddressBookPanel({ municipios }: { municipios: MunicipioDane[] }): ReactNode {
    const [direcciones, setDirecciones] = useState<DireccionCliente[]>([]);
    const [formulario, setFormulario] = useState(VACIA);
    const [editando, setEditando] = useState<number | null>(null);
    const [mensaje, setMensaje] = useState('');

    const cargar = (): void => {
        api.addresses.list()
            .then(datos => setDirecciones(datos.addresses ?? []))
            .catch(() => setMensaje('No fue posible cargar tus direcciones.'));
    };
    useEffect(() => { cargar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const guardar = async (evento: FormEvent): Promise<void> => {
        evento.preventDefault();
        setMensaje('');
        try {
            await api.addresses.save(formulario, editando ?? undefined);
            setMensaje(editando ? 'Dirección actualizada.' : 'Dirección guardada.');
            setFormulario(VACIA);
            setEditando(null);
            cargar();
        } catch {
            setMensaje('No se pudo guardar la dirección. Revisa los campos.');
        }
    };

    const predeterminada = async (id: number): Promise<void> => {
        try {
            await api.addresses.setDefault(id);
            setMensaje('Dirección predeterminada actualizada.');
            cargar();
        } catch {
            setMensaje('No se pudo actualizar la dirección.');
        }
    };

    const eliminar = async (id: number): Promise<void> => {
        try {
            await api.addresses.remove(id);
            setMensaje('Dirección eliminada.');
            cargar();
        } catch {
            setMensaje('No se pudo eliminar la dirección.');
        }
    };

    return (
        <section className="address-book">
            <header>
                <span className="admin-eyebrow">LIBRETA DE DIRECCIONES</span>
                <h2>Datos de Entrega</h2>
                <p>Guarda hasta 5 direcciones. La predeterminada se precarga al pagar.</p>
            </header>
            {mensaje && <p className="customer-toast" role="status"><Check size={15} /> {mensaje}</p>}

            <div className="address-grid">
                {direcciones.map(d => (
                    <article key={d.id} className={`address-card${d.is_default ? ' is-default' : ''}`}>
                        <div className="address-card-head">
                            <span className="address-icon"><MapPin size={17} /></span>
                            <div><strong>{d.label}</strong>{d.is_default && <span className="address-default"><Star size={11} /> Predeterminada</span>}</div>
                        </div>
                        <p>{d.recipient} · {d.phone}</p>
                        <p>{d.city}, {d.department} · DANE {d.dane_code}</p>
                        <p>{d.address}</p>
                        <div className="address-actions">
                            {! d.is_default && (
                                <button type="button" onClick={() => void predeterminada(d.id)}><Star size={13} /> Predeterminada</button>
                            )}
                            <button type="button" onClick={() => {
                                setEditando(d.id);
                                setFormulario({
                                    label: d.label, recipient: d.recipient, phone: d.phone,
                                    department: d.department, city: d.city, dane_code: d.dane_code, address: d.address,
                                });
                            }}><Pencil size={13} /> Editar</button>
                            <button type="button" className="address-delete" onClick={() => void eliminar(d.id)}><Trash2 size={13} /> Eliminar</button>
                        </div>
                    </article>
                ))}
            </div>

            <form className="address-form" onSubmit={evento => void guardar(evento)}>
                <h3>{editando ? 'Editar dirección' : 'Nueva dirección'}</h3>
                <div className="address-form-grid">
                    <label>Etiqueta
                        <select value={formulario.label} onChange={e => setFormulario({ ...formulario, label: e.target.value })}>
                            <option>Casa</option><option>Oficina</option><option>Otro</option>
                        </select>
                    </label>
                    <label>Destinatario
                        <input required value={formulario.recipient} onChange={e => setFormulario({ ...formulario, recipient: e.target.value })} />
                    </label>
                    <label>Teléfono
                        <input type="tel" required value={formulario.phone} onChange={e => setFormulario({ ...formulario, phone: e.target.value })} />
                    </label>
                    <label>Municipio (DANE)
                        <select required value={formulario.dane_code} onChange={e => {
                            const m = municipios.find(x => x.code === e.target.value);
                            setFormulario({ ...formulario, dane_code: e.target.value, city: m?.name ?? '', department: m?.department ?? '' });
                        }}>
                            <option value="">Selecciona…</option>
                            {municipios.map(m => <option key={m.code} value={m.code}>{m.name} · {m.department}</option>)}
                        </select>
                    </label>
                    <label className="address-wide">Dirección exacta
                        <input required value={formulario.address} onChange={e => setFormulario({ ...formulario, address: e.target.value })} placeholder="Calle 10 # 4-25, Apto 301" />
                    </label>
                </div>
                <div className="address-form-actions">
                    <button type="submit" className="admin-primary-action" disabled={direcciones.length >= 5 && ! editando}>
                        {editando ? 'Guardar cambios' : <><Plus size={14} /> Agregar dirección</>}
                    </button>
                    {editando && <button type="button" className="admin-secondary-action" onClick={() => { setEditando(null); setFormulario(VACIA); }}>Cancelar</button>}
                </div>
            </form>
        </section>
    );
}
