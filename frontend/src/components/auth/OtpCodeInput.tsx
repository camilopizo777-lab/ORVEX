import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';

interface OtpCodeInputProps {
    titulo?: string;
    mensaje?: string;
    cargando?: boolean;
    error?: string;
    onSubmit: (codigo: string) => void;
    onReenviar?: () => void;
    onVolver?: () => void;
    reenvioEn?: number;
}

/** Vista OTP de 6 casillas, estética ORVEX (Marfil & Champagne Gold). */
export function OtpCodeInput({
    titulo = 'Verifica tu correo',
    mensaje = 'Te enviamos un código de 6 dígitos a tu correo.',
    cargando = false,
    error = '',
    onSubmit,
    onReenviar,
    onVolver,
    reenvioEn = 60,
}: OtpCodeInputProps) {
    const [digitos, setDigitos] = useState<string[]>(Array(6).fill(''));
    const refs = useRef<(HTMLInputElement | null)[]>([]);

    useEffect(() => { refs.current[0]?.focus(); }, []);

    const cambiar = (indice: number, valor: string) => {
        const limpio = valor.replace(/\D/g, '');
        if (!limpio) {
            setDigitos(actual => actual.map((d, i) => i === indice ? '' : d));
            return;
        }
        // Pegar código completo (Ctrl+V) en cualquier casilla.
        if (limpio.length > 1) {
            const nuevos = limpio.slice(0, 6).split('');
            setDigitos(Array.from({ length: 6 }, (_, i) => nuevos[i] ?? ''));
            refs.current[Math.min(nuevos.length, 5)]?.focus();
            return;
        }
        setDigitos(actual => actual.map((d, i) => i === indice ? limpio : d));
        if (indice < 5) refs.current[indice + 1]?.focus();
    };

    const alPegar = (evento: React.ClipboardEvent) => {
        const texto = evento.clipboardData.getData('text').replace(/\D/g, '');
        if (texto.length >= 6) {
            evento.preventDefault();
            setDigitos(texto.slice(0, 6).split(''));
            refs.current[5]?.focus();
        }
    };

    const codigo = digitos.join('');

    return (
        <section className="orvex-otp-card" aria-label={titulo}>
            <span className="orvex-otp-icon"><ShieldCheck size={26} /></span>
            <h2>{titulo}</h2>
            <p role="status" aria-live="polite">{mensaje}</p>
            <div className="orvex-otp-digits" onPaste={alPegar}>
                {digitos.map((digito, indice) => (
                    <input
                        key={indice}
                        ref={el => { refs.current[indice] = el; }}
                        type="text"
                        inputMode="numeric"
                        autoComplete={indice === 0 ? 'one-time-code' : 'off'}
                        maxLength={6}
                        value={digito}
                        onChange={evento => cambiar(indice, evento.target.value)}
                        onKeyDown={evento => {
                            if (evento.key === 'Backspace' && !digito && indice > 0) refs.current[indice - 1]?.focus();
                            if (evento.key === 'Enter' && codigo.length === 6) onSubmit(codigo);
                        }}
                        aria-label={`Dígito ${indice + 1}`}
                    />
                ))}
            </div>
            {error && <p className="orvex-otp-error" role="alert">{error}</p>}
            <button
                type="button"
                className="orvex-otp-submit"
                disabled={codigo.length !== 6 || cargando}
                onClick={() => onSubmit(codigo)}
            >
                {cargando ? 'Verificando…' : 'Verificar código'}
            </button>
            {onReenviar && (
                <button type="button" className="orvex-otp-resend" disabled={reenvioEn > 0} onClick={onReenviar}>
                    {reenvioEn > 0 ? `Reenviar en ${reenvioEn}s` : 'Reenviar código'}
                </button>
            )}
            {onVolver && (
                <button type="button" className="orvex-otp-volver" onClick={onVolver}>← Cambiar correo o volver</button>
            )}
            <small className="orvex-otp-hint">Puedes pegar el código completo con Ctrl + V.</small>
        </section>
    );
}
