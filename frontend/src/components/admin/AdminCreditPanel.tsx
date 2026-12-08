import { useEffect, useState, type FormEvent } from 'react';
import { CreditCard, TrendingDown, Users, ClipboardList } from 'lucide-react';
import type { ClienteCartera } from '../../types';
import { apiFetch } from '../../services/api';
import { formatearMontoMercado } from '../../utils/format';
import { SmartDataTable, type ColumnaTabla, type FiltroTabla } from '../common/SmartDataTable';

/** Cartera B2B del administrador: cupos, deuda y abonos. */
export function AdminCreditPanel({ mensaje }: { mensaje: (texto: string) => void }) {
    const [clientes, setClientes] = useState<ClienteCartera[]>([]);
    const [cargando, setCargando] = useState(true);
    const [limites, setLimites] = useState<Record<number, string>>({});
    const [abonos, setAbonos] = useState<Record<number, string>>({});

    const cargar = () => {
        setCargando(true);
        apiFetch('/api/admin/credit', { headers: { Accept: 'application/json' } })
            .then(async r => r.ok ? r.json() : null)
            .then(datos => { if (datos) setClientes(datos.customers ?? []); })
            .catch(() => undefined)
            .finally(() => setCargando(false));
    };

    useEffect(() => { cargar(); }, []);

    const guardarLimite = async (evento: FormEvent, id: number) => {
        evento.preventDefault();
        const respuesta = await apiFetch(`/api/admin/credit/${id}/limit`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ credit_limit: Number(limites[id] ?? 0) }),
        });
        if (respuesta.ok) { mensaje('Cupo actualizado.'); cargar(); }
    };

    const registrarAbono = async (evento: FormEvent, id: number) => {
        evento.preventDefault();
        const respuesta = await apiFetch(`/api/admin/credit/${id}/payments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ amount: Number(abonos[id] ?? 0), note: 'Abono registrado desde el panel admin' }),
        });
        if (respuesta.ok) { mensaje('Abono registrado.'); setAbonos({ ...abonos, [id]: '' }); cargar(); }
    };

    const filtrosCartera: FiltroTabla<ClienteCartera>[] = [
        { id: 'con-deuda', etiqueta: 'Con deuda', coincidir: cliente => cliente.current_debt > 0 },
        { id: 'con-cupo', etiqueta: 'Con cupo', coincidir: cliente => cliente.credit_limit > 0 },
        { id: 'sin-cupo', etiqueta: 'Sin cupo', coincidir: cliente => cliente.credit_limit === 0 },
    ];

    const columnas: ColumnaTabla<ClienteCartera>[] = [
        {
            clave: 'cliente',
            encabezado: 'Cliente',
            valor: cliente => cliente.name,
            render: cliente => <><strong>{cliente.name}</strong><small>{cliente.store?.name ?? 'Sin tienda'} · {cliente.email}</small></>,
        },
        {
            clave: 'cupo',
            encabezado: 'Cupo',
            valor: cliente => cliente.credit_limit,
            render: cliente => formatearMontoMercado(cliente.credit_limit, 'COP'),
            alineacion: 'right',
        },
        {
            clave: 'deuda',
            encabezado: 'Deuda',
            valor: cliente => cliente.current_debt,
            render: cliente => <span className="is-debt">{formatearMontoMercado(cliente.current_debt, 'COP')}</span>,
            alineacion: 'right',
        },
        {
            clave: 'disponible',
            encabezado: 'Disponible',
            valor: cliente => cliente.available_credit,
            render: cliente => <span className="is-available">{formatearMontoMercado(cliente.available_credit, 'COP')}</span>,
            alineacion: 'right',
        },
        {
            clave: 'ajustar',
            encabezado: 'Ajustar cupo',
            render: cliente => (
                <form onSubmit={evento => void guardarLimite(evento, cliente.id)}>
                    <input
                        type="number"
                        min={0}
                        aria-label={`Cupo de ${cliente.name}`}
                        value={limites[cliente.id] ?? String(cliente.credit_limit)}
                        onChange={evento => setLimites({ ...limites, [cliente.id]: evento.target.value })}
                    />
                    <button type="submit" title="Guardar cupo"><CreditCard size={14} /></button>
                </form>
            ),
        },
        {
            clave: 'abono',
            encabezado: 'Registrar abono',
            render: cliente => (
                <form onSubmit={evento => void registrarAbono(evento, cliente.id)}>
                    <input
                        type="number"
                        min={1}
                        placeholder="Valor"
                        aria-label={`Abono de ${cliente.name}`}
                        value={abonos[cliente.id] ?? ''}
                        onChange={evento => setAbonos({ ...abonos, [cliente.id]: evento.target.value })}
                    />
                    <button type="submit" title="Registrar abono"><TrendingDown size={14} /></button>
                </form>
            ),
        },
    ];

    return (
        <section className="admin-credit-panel" aria-label="Cartera B2B">
            <header className="admin-panel-header">
                <div>
                    <span className="admin-eyebrow">FINANZAS B2B</span>
                    <h2>Cartera y cupos de crédito</h2>
                    <p>Asigna cupos, registra abonos y revisa el consumo de cada revendedor.</p>
                </div>
                <span className="admin-credit-count"><Users size={15} /> {clientes.length} clientes B2B</span>
            </header>

            <SmartDataTable
                datos={clientes}
                claveFila={cliente => cliente.id}
                cargando={cargando}
                minWidth={980}
                pageSize={10}
                tituloVacio="Sin clientes B2B"
                mensajeVacio="No hay clientes B2B registrados."
                iconoVacio={ClipboardList}
                searchKeys={cliente => [cliente.name, cliente.email, cliente.store?.name ?? '']}
                filtros={filtrosCartera}
                columnas={columnas}
            />
        </section>
    );
}
