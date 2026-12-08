import type { ReactNode } from 'react';

interface Props {
    size?: 'sm' | 'md';
    showWompi?: boolean;
}

/** Badges oficiales de medios de pago — SVG vectorial nítido, colores de marca. */
export function PaymentMethodLogos({ size = 'sm', showWompi = false }: Props): ReactNode {
    const alto = size === 'sm' ? 26 : 30;

    return (
        <div className={`payment-logos payment-logos-${size}`} aria-label="Medios de pago aceptados">
            {showWompi && (
                <span className="payment-logo-badge" style={{ height: alto }} title="Wompi">
                    <svg viewBox="0 0 64 26" role="img" aria-label="Wompi" height={alto - 8}>
                        <path d="M3 8.5C3 5.5 5.4 3 8.4 3h1.8v20H8.4A5.4 5.4 0 0 1 3 17.5z" fill="#20B486" />
                        <path d="M10.2 3h3.4v20h-3.4z" fill="#0E7C5A" />
                        <path d="M17 19.5 22.8 3h4.4l5.8 16.5h-4.2l-1.1-3.6h-6.4l-1.1 3.6zm4.9-6.8h3.8L23.5 7.6z" fill="#1E1E1E" />
                        <circle cx="40" cy="13" r="6" fill="none" stroke="#20B486" strokeWidth="3" />
                        <path d="M48 19.5V3h6.2c4 0 6.4 2.4 6.4 6.2 0 3.9-2.5 6.4-6.5 6.4h-2.5v4zM53.6 12h1.2c1.5 0 2.4-.8 2.4-2.3S56.3 7.4 54.8 7.4h-1.2z" fill="#1E1E1E" />
                    </svg>
                </span>
            )}

            <span className="payment-logo-badge" style={{ height: alto }} title="Nequi">
                <svg viewBox="0 0 56 26" role="img" aria-label="Nequi" height={alto - 8}>
                    <path d="M3 5.6C3 4.2 4.1 3 5.5 3S8 4.2 8 5.6v6.6l6.5-8.4c.6-.8 1.8-.7 2.3.1l2.1 3.5c.4.7.3 1.6-.4 2.1L14.6 14l4.9 7.6c.5.8.2 1.9-.7 2.2l-3.6 1.3c-.8.3-1.7 0-2.1-.7L8 17v4.4c0 1.4-1.1 2.6-2.5 2.6S3 22.8 3 21.4z" fill="#DA0081" />
                    <text x="22" y="19" fontFamily="Arial, sans-serif" fontSize="15" fontWeight="800" fill="#200020">nequi</text>
                </svg>
            </span>

            <span className="payment-logo-badge" style={{ height: alto }} title="PSE — Pagos Seguros en Línea">
                <svg viewBox="0 0 62 26" role="img" aria-label="PSE" height={alto - 8}>
                    <path d="M3 4h12c5.5 0 9 3.3 9 9s-3.5 9-9 9H3zm5 4.6v6.8h6.4c2.4 0 3.8-1.3 3.8-3.4s-1.4-3.4-3.8-3.4z" fill="#0B5FA5" />
                    <path d="M28 4h7.5c5 0 8.2 2.9 8.2 7.2 0 3-1.8 5.3-4.7 6.3L46 22h-5.8l-5.4-4.1h-1.3V22H28zm5 4.5v4.4h2.2c1.7 0 2.7-.8 2.7-2.2s-1-2.2-2.7-2.2z" fill="#F2A900" />
                    <text x="49" y="20" fontFamily="Arial, sans-serif" fontSize="9" fontWeight="800" fill="#0B5FA5">PSE</text>
                </svg>
            </span>

            <span className="payment-logo-badge" style={{ height: alto }} title="Bancolombia">
                <svg viewBox="0 0 74 26" role="img" aria-label="Bancolombia" height={alto - 8}>
                    <rect x="2" y="3" width="20" height="20" rx="3" fill="#FCD116" />
                    <rect x="2" y="3" width="20" height="7" fill="#003E7E" />
                    <rect x="2" y="16" width="20" height="7" fill="#E52427" />
                    <text x="25" y="19" fontFamily="Arial, sans-serif" fontSize="12.5" fontWeight="800" fill="#003E7E">Bancolombia</text>
                </svg>
            </span>

            <span className="payment-logo-badge" style={{ height: alto }} title="Visa">
                <svg viewBox="0 0 48 26" role="img" aria-label="Visa" height={alto - 8}>
                    <text x="4" y="21" fontFamily="Arial, sans-serif" fontStyle="italic" fontSize="22" fontWeight="900" letterSpacing="-1" fill="#1A1F71">VISA</text>
                </svg>
            </span>

            <span className="payment-logo-badge" style={{ height: alto }} title="Mastercard">
                <svg viewBox="0 0 46 26" role="img" aria-label="Mastercard" height={alto - 8}>
                    <circle cx="17" cy="13" r="9" fill="#EB001B" />
                    <circle cx="29" cy="13" r="9" fill="#F79E1B" />
                    <path d="M23 6.1a9 9 0 0 0 0 13.8 9 9 0 0 0 0-13.8" fill="#FF5F00" />
                </svg>
            </span>
        </div>
    );
}
