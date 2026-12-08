import { ArrowLeft, CheckCircle2, Download, Mail, Printer, Share2, ShieldCheck } from 'lucide-react';
import type { ReceiptSnapshot } from '../../types';
import { formatearMontoMercado } from '../../utils/format';
import { useBranding } from '../../store/BrandingContext';

interface ReceiptViewProps {
    recibo: ReceiptSnapshot | null;
    cargando: boolean;
    error: string;
    onPrint: () => void;
    onBack: () => void;
}

const palette = {
    bg: '#FAF8F5',
    gold: '#C6A45C',
    ink: '#1E1E1E',
    green: '#15803D',
    muted: '#6B7280',
    border: '#E7E1D7',
};

export function ReceiptView({ recibo, cargando, error, onPrint, onBack }: ReceiptViewProps) {
    const { settings, logoUrl } = useBranding();

    const compartir = async () => {
        if (!recibo) return;
        const url = recibo.pdf_url || window.location.href;
        const titulo = `Factura ${recibo.receipt_number}`;
        const texto = `Comprobante ORVEX ${recibo.receipt_number} - ${recibo.order_number}`;
        try {
            if (navigator.share) {
                await navigator.share({ title: titulo, text: texto, url });
                return;
            }
        } catch {
            // El usuario canceló o el navegador no soportó share.
        }
        try {
            await navigator.clipboard.writeText(url);
            window.alert('Enlace del comprobante copiado.');
        } catch {
            window.open(url, '_blank', 'noopener,noreferrer');
        }
    };

    const descargar = () => {
        if (!recibo) return;
        if (recibo.pdf_url) {
            window.open(recibo.pdf_url, '_blank', 'noopener,noreferrer');
            return;
        }
        onPrint();
    };

    return (
        <section className="receipt-page" style={{ background: palette.bg, color: palette.ink, minHeight: '100vh', padding: '24px 16px 48px' }}>
            <div style={{ maxWidth: 980, margin: '0 auto' }}>
                <div className="receipt-screen-actions" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
                    <button type="button" className="receipt-back-button" onClick={onBack} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, border: `1px solid ${palette.border}`, background: '#fff', color: palette.ink, padding: '10px 14px', borderRadius: 10, cursor: 'pointer' }}>
                        <ArrowLeft size={15} aria-hidden="true" /> Volver a mis pedidos
                    </button>
                    {recibo && (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button type="button" onClick={descargar} style={actionBtnStyle}><Download size={15} /> Descargar factura</button>
                            <button type="button" onClick={() => void compartir()} style={actionBtnStyle}><Share2 size={15} /> Compartir</button>
                            <button type="button" onClick={onPrint} style={actionBtnStyle}><Printer size={15} /> Imprimir</button>
                        </div>
                    )}
                </div>

                {recibo ? (
                    <article style={{ background: '#fff', border: `1px solid ${palette.border}`, borderRadius: 20, overflow: 'hidden', boxShadow: '0 12px 40px rgba(30,30,30,.06)' }}>
                        <header style={{ padding: '28px 28px 20px', borderBottom: `1px solid ${palette.border}`, display: 'grid', gap: 16 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                                <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                                    <img src={logoUrl} alt={`${settings.brand_name} ${settings.brand_suffix}`} style={{ height: 46, width: 'auto' }} />
                                    <div>
                                        <div style={{ fontWeight: 800, letterSpacing: '.08em', fontSize: 20 }}>{settings.brand_name} <span style={{ color: palette.gold }}>{settings.brand_suffix}</span></div>
                                        <div style={{ fontSize: 12, color: palette.muted }}>{recibo.seller.name}</div>
                                    </div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: '#ECFDF3', color: palette.green, padding: '8px 12px', borderRadius: 999, fontWeight: 700, fontSize: 12, letterSpacing: '.04em' }}>
                                        <CheckCircle2 size={15} /> PAGO VERIFICADO · WOMPI
                                    </div>
                                    <div style={{ marginTop: 10, fontSize: 13, color: palette.muted }}>Factura electrónica/comprobante comercial</div>
                                    <div style={{ fontSize: 28, fontWeight: 800, color: palette.ink }}>{recibo.receipt_number}</div>
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13, color: palette.muted }}>
                                <span><strong style={{ color: palette.ink }}>Pedido:</strong> {recibo.order_number}</span>
                                <span><strong style={{ color: palette.ink }}>Fecha:</strong> {new Date(recibo.issued_at).toLocaleString('es-CO')}</span>
                                <span><strong style={{ color: palette.ink }}>Estado:</strong> {recibo.status === 'confirmed' ? 'Confirmado' : recibo.status}</span>
                            </div>
                        </header>

                        <div style={{ padding: 28, display: 'grid', gap: 24 }}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16 }}>
                                <InfoCard title="Comprador">
                                    <p><strong>{recibo.buyer.name}</strong></p>
                                    <p>{recibo.buyer.email}</p>
                                    {recibo.buyer.phone && <p>{recibo.buyer.phone}</p>}
                                    <p>{recibo.buyer.country}</p>
                                </InfoCard>
                                <InfoCard title="Entrega">
                                    <p><strong>{recibo.delivery?.address || recibo.buyer.address || 'Dirección registrada en el pedido'}</strong></p>
                                    <p>{[recibo.delivery?.city || recibo.buyer.city, recibo.delivery?.country || recibo.buyer.country].filter(Boolean).join(', ')}</p>
                                    {recibo.delivery?.notes && <p style={{ color: palette.muted }}>Nota: {recibo.delivery.notes}</p>}
                                </InfoCard>
                                <InfoCard title="Pago">
                                    <p><strong>{recibo.payment_method || 'Wompi'}</strong></p>
                                    <p style={{ color: palette.green, fontWeight: 600 }}><ShieldCheck size={14} style={{ verticalAlign: 'text-bottom' }} /> {recibo.payment_status}</p>
                                    {recibo.wompi_transaction_id && <p>ID transacción: <strong style={{ wordBreak: 'break-all' }}>{recibo.wompi_transaction_id}</strong></p>}
                                    {recibo.payment_reference && <p>Referencia: <strong>{recibo.payment_reference}</strong></p>}
                                </InfoCard>
                            </div>

                            <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                                    <thead>
                                        <tr style={{ background: '#FBF7F0', color: palette.ink }}>
                                            {['Referencia', 'Producto', 'Cant.', 'Precio unit.', 'Subtotal'].map(h => (
                                                <th key={h} style={{ textAlign: h === 'Producto' || h === 'Referencia' ? 'left' : 'right', padding: '12px 10px', borderBottom: `1px solid ${palette.border}`, fontSize: 12, letterSpacing: '.04em', textTransform: 'uppercase' }}>{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {recibo.items.map((item, index) => (
                                            <tr key={`${item.reference}-${index}`}>
                                                <td style={tdStyle('left')}><strong>{item.reference || '—'}</strong></td>
                                                <td style={tdStyle('left')}>{item.name}</td>
                                                <td style={tdStyle('right')}>{item.quantity}</td>
                                                <td style={tdStyle('right')}>{formatearMontoMercado(item.unit_price, recibo.currency)}</td>
                                                <td style={tdStyle('right')}><strong>{formatearMontoMercado(item.subtotal, recibo.currency)}</strong></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                <div style={{ minWidth: 280, display: 'grid', gap: 8, fontSize: 14 }}>
                                    <TotalRow label="Subtotal" value={formatearMontoMercado(recibo.subtotal, recibo.currency)} />
                                    <TotalRow label="Envío" value={formatearMontoMercado(recibo.shipping_total ?? 0, recibo.currency)} />
                                    {recibo.discount_total > 0 && <TotalRow label="Descuento" value={`-${formatearMontoMercado(recibo.discount_total, recibo.currency)}`} />}
                                    <TotalRow label="Impuestos" value={recibo.tax_total === null ? 'No desglosados' : formatearMontoMercado(recibo.tax_total, recibo.currency)} />
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '14px 0 0', borderTop: `2px solid ${palette.gold}`, fontSize: 18, fontWeight: 800 }}>
                                        <span>Total pagado</span>
                                        <span style={{ color: palette.ink }}>{formatearMontoMercado(recibo.total, recibo.currency)}</span>
                                    </div>
                                </div>
                            </div>

                            <div style={{ background: '#FBF7F0', border: `1px solid ${palette.border}`, borderRadius: 14, padding: 16, display: 'grid', gap: 8 }}>
                                <div style={{ display: 'flex', gap: 8, alignItems: 'center', color: palette.green, fontWeight: 700 }}>
                                    <Mail size={16} /> Copia enviada a tu correo
                                </div>
                                <p style={{ margin: 0, fontSize: 13, color: palette.muted }}>
                                    {recibo.email_sent_to || recibo.buyer.email ? `Enviamos una copia del comprobante a ${recibo.email_sent_to || recibo.buyer.email}.` : 'El comprobante queda disponible en tu cuenta ORVEX.'}
                                </p>
                                <p style={{ margin: 0, fontSize: 12, color: palette.muted }}>{recibo.legal_notice}</p>
                            </div>
                        </div>
                    </article>
                ) : (
                    <p className="admin-empty-state" role="status" style={{ background: '#fff', border: `1px solid ${palette.border}`, borderRadius: 14, padding: 24 }}>
                        {cargando ? 'Cargando comprobante…' : error || 'Selecciona un pedido confirmado para consultar su comprobante.'}
                    </p>
                )}
            </div>
        </section>
    );
}

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section style={{ border: `1px solid ${palette.border}`, borderRadius: 14, padding: 16, background: '#fff' }}>
            <h2 style={{ margin: '0 0 10px', fontSize: 12, textTransform: 'uppercase', letterSpacing: '.08em', color: palette.gold }}>{title}</h2>
            <div style={{ display: 'grid', gap: 4, fontSize: 14, lineHeight: 1.45 }}>{children}</div>
        </section>
    );
}

function TotalRow({ label, value }: { label: string; value: string }) {
    return (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
            <span style={{ color: palette.muted }}>{label}</span>
            <strong>{value}</strong>
        </div>
    );
}

function tdStyle(align: 'left' | 'right'): React.CSSProperties {
    return { padding: '12px 10px', borderBottom: `1px solid ${palette.border}`, textAlign: align, verticalAlign: 'top' };
}

const actionBtnStyle: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 8, border: `1px solid ${palette.border}`,
    background: '#fff', color: palette.ink, padding: '10px 14px', borderRadius: 10, cursor: 'pointer', fontWeight: 600,
};
