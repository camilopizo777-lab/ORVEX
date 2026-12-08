import React, { useEffect, useState } from 'react';
import { OtpCodeInput } from './OtpCodeInput';
import { api, mensajeDeError, setAuthToken, type RespuestaVerificacion } from '../../services/api';
import { esModoAppB2C } from '../mobile/MobileB2CAppShell';
import { extraerSlugRuta } from '../../utils/routeResolver';
import { useBranding } from '../../store/BrandingContext';
import { AuthBrandPanel } from './AuthBrandPanel';
import { RegisterView, type RegisterInvitation, type RegisterPayload } from './RegisterView';
import type { LegalSlug } from '../legal/LegalCenterView';

interface LoginViewProps {
    mensajeInicial?: string;
    onBackToStore: () => void;
    onAuthSuccess?: (datos: RespuestaVerificacion) => void;
    onOpenLegal?: (slug: LegalSlug) => void;
}

const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '12px',
    marginTop: '6px',
    background: '#fff',
    color: '#000',
    border: '1px solid #fbbf24',
    borderRadius: '8px',
};

export function LoginView({ mensajeInicial = '', onBackToStore, onAuthSuccess, onOpenLegal }: LoginViewProps) {
    const { settings, logoUrl } = useBranding();
    const [registroActivo, setRegistroActivo] = useState(() => {
        const params = new URLSearchParams(window.location.search);
        return params.get('auth') === 'register' || params.has('invite');
    });
    const [emailLogin, setEmailLogin] = useState('');
    const [passwordLogin, setPasswordLogin] = useState('');
    const [confirmarPassword, setConfirmarPassword] = useState('');
    const [mostrarPassword, setMostrarPassword] = useState(false);
    const [registroNombre, setRegistroNombre] = useState('');
    const [registroPais, setRegistroPais] = useState('Colombia');
    const [tipoRegistro, setTipoRegistro] = useState<'b2b' | 'customer'>('customer');
    const [registroTelefono, setRegistroTelefono] = useState('');
    const [indicativo, setIndicativo] = useState('+57');
    const INDICATIVOS: Record<string, string> = { Colombia: '+57', Venezuela: '+58', Ecuador: '+593', 'Panamá': '+507' };
    const fortalezaPassword = passwordLogin.length >= 8 && /[A-Za-z]/.test(passwordLogin) && /\d/.test(passwordLogin);
    const [mensajeAutenticacion, setMensajeAutenticacion] = useState(mensajeInicial);
    const [loading, setLoading] = useState(false);
    const [otp, setOtp] = useState<{ email: string; challenge: string; mensaje?: string } | null>(null);
    const [reenvioEn, setReenvioEn] = useState(0);
    const [invitacion, setInvitacion] = useState<RegisterInvitation | null>(null);
    const [registroConfirmacion, setRegistroConfirmacion] = useState('');
    const tokenInvitacion = new URLSearchParams(window.location.search).get('invite');

    useEffect(() => {
        const token = tokenInvitacion;
        if (!token) return;
        let cancelled = false;
        api.auth.invitation(token)
            .then(data => {
                if (!cancelled) setInvitacion(data.invitation);
            })
            .catch(error => {
                if (!cancelled) setMensajeAutenticacion(mensajeDeError(error, 'La invitación no existe o ya no está activa.'));
            });
        return () => { cancelled = true; };
    }, [tokenInvitacion]);

    useEffect(() => {
        if (reenvioEn <= 0) return;
        const t = window.setInterval(() => setReenvioEn(s => Math.max(0, s - 1)), 1000);
        return () => window.clearInterval(t);
    }, [reenvioEn]);
    const parametrosRecuperacion = new URLSearchParams(window.location.search);
    const [recuperando, setRecuperando] = useState(() => !parametrosRecuperacion.has('reset_token') && !parametrosRecuperacion.has('token') ? false : true);
    const [restableciendo, setRestableciendo] = useState(() => parametrosRecuperacion.has('reset_token') || parametrosRecuperacion.has('token'));
    const [tokenRecuperacion] = useState(() => parametrosRecuperacion.get('reset_token') ?? parametrosRecuperacion.get('token') ?? '');
    const [emailRecuperacion, setEmailRecuperacion] = useState(() => parametrosRecuperacion.get('email') ?? '');
    const [nuevaPassword, setNuevaPassword] = useState('');
    const [confirmarNuevaPassword, setConfirmarNuevaPassword] = useState('');
    const [mostrarNuevaPassword, setMostrarNuevaPassword] = useState(false);
    const [mostrarConfirmacionPassword, setMostrarConfirmacionPassword] = useState(false);
    const [recuperacionEnviada, setRecuperacionEnviada] = useState(false);

    const correoRecuperacionValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRecuperacion.trim());

    const manejarRecuperacion = async (e: React.SyntheticEvent) => {
        e.preventDefault();
        setMensajeAutenticacion('');
        if (!emailRecuperacion.trim()) {
            setMensajeAutenticacion('Correo electrónico obligatorio');
            return;
        }
        if (!correoRecuperacionValido) {
            setMensajeAutenticacion('Ingresa un correo electrónico válido');
            return;
        }
        setLoading(true);
        try {
            const data = await api.auth.forgotPassword(emailRecuperacion);
            setMensajeAutenticacion(data.message || 'Si el correo está registrado en ORVEX, enviamos un enlace seguro.');
            setRecuperacionEnviada(true);
            setReenvioEn(60);
        } catch (error) {
            setMensajeAutenticacion(mensajeDeError(error, 'No fue posible enviar el enlace. Intenta nuevamente.'));
        } finally {
            setLoading(false);
        }
    };

    const manejarRestablecer = async (e: React.FormEvent) => {
        e.preventDefault();
        setMensajeAutenticacion('');
        if (nuevaPassword !== confirmarNuevaPassword) {
            setMensajeAutenticacion('Las contraseñas no coinciden.');
            return;
        }
        if (nuevaPassword.length < 8) {
            setMensajeAutenticacion('La nueva contraseña debe tener mínimo 8 caracteres.');
            return;
        }
        setLoading(true);
        try {
            const data = await api.auth.resetPassword({
                token: tokenRecuperacion,
                email: emailRecuperacion,
                password: nuevaPassword,
                password_confirmation: confirmarNuevaPassword,
            });
            setMensajeAutenticacion(data.message || 'Contraseña restablecida. Ya puedes iniciar sesión.');
            setRestableciendo(false);
            setRecuperando(false);
        } catch (error) {
            setMensajeAutenticacion(mensajeDeError(error, 'No fue posible restablecer la contraseña.'));
        } finally {
            setLoading(false);
        }
    };

    const manejarLoginSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setMensajeAutenticacion('');
        setLoading(true);
        try {
            const slugRuta = extraerSlugRuta(window.location.pathname);
            const loginContext = esModoAppB2C()
                ? 'mobile_app'
                : slugRuta
                    ? 'storefront'
                    : 'main_web';

            const data = await api.auth.login({
                identifier: emailLogin.trim(),
                password: passwordLogin,
                store_slug: slugRuta,
                login_context: loginContext,
            });

            if (data.requires_2fa) {
                setOtp({
                    email: String(data.email ?? emailLogin),
                    challenge: String(data.challenge_token ?? ''),
                    mensaje: typeof data.message === 'string'
                        ? data.message
                        : 'Hemos enviado un código de verificación de 6 dígitos a tu correo registrado.',
                });
                setReenvioEn(60);
                return;
            }
            if (data.user && data.token) {
                setAuthToken(data.token);
                // Asegurar que la cookie de sesión (HttpOnly) ya esté activa
                // antes de recargar; si no, el /auth/me inicial da 401 y el
                // usuario ve el modal de acceso otra vez.
                for (let intento = 0; intento < 5; intento += 1) {
                    try {
                        const verificacion = await fetch('/api/auth/me', {
                            credentials: 'include',
                            headers: { Accept: 'application/json' },
                        });
                        if (verificacion.ok) break;
                    } catch {
                        // Reintento: la cookie todavía no se ha propagado.
                    }
                    await new Promise(resolve => window.setTimeout(resolve, 120));
                }
                const esB2C = data.user.role === 'customer' || data.user.role === 'b2c'
                    || data.user.role === 'b2b_customer';
                if (esB2C) {
                    // El comprador NO se mueve: conserva la tienda donde estaba
                    // (/ o /tienda/{slug}) y su carrito. Sin recargas ni saltos
                    // a Mi Cuenta; el panel solo se abre si hace clic explícito.
                    onAuthSuccess?.(data as unknown as RespuestaVerificacion);
                    return;
                }
                const destinoBackend =
                    typeof data.redirect_to === 'string' && data.redirect_to.startsWith('/') && !data.redirect_to.startsWith('//')
                        ? data.redirect_to
                        : null;
                const destino = destinoBackend && !/^\/(?:tienda\/)?[^/?#]+$/.test(destinoBackend)
                    ? destinoBackend
                    : data.user.role === 'commissioner' && typeof data.user.commissioner_store?.url === 'string'
                        && data.user.commissioner_store.url.startsWith('/')
                        && !data.user.commissioner_store.url.startsWith('//')
                        && data.redirect_to !== '/'
                        ? data.user.commissioner_store.url
                        : '/';
                window.location.replace(destino);
            } else {
                setMensajeAutenticacion(
                    [
                        data.message || 'No se pudo iniciar sesión. Intenta nuevamente.',
                        data.store_url ? `Abre ${data.store_url} e inicia sesión allí.` : '',
                    ]
                        .filter(Boolean)
                        .join(' ')
                );
            }
        } catch (error) {
            console.error('Error conectando con el servidor:', error);
            setMensajeAutenticacion(mensajeDeError(error, 'No se pudo iniciar sesión. Verifica tus datos e intenta nuevamente.'));
        } finally {
            setLoading(false);
        }
    };

    const enviarRegistro = async (payload: RegisterPayload) => {
        setMensajeAutenticacion('');
        setLoading(true);
        try {
            if (payload.account_type === 'commissioner' && invitacion) {
                const data = await api.auth.acceptInvitation(invitacion.token, {
                    name: payload.name,
                    password: payload.password,
                });
                if (!data.token || !data.user) throw new Error(data.message || 'No fue posible activar la cuenta.');
                setAuthToken(data.token);
                if (onAuthSuccess) onAuthSuccess(data);
                else window.location.replace('/commissioner/dashboard');
                return;
            }

            const data = await api.auth.register({
                ...payload,
                password_confirmation: payload.password,
                website_url: '',
            });
            if (payload.account_type === 'b2b' && data.requires_review) {
                setRegistroConfirmacion(typeof data.message === 'string'
                    ? data.message
                    : '¡Solicitud enviada! Tu ficha comercial ya está en revisión por el equipo ORVEX. Te enviamos confirmación a tu correo.');
                return;
            }
            const user = data.user;
            if (data.token && user
                && typeof user.id === 'number'
                && typeof user.name === 'string'
                && typeof user.email === 'string'
                && typeof user.role === 'string') {
                setAuthToken(data.token);
                if (onAuthSuccess) {
                    onAuthSuccess({
                        message: data.message,
                        token: data.token,
                        user: {
                            id: user.id,
                            name: user.name,
                            email: user.email,
                            role: user.role,
                        },
                    });
                }
                else window.location.replace('/');
                return;
            }
            throw new Error(data.message || 'No fue posible completar el registro.');
        } catch (error) {
            setMensajeAutenticacion(mensajeDeError(error, 'No fue posible enviar la solicitud. Revisa los datos e intenta de nuevo.'));
        } finally {
            setLoading(false);
        }
    };

    if (recuperando || restableciendo) {
        return (
            <div className="auth-screen">
                <AuthBrandPanel />
                <div className="animated-login-card">
                    <div className="auth-heading">
                        <img src={logoUrl} alt={`${settings.brand_name} ${settings.brand_suffix}`} className="auth-mark-img" style={{ height: 38, width: 'auto' }} />
                        <h2>{restableciendo ? 'Restablecer contraseña' : 'Recupera tu acceso'}</h2>
                        <p>{restableciendo ? 'Crea una contraseña nueva de al menos 8 caracteres.' : 'Te enviaremos un enlace válido por 60 minutos a tu correo.'}</p>
                    </div>
                    {recuperacionEnviada && !restableciendo ? (
                        <div role="status" style={{ background: '#ecfdf5', border: '1px solid #d4af37', borderRadius: 12, padding: 18, color: '#14532d', lineHeight: 1.6 }}>
                            <div style={{ fontSize: 30, marginBottom: 6 }}>✉️</div>
                            <strong>Enlace enviado</strong>
                            <p style={{ margin: '8px 0' }}>Revisa tu bandeja de entrada. Si es la primera vez, revisa también Spam o Correo no deseado.</p>
                            <button type="button" disabled={reenvioEn > 0 || loading} onClick={manejarRecuperacion} style={{ background: 'transparent', border: 'none', color: '#166534', padding: 0, fontWeight: 700, cursor: reenvioEn > 0 ? 'not-allowed' : 'pointer' }}>
                                {reenvioEn > 0 ? `Puedes reenviar en ${reenvioEn}s` : 'Reenviar enlace'}
                            </button>
                        </div>
                    ) : null}
                    {!recuperacionEnviada || restableciendo ? <form className="auth-form" onSubmit={restableciendo ? manejarRestablecer : manejarRecuperacion} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                        {restableciendo ? (
                            <>
                                <input type="hidden" value={tokenRecuperacion} readOnly />
                                <label style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#000' }}>Correo electrónico:
                                    <input type="email" value={emailRecuperacion} readOnly required style={{ ...inputStyle, background: '#f5f5f4' }} />
                                </label>
                                <label style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#000' }}>Nueva contraseña:
                                    <div style={{ position: 'relative' }}><input type={mostrarNuevaPassword ? 'text' : 'password'} value={nuevaPassword} onChange={e => setNuevaPassword(e.target.value)} required minLength={8} style={inputStyle} /><button type="button" aria-label={mostrarNuevaPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setMostrarNuevaPassword(value => !value)} style={{ position: 'absolute', right: 8, top: 12, border: 0, background: 'transparent', cursor: 'pointer' }}>{mostrarNuevaPassword ? '🙈' : '👁️'}</button></div>
                                </label>
                                <label style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#000' }}>Confirma la nueva contraseña:
                                    <div style={{ position: 'relative' }}><input type={mostrarConfirmacionPassword ? 'text' : 'password'} value={confirmarNuevaPassword} onChange={e => setConfirmarNuevaPassword(e.target.value)} required minLength={8} style={inputStyle} /><button type="button" aria-label={mostrarConfirmacionPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setMostrarConfirmacionPassword(value => !value)} style={{ position: 'absolute', right: 8, top: 12, border: 0, background: 'transparent', cursor: 'pointer' }}>{mostrarConfirmacionPassword ? '🙈' : '👁️'}</button></div>
                                </label>
                                <div role="status" style={{ fontSize: '0.85rem', color: nuevaPassword.length >= 8 ? '#166534' : '#78716c' }}> {nuevaPassword.length >= 8 ? '✓' : '○'} Mínimo 8 caracteres<br /><span style={{ color: confirmarNuevaPassword && nuevaPassword === confirmarNuevaPassword ? '#166534' : '#78716c' }}>{confirmarNuevaPassword && nuevaPassword === confirmarNuevaPassword ? '✓' : '○'} Las contraseñas coinciden</span></div>
                            </>
                        ) : (
                            <label style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#000' }}>Correo electrónico:
                                <input type="email" value={emailRecuperacion} onChange={e => setEmailRecuperacion(e.target.value)} required style={inputStyle} />
                            </label>
                        )}
                        {mensajeAutenticacion ? <p role="status" style={{ color: '#fbbf24', fontSize: '0.9rem' }}>{mensajeAutenticacion}</p> : null}
                        <button type="submit" disabled={loading} style={{ background: '#fbbf24', color: '#000', fontWeight: 'bold', padding: '14px', borderRadius: '8px', border: 'none', cursor: 'pointer' }}>
                            {loading ? 'PROCESANDO…' : restableciendo ? 'GUARDAR NUEVA CONTRASEÑA' : 'ENVIAR ENLACE'}
                        </button>
                        <button type="button" onClick={() => { setRecuperando(false); setRestableciendo(false); setMensajeAutenticacion(''); }} style={{ background: 'transparent', border: 'none', color: '#fbbf24', cursor: 'pointer' }}>
                            ← Volver al inicio de sesión
                        </button>
                    </form> : null}
                </div>
            </div>
        );
    }

    if (registroConfirmacion) {
        return (
            <div className="auth-screen">
                <AuthBrandPanel />
                <main className="animated-login-card" role="status">
                    <span className="admin-eyebrow">SOLICITUD ENVIADA</span>
                    <h1>Solicitud en Revisión KYB</h1>
                    <p>{registroConfirmacion}</p>
                    <button type="button" onClick={() => { setRegistroConfirmacion(''); setRegistroActivo(false); }}>
                        Continuar al inicio de sesión
                    </button>
                </main>
            </div>
        );
    }

    if (registroActivo && tokenInvitacion && !invitacion && !otp) {
        return (
            <div className="auth-screen">
                <AuthBrandPanel />
                <main className="animated-login-card" role="status">
                    <h1>{mensajeAutenticacion ? 'Invitación no disponible' : 'Cargando invitación…'}</h1>
                    {mensajeAutenticacion && <p>{mensajeAutenticacion}</p>}
                    <button type="button" onClick={() => setRegistroActivo(false)}>Volver al inicio de sesión</button>
                </main>
            </div>
        );
    }

    if (registroActivo && invitacion?.status === 'active' && !otp) {
        return (
            <div className="auth-screen">
                <AuthBrandPanel />
                <main className="animated-login-card">
                    <span className="admin-eyebrow">INVITACIÓN ACTIVADA</span>
                    <h1>Ya formas parte de {invitacion.store.name}</h1>
                    <p>La cuenta {invitacion.email} ya está vinculada con una comisión pactada del {invitacion.commission_rate}%.</p>
                    <button type="button" onClick={() => { setRegistroActivo(false); setEmailLogin(invitacion.email); }}>Iniciar sesión</button>
                </main>
            </div>
        );
    }

    if (registroActivo && !otp) {
        return (
            <RegisterView
                initialEmail={invitacion?.email}
                invitation={invitacion}
                submitting={loading}
                externalError={mensajeAutenticacion}
                onSubmit={enviarRegistro}
                onBackToLogin={() => {
                    setRegistroActivo(false);
                    setMensajeAutenticacion('');
                }}
            />
        );
    }

    return (
        <div className="auth-screen">
            <AuthBrandPanel />
            <div className="animated-login-card">
                <div className="auth-heading">
                    <img src={logoUrl} alt={`${settings.brand_name} ${settings.brand_suffix}`} className="auth-mark-img" style={{ height: 38, width: 'auto' }} />
                    <h2>{registroActivo ? `Solicita tu cuenta ${settings.brand_name}` : `Bienvenido a ${settings.brand_name}`}</h2>
                    <p>{registroActivo ? 'Completa tus datos para solicitar acceso mayorista.' : 'Ingresa con tus credenciales para continuar.'}</p>
                </div>

                {otp ? (
                    <div className="orvex-otp-wrapper">
                    <OtpCodeInput
                        titulo="Verificación en dos pasos"
                        mensaje={otp.mensaje ?? 'Hemos enviado un código de verificación de 6 dígitos a tu correo registrado.'}
                        cargando={loading}
                        error={mensajeAutenticacion}
                        reenvioEn={reenvioEn}
                        onVolver={() => { setOtp(null); setMensajeAutenticacion(''); }}
                        onReenviar={async () => {
                            setMensajeAutenticacion('');
                            try {
                                await api.auth.resend2fa({ challenge_token: otp.challenge });
                                setReenvioEn(60);
                                setMensajeAutenticacion('Te enviamos un nuevo código.');
                            } catch (error) {
                                setMensajeAutenticacion(mensajeDeError(error, 'No fue posible reenviar el código.'));
                            }
                        }}
                        onSubmit={async codigo => {
                            setMensajeAutenticacion('');
                            setLoading(true);
                            try {
                                const data = await api.auth.verify2fa({ challenge_token: otp.challenge, code: codigo });
                                if (data.token && data.user) {
                                    setAuthToken(data.token);
                                    if (onAuthSuccess) {
                                        onAuthSuccess(data);
                                    } else {
                                        window.location.replace('/');
                                    }
                                } else {
                                    setMensajeAutenticacion(data.message || 'No fue posible verificar el código.');
                                }
                            } catch (error) {
                                setMensajeAutenticacion(mensajeDeError(error, 'Código incorrecto o vencido.'));
                            } finally {
                                setLoading(false);
                            }
                        }}
                    />
                    </div>
                ) : (
                <form className="auth-form" onSubmit={manejarLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    <input id="orvex-honeypot" name="website_url" type="text" tabIndex={-1} autoComplete="off" style={{ position: 'absolute', left: '-9999px', opacity: 0 }} aria-hidden="true" />
                    {registroActivo && (
                        <>
                            <div>
                                <label style={{ fontSize: '0.85rem', fontWeight: 'bold', display: 'block', marginBottom: '6px', color: '#000' }}>¿Qué quieres hacer?</label>
                                <select value={tipoRegistro} onChange={e => setTipoRegistro(e.target.value as 'b2b' | 'customer')} style={{ width: '100%', padding: '12px', background: '#fff', color: '#000', border: '1px solid #fbbf24', borderRadius: '8px' }}>
                                    <option value="customer">Comprar gorras para mí</option>
                                    <option value="b2b">Revender ORVEX en mi tienda (B2B)</option>
                                </select>
                                <small style={{ color: '#666', fontSize: '.72rem' }}>
                                    {tipoRegistro === 'customer'
                                        ? 'Tu cuenta queda activa de inmediato. Podrás llenar tu perfil después de ingresar.'
                                        : 'Tu cuenta requiere aprobación del administrador ORVEX.'}
                                </small>
                            </div>
                            <div>
                                <label style={{ fontSize: '0.85rem', fontWeight: 'bold', display: 'block', marginBottom: '6px', color: '#000' }}>Nombre completo:</label>
                                <input type="text" value={registroNombre} onChange={(e) => setRegistroNombre(e.target.value)} required maxLength={255} style={{ width: '100%', padding: '12px', background: '#fff', color: '#000', border: '1px solid #fbbf24', borderRadius: '8px' }} />
                            </div>
                            <div>
                                <label style={{ fontSize: '0.85rem', fontWeight: 'bold', display: 'block', marginBottom: '6px', color: '#000' }}>País:</label>
                                <select value={registroPais} onChange={(e) => { setRegistroPais(e.target.value); setIndicativo(INDICATIVOS[e.target.value] ?? '+57'); }} style={{ width: '100%', padding: '12px', background: '#fff', color: '#000', border: '1px solid #fbbf24', borderRadius: '8px' }}>
                                    <option>Colombia</option>
                                    <option>Venezuela</option>
                                    <option>Ecuador</option>
                                    <option>Panamá</option>
                                </select>
                            </div>
                            <div>
                                <label style={{ fontSize: '0.85rem', fontWeight: 'bold', display: 'block', marginBottom: '6px', color: '#000' }}>Número de teléfono (obligatorio):</label>
                                <div className="auth-phone-row">
                                    <select aria-label="Indicativo del país" value={indicativo} onChange={(e) => setIndicativo(e.target.value)} style={{ padding: '12px', background: '#fff', color: '#000', border: '1px solid #fbbf24', borderRadius: '8px' }}>
                                        {Object.entries(INDICATIVOS).map(([pais, codigo]) => <option key={pais} value={codigo}>{codigo} {pais}</option>)}
                                    </select>
                                    <input type="tel" inputMode="tel" value={registroTelefono} onChange={(e) => setRegistroTelefono(e.target.value)} placeholder="300 123 4567" required maxLength={40} style={{ flex: 1, minWidth: 0, padding: '12px', background: '#fff', color: '#000', border: '1px solid #fbbf24', borderRadius: '8px' }} />
                                </div>
                                <small style={{ color: '#666', fontSize: '.7rem' }}>Tu número se guarda en formato internacional {indicativo}… y es único por cuenta.</small>
                            </div>
                        </>
                    )}
                    <div>
                        <label style={{ fontSize: '0.85rem', fontWeight: 'bold', display: 'block', marginBottom: '6px', color: '#000' }}>
                            {registroActivo ? 'Correo electrónico:' : 'Correo electrónico o número de teléfono'}
                        </label>
                        <input
                            type={registroActivo ? 'email' : 'text'}
                            placeholder={registroActivo ? 'correo@empresa.com' : 'usuario@correo.com o +57 300 123 4567'}
                            value={emailLogin}
                            onChange={(e) => setEmailLogin(e.target.value)}
                            required
                            maxLength={255}
                            style={{ width: '100%', padding: '12px', background: '#fff', color: '#000', border: '1px solid #fbbf24', borderRadius: '8px', outline: 'none' }}
                        />
                    </div>

                    <div>
                        <label style={{ fontSize: '0.85rem', fontWeight: 'bold', display: 'block', marginBottom: '6px', color: '#000' }}>
                            Contraseña:
                        </label>
                        <input
                            type={mostrarPassword ? 'text' : 'password'}
                            placeholder="••••••••"
                            value={passwordLogin}
                            onChange={(e) => setPasswordLogin(e.target.value)}
                            required
                            minLength={registroActivo ? 8 : undefined}
                            style={{ width: '100%', padding: '12px', background: '#fff', color: '#000', border: '1px solid #fbbf24', borderRadius: '8px', outline: 'none' }}
                        />
                        {!registroActivo && (
                            <button
                                type="button"
                                aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                onClick={() => setMostrarPassword((visible) => !visible)}
                                style={{ marginTop: '8px', padding: 0, background: 'transparent', border: 'none', color: '#fbbf24', cursor: 'pointer' }}
                            >
                                {mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                            </button>
                        )}
                    </div>

                    {registroActivo && (
                        <p className={`auth-password-strength ${fortalezaPassword ? 'es-fuerte' : ''}`} role="status">
                            {fortalezaPassword ? '✓ Contraseña segura: 8+ caracteres, letras y números' : 'Mínimo 8 caracteres con letras y números'}
                        </p>
                    )}

                    {registroActivo && (
                        <div>
                            <label style={{ fontSize: '0.85rem', fontWeight: 'bold', display: 'block', marginBottom: '6px', color: '#000' }}>Confirmar contraseña:</label>
                            <input type="password" value={confirmarPassword} onChange={(e) => setConfirmarPassword(e.target.value)} required minLength={8} style={{ width: '100%', padding: '12px', background: '#fff', color: '#000', border: '1px solid #fbbf24', borderRadius: '8px' }} />
                        </div>
                    )}

                    {mensajeAutenticacion && (
                        <p role="status" style={{ color: mensajeAutenticacion.startsWith('Solicitud recibida') ? 'var(--accent)' : 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.5 }}>
                            {mensajeAutenticacion}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        style={{
                            background: '#fbbf24',
                            color: '#000',
                            fontWeight: 'bold',
                            padding: '14px',
                            borderRadius: '8px',
                            border: 'none',
                            cursor: loading ? 'not-allowed' : 'pointer',
                            fontSize: '1rem',
                            marginTop: '10px',
                            opacity: loading ? 0.7 : 1,
                        }}
                    >
                        {loading ? 'PROCESANDO...' : registroActivo ? (tipoRegistro === 'customer' ? 'CREAR MI CUENTA' : 'ENVIAR SOLICITUD B2B') : 'INICIAR SESIÓN'}
                    </button>
                    {registroActivo ? <p className="legal-consent-copy">Al crear tu cuenta, autorizas el tratamiento de tus datos conforme a la <button type="button" onClick={() => onOpenLegal?.('autorizacion-de-tratamiento-de-datos')}>Autorización de tratamiento de datos</button>.</p> : null}

                    <button
                        type="button"
                        onClick={() => {
                            setRegistroActivo(!registroActivo);
                            setMensajeAutenticacion('');
                        }}
                        style={{ background: 'transparent', border: 'none', color: '#fbbf24', cursor: 'pointer', fontSize: '0.9rem' }}
                    >
                        {registroActivo ? 'Ya tengo una cuenta — Iniciar sesión' : `¿Nuevo en ${settings.brand_name}? Crear cuenta`}
                    </button>

                    {!registroActivo ? (
                        <button
                            type="button"
                            onClick={() => { setRecuperando(true); setMensajeAutenticacion(''); }}
                            style={{ background: 'transparent', border: 'none', color: '#fbbf24', cursor: 'pointer', fontSize: '0.85rem' }}
                        >
                            ¿Olvidaste tu contraseña?
                        </button>
                    ) : null}

                    <button
                        type="button"
                        onClick={onBackToStore}
                        style={{ background: 'transparent', border: 'none', color: '#fbbf24', cursor: 'pointer', fontSize: '0.85rem', marginTop: '5px' }}
                    >
                        ← Regresar a la tienda
                    </button>
                </form>
                )}
            </div>
        </div>
    );
}
