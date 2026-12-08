import { Boxes, ShieldCheck, Truck } from 'lucide-react';

/** Panel de marca exclusivo de la pantalla de acceso. */
export function AuthBrandPanel() {
    return (
        <aside className="auth-brand-panel" aria-hidden="true">
            <span className="auth-brand-shape shape-one" />
            <span className="auth-brand-shape shape-two" />
            <span className="auth-brand-shape shape-three" />
            <div className="auth-brand-glow" />

            <div className="auth-brand-content">
                <span className="auth-brand-eyebrow">ORVEX · MARKETPLACE B2B</span>
                <h2 className="auth-brand-title">
                    Tu catálogo mayorista,<br />
                    <em>siempre en movimiento.</em>
                </h2>
                <p className="auth-brand-copy">
                    Conecta con fabricantes, gestiona tu tienda y sigue cada pedido desde un solo lugar.
                </p>

                <div className="auth-brand-features">
                    <div><Boxes size={17} /><span>75 referencias listas para tu vitrina</span></div>
                    <div><Truck size={17} /><span>Despacho y seguimiento en tiempo real</span></div>
                    <div><ShieldCheck size={17} /><span>Compras y pagos verificados</span></div>
                </div>
            </div>

            <div className="auth-brand-footer">
                <span>COLOMBIA · VENEZUELA · ECUADOR · PANAMÁ</span>
                <span>© {new Date().getFullYear()} ORVEX</span>
            </div>
        </aside>
    );
}
