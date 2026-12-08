import { useEffect, useState } from 'react';
import { Landmark, Percent, Truck } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { HelpTooltip } from '../common/HelpTooltip';

interface Tarifa {
    id: number; country: string; city: string | null; shipping_cost: number;
    free_from: number; tax_rate: number; enabled: boolean;
}

export function PricingSettingsView({ onToast }: { onToast: (mensaje: string) => void }) {
    const [tarifas, setTarifas] = useState<Tarifa[]>([]);
    const [tarifa, setTarifa] = useState({ country: 'Colombia', city: '', shipping_cost: 12000, free_from: 300000, tax_rate: 19 });

    const cargar = () => {
        apiFetch('/api/admin/pricing', { headers: { Accept: 'application/json' } })
            .then(async r => { if (r.ok) { const j = await r.json(); setTarifas(j.tarifas || []); } })
            .catch(() => onToast('No fue posible cargar la configuración de precios.'));
    };
    useEffect(() => { cargar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const guardarTarifa = async () => {
        const r = await apiFetch('/api/admin/pricing/rates', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ ...tarifa, shipping_cost: Number(tarifa.shipping_cost), free_from: Number(tarifa.free_from), tax_rate: Number(tarifa.tax_rate), city: tarifa.city || null }),
        });
        const j = await r.json();
        onToast(r.ok ? j.message : (j.message || 'No fue posible guardar la tarifa.'));
        if (r.ok) cargar();
    };

    return (
        <section id="admin-section-pricing" className="admin-panel-section">
            <div className="admin-section-heading">
                <div>
                    <span className="admin-eyebrow">PRECIOS Y LOGÍSTICA</span>
                    <h2>Tarifas de envío e impuestos</h2>
                    <p className="admin-section-description">Configura los costos de envío nacional y el IVA aplicado a cada mercado.</p>
                </div>
            </div>

            <div className="pricing-card pricing-card-full">
                <div className="pricing-card-head">
                    <span className="pricing-card-icon"><Truck size={18} /></span>
                    <div><h3>Envío nacional e impuestos IVA</h3><small>Vigente para todas las compras B2C y B2B del país seleccionado.</small></div>
                </div>
                <div className="pricing-form pricing-form-wide">
                    <label>País
                        <select value={tarifa.country} onChange={e => setTarifa({ ...tarifa, country: e.target.value })}>
                            {['Colombia', 'Venezuela', 'Ecuador', 'Panamá'].map(c => <option key={c}>{c}</option>)}
                        </select>
                    </label>
                    <label><span className="orvex-field-label">Ciudad (opcional)<HelpTooltip texto="Si la dejas vacía, la tarifa aplica a todo el país." /></span>
                        <input value={tarifa.city} onChange={e => setTarifa({ ...tarifa, city: e.target.value })} placeholder="Bogotá" />
                    </label>
                    <label><span className="orvex-field-label"><Truck size={13} /> Costo de envío<HelpTooltip texto="Costo base del despacho nacional." /></span>
                        <input type="number" min="0" value={tarifa.shipping_cost} onChange={e => setTarifa({ ...tarifa, shipping_cost: Number(e.target.value) })} />
                    </label>
                    <label><span className="orvex-field-label"><Landmark size={13} /> Envío gratis desde<HelpTooltip texto="Si el subtotal supera este valor, el envío cuesta 0." /></span>
                        <input type="number" min="0" value={tarifa.free_from} onChange={e => setTarifa({ ...tarifa, free_from: Number(e.target.value) })} />
                    </label>
                    <label><span className="orvex-field-label"><Percent size={13} /> IVA %<HelpTooltip texto="Porcentaje de impuesto aplicado al subtotal." /></span>
                        <input type="number" min="0" max="100" step="0.01" value={tarifa.tax_rate} onChange={e => setTarifa({ ...tarifa, tax_rate: Number(e.target.value) })} />
                    </label>
                    <button type="button" className="admin-primary-action" onClick={() => void guardarTarifa()}>Guardar tarifa</button>
                </div>
                <div className="pricing-list">
                    {tarifas.map(t => (
                        <div key={t.id} className="pricing-row">
                            <strong>{t.country}{t.city ? ` · ${t.city}` : ''}</strong>
                            <span>Envío {t.shipping_cost} · IVA {t.tax_rate}%</span>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
