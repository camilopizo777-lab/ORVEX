import { useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { BadgeCheck, Check, Copy, ExternalLink, Globe2, Landmark, Link2, Send, ShoppingBag, TrendingUp, Wallet } from 'lucide-react';
import type { DashboardComisionista, Usuario } from '../../types';
import { EmptyState } from '../common/EmptyState';
import { SkeletonCards } from '../common/Skeleton';
import { tabVariants } from '../../motion';

interface CommissionerDashboardViewProps {
    usuarioAutenticado: Usuario;
    dashboard: DashboardComisionista | null;
    error: string;
}

const money = (cents: number, currency: string): string => new Intl.NumberFormat('es-CO', {
    style: 'currency', currency: currency || 'COP', maximumFractionDigits: 0,
}).format(cents / 100);

export function CommissionerDashboardView({ usuarioAutenticado, dashboard, error }: CommissionerDashboardViewProps): ReactNode {
    const reduceMotion = useReducedMotion() ?? false;
    const [copiado, setCopiado] = useState(false);
    const [metodoDispersion, setMetodoDispersion] = useState('Nequi');

    if (error) {
        const sinAsignacion = /no tiene una asignaci|no has sido asignado/i.test(error);
        return (
            <section className="commissioner-dashboard">
                {sinAsignacion
                    ? <EmptyState titulo="Aún no has sido asignado a ninguna tienda B2B" mensaje="Cuando el dueño de una tienda B2B te asigne con tu correo y contraseña, verás aquí tu tienda, tu enlace exclusivo y tus comisiones." icono={ShoppingBag} />
                    : <p className="admin-status-message" role="alert">{error}</p>}
            </section>
        );
    }
    if (!dashboard) return <section className="commissioner-dashboard"><SkeletonCards cantidad={3} /></section>;

    const nombreTienda = dashboard.store?.name ?? null;
    const moneda = dashboard.currency ?? dashboard.sales_by_currency[0]?.currency ?? 'COP';
    const refCode = encodeURIComponent(dashboard.ref_code ?? '');
    const urlReferido = dashboard.store
        ? (dashboard.referral_url ?? `${window.location.origin}/tienda/${encodeURIComponent(dashboard.store.slug)}?ref=${refCode}`)
        : '';

    const copiar = async (): Promise<void> => {
        if (!urlReferido) return;
        try {
            await navigator.clipboard.writeText(urlReferido);
        } catch {
            const input = document.createElement('textarea');
            input.value = urlReferido;
            document.body.appendChild(input);
            input.select();
            document.execCommand('copy');
            input.remove();
        }
        setCopiado(true);
        window.setTimeout(() => setCopiado(false), 2200);
    };

    const compartir = (): void => {
        if (!urlReferido) return;
        const texto = `Compra en ${nombreTienda ?? 'mi tienda'} con mi enlace oficial ORVEX: ${urlReferido}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener,noreferrer');
    };

    const tasa = dashboard.commission_rate_percent ?? 5;
    const ventas = dashboard.sales ?? [];
    const totalVendido = dashboard.metrics.sales_cents ?? dashboard.sales_by_currency.reduce((s, x) => s + x.sales_total * 100, 0);
    const comision = dashboard.metrics.commission_cents ?? dashboard.sales_by_currency.reduce((s, x) => s + x.commission_total * 100, 0);
    const saldoDisponible = Math.max(0, comision);
    const puedeSolicitarLiquidacion = moneda === 'COP' && saldoDisponible > 0;
    const mensajeLiquidacion = `Hola, solicito validar la liquidación de mis comisiones ORVEX. Método preferido: ${metodoDispersion}. Código de referido: ${dashboard.ref_code ?? '—'}. Saldo mostrado: ${money(saldoDisponible, moneda)}.`;
    const enlaceLiquidacion = `https://wa.me/573001234567?text=${encodeURIComponent(mensajeLiquidacion)}`;

    return (
        <motion.section
            className="comm-panel"
            variants={tabVariants}
            initial={reduceMotion ? false : 'hidden'}
            animate="visible"
        >
            <header className="comm-header">
                <div>
                    <span className="comm-eyebrow">COMISIONISTA OFICIAL — workspace</span>
                    <h1>Hola, {usuarioAutenticado.nombre.split(/\s+/)[0]}</h1>
                    <p className="comm-badge"><BadgeCheck size={15} /> {nombreTienda ? `Tienda asignada: ${nombreTienda}` : 'Sin tienda B2B asignada'}</p>
                </div>
                <span className="comm-country"><Globe2 size={15} /> {dashboard.country ?? 'Colombia'} · {moneda}</span>
            </header>

            {nombreTienda && urlReferido ? (
                <article className="comm-link-card">
                    <div className="comm-link-head">
                        <span className="comm-link-icon"><Link2 size={19} /></span>
                        <div>
                            <h2>Tu enlace exclusivo de referido</h2>
                            <p>Comparte este enlace. Cada compra pagada se atribuye automáticamente a tu cuenta en esta tienda.</p>
                        </div>
                        {dashboard.store?.url ? (
                            <a className="comm-share" href={dashboard.store.url} target="_blank" rel="noopener noreferrer" aria-label="Ver tienda asignada">
                                <ExternalLink size={15} /> Ver tienda
                            </a>
                        ) : null}
                    </div>
                    <div className="comm-link-row">
                        <code>{urlReferido}</code>
                        <button type="button" className="comm-copy" onClick={() => void copiar()} aria-live="polite">
                            {copiado ? <Check size={15} /> : <Copy size={15} />} {copiado ? 'Enlace copiado' : 'Copiar enlace'}
                        </button>
                        <button type="button" className="comm-share" onClick={compartir}><Send size={15} /> Compartir por WhatsApp</button>
                    </div>
                    <small className="comm-link-hint">Código de referido: <strong>{dashboard.ref_code ?? '—'}</strong> · Comisión {tasa}% · Tienda exclusiva: {nombreTienda}</small>
                </article>
            ) : (
                <EmptyState titulo="Aún no has sido asignado a ninguna tienda B2B" mensaje="Cuando el dueño de una tienda B2B te asigne con tu correo y contraseña, verás aquí tu enlace exclusivo." icono={ShoppingBag} />
            )}

            <div className="comm-kpis">
                <motion.article className="comm-kpi" initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.22 }}>
                    <span className="comm-kpi-icon gold"><ShoppingBag size={18} /></span>
                    <strong>{dashboard.metrics.confirmed_orders}</strong>
                    <small>Ventas cerradas (pagadas)</small>
                </motion.article>
                <motion.article className="comm-kpi" initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.22, delay: reduceMotion ? 0 : 0.04 }}>
                    <span className="comm-kpi-icon blue"><TrendingUp size={18} /></span>
                    <strong>{money(totalVendido, moneda)}</strong>
                    <small>Total vendido referido</small>
                </motion.article>
                <motion.article className="comm-kpi" initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.22, delay: reduceMotion ? 0 : 0.08 }}>
                    <span className="comm-kpi-icon green"><Wallet size={18} /></span>
                    <strong>{money(comision, moneda)}</strong>
                    <small>Comisión ganada ({tasa}%)</small>
                </motion.article>
            </div>

            <section className="comm-payout-card" aria-labelledby="comm-payout-title">
                <div className="comm-payout-heading">
                    <span className="comm-payout-icon"><Wallet size={19} /></span>
                    <div>
                        <h2 id="comm-payout-title">Liquidación y retiro de comisiones (Colombia)</h2>
                        <p>Saldo disponible sobre comisiones acreditadas por ventas confirmadas y pagadas.</p>
                    </div>
                </div>
                <div className="comm-payout-details">
                    <p><strong>Saldo disponible:</strong> {money(saldoDisponible, moneda)}</p>
                </div>
                <div className="commissioner-payout-methods" role="radiogroup" aria-label="Método preferido para recibir la liquidación">
                    <button type="button" role="radio" aria-checked={metodoDispersion === 'Nequi'} className={`commissioner-payout-method nequi${metodoDispersion === 'Nequi' ? ' selected' : ''}`} onClick={() => setMetodoDispersion('Nequi')}>
                        <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 5h7l8 13V5h7v22h-7L12 14v13H5z" fill="currentColor" /><circle cx="25" cy="5" r="2" fill="currentColor" /></svg>
                        <span>Nequi <small>· Billetera</small></span>
                    </button>
                    <button type="button" role="radio" aria-checked={metodoDispersion === 'Daviplata'} className={`commissioner-payout-method daviplata${metodoDispersion === 'Daviplata' ? ' selected' : ''}`} onClick={() => setMetodoDispersion('Daviplata')}>
                        <svg viewBox="0 0 32 32" aria-hidden="true"><path d="m16 2 14 14-14 14L2 16z" fill="currentColor" /><path d="M13 10h6v12h-6zM10 13h12v6H10z" fill="#fff" /></svg>
                        <span>Daviplata <small>· Móvil</small></span>
                    </button>
                    <button type="button" role="radio" aria-checked={metodoDispersion === 'Bancolombia'} className={`commissioner-payout-method bancolombia${metodoDispersion === 'Bancolombia' ? ' selected' : ''}`} onClick={() => setMetodoDispersion('Bancolombia')}>
                        <svg viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="5" width="26" height="6" rx="2" fill="#FDDA24" /><rect x="3" y="13" width="26" height="6" rx="2" fill="#00448D" /><rect x="3" y="21" width="26" height="6" rx="2" fill="#E30613" /></svg>
                        <span>Bancolombia <small>· Cuenta</small></span>
                    </button>
                    <button type="button" role="radio" aria-checked={metodoDispersion === 'Transferencia ACH'} className={`commissioner-payout-method ach${metodoDispersion === 'Transferencia ACH' ? ' selected' : ''}`} onClick={() => setMetodoDispersion('Transferencia ACH')}>
                        <Landmark size={22} aria-hidden="true" />
                        <span>Otros Bancos <small>· ACH</small></span>
                    </button>
                </div>
                <div className="comm-payout-actions">
                    <button type="button" disabled={!puedeSolicitarLiquidacion} onClick={() => window.open(enlaceLiquidacion, '_blank', 'noopener,noreferrer')}>
                        Solicitar liquidación
                    </button>
                    <a href={enlaceLiquidacion} target="_blank" rel="noopener noreferrer">Contactar administración</a>
                    <small role="status">{puedeSolicitarLiquidacion ? 'La administración confirmará los datos y la dispersión por el canal oficial.' : 'La solicitud se habilita cuando el saldo disponible en COP sea mayor a $0.'}</small>
                </div>
                <small className="commissioner-payout-legal">Dispersión manual verificada por administración · Requiere cuenta titular y RUT.</small>
            </section>

            <section className="comm-sales">
                <div className="comm-sales-head"><h2>Ventas atribuidas</h2><span>{ventas.length} registros</span></div>
                {ventas.length === 0 ? (
                    <EmptyState titulo="Aún no hay ventas referidas" mensaje="Cuando un comprador pague usando tu enlace, la venta aparecerá aquí." icono={ShoppingBag} />
                ) : (
                    <div className="comm-table-wrap">
                        <table className="comm-table">
                            <thead><tr><th>Referencia</th><th>Fecha</th><th>Estado de pago</th><th>Monto</th><th>Comisión ({tasa}%)</th></tr></thead>
                            <tbody>
                                {ventas.map((venta, i) => (
                                    <tr key={`${venta.reference}-${i}`}>
                                        <td><code>{venta.reference}</code></td>
                                        <td>{venta.fecha ? new Date(venta.fecha).toLocaleDateString('es-CO') : '—'}</td>
                                        <td><span className={venta.estado_pago === 'Pagado' ? 'comm-paid' : 'comm-pending'}>{venta.estado_pago}</span></td>
                                        <td>{money(venta.monto_centavos, venta.moneda)}</td>
                                        <td><strong>{money(venta.comision_centavos, venta.moneda)}</strong></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <p className="comm-notice">{dashboard.notice}</p>
            </section>
        </motion.section>
    );
}
