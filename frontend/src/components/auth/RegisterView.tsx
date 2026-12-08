import { useEffect, useState, type FormEvent } from 'react';
import {
    ArrowLeft,
    ArrowRight,
    Building2,
    Check,
    Eye,
    EyeOff,
    Globe2,
    ShoppingBag,
    Store,
} from 'lucide-react';
import { AuthBrandPanel } from './AuthBrandPanel';

export type RegisterPayload = {
    account_type: 'customer' | 'b2b' | 'commissioner';
    name: string;
    email: string;
    password: string;
    country: string;
    phone: string;
    dial_code: string;
    store_name?: string;
    store_slug?: string;
    business_stage?: string;
    tax_id?: string;
    city?: string;
    sales_channels?: string[];
    monthly_volume?: string;
    social_url?: string;
    business_description?: string;
    invite_token?: string;
};

export interface RegisterInvitation {
    token: string;
    email: string;
    commission_rate: number;
    status: 'pending' | 'active';
    store: { name: string; slug: string };
}

interface RegisterViewProps {
    onSubmit: (payload: RegisterPayload) => void | Promise<void>;
    onBackToLogin: () => void;
    initialEmail?: string;
    invitation?: RegisterInvitation | null;
    submitting?: boolean;
    externalError?: string;
}

const countries = [
    { name: 'Colombia', code: '+57' },
    { name: 'Venezuela', code: '+58' },
    { name: 'Ecuador', code: '+593' },
    { name: 'Panamá', code: '+507' },
];

const channels = ['Tienda física', 'Instagram / TikTok', 'WhatsApp Business', 'E-commerce propio', 'Fuerza de comisionistas'];

const slugify = (value: string) => value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export function RegisterView({ onSubmit, onBackToLogin, initialEmail = '', invitation = null, submitting = false, externalError = '' }: RegisterViewProps) {
    const [accountType, setAccountType] = useState<'customer' | 'b2b' | 'commissioner'>(invitation ? 'commissioner' : 'customer');
    const [step, setStep] = useState<1 | 2>(1);
    const [name, setName] = useState('');
    const [email, setEmail] = useState(initialEmail);
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [country, setCountry] = useState(countries[0].name);
    const [dialCode, setDialCode] = useState(countries[0].code);
    const [phone, setPhone] = useState('');
    const [storeName, setStoreName] = useState('');
    const [businessStage, setBusinessStage] = useState('');
    const [taxId, setTaxId] = useState('');
    const [city, setCity] = useState('');
    const [salesChannels, setSalesChannels] = useState<string[]>([]);
    const [monthlyVolume, setMonthlyVolume] = useState('');
    const [socialUrl, setSocialUrl] = useState('');
    const [description, setDescription] = useState('');
    const [error, setError] = useState('');
    useEffect(() => {
        if (invitation) {
            setAccountType('commissioner');
            setEmail(invitation.email);
        }
    }, [invitation]);

    const passwordChecks = [
        password.length >= 8,
        /[A-Za-z]/.test(password),
        /\d/.test(password),
        /[^A-Za-z0-9]/.test(password),
    ];
    const passwordStrength = passwordChecks.filter(Boolean).length;
    const passwordIsValid = password.length >= 8
        && /[a-z]/.test(password)
        && /[A-Z]/.test(password)
        && /\d/.test(password)
        && /[^A-Za-z0-9]/.test(password);

    const updateCountry = (value: string) => {
        setCountry(value);
        setDialCode(countries.find(option => option.name === value)?.code ?? '+57');
    };

    const toggleChannel = (channel: string) => {
        setSalesChannels(current => current.includes(channel)
            ? current.filter(item => item !== channel)
            : [...current, channel]);
        setError('');
    };

    const validatePasswords = () => {
        if (!passwordIsValid) {
            setError('Usa una contraseña de al menos 8 caracteres con letras y números.');
            return false;
        }
        if (password !== confirmPassword) {
            setError('Las contraseñas no coinciden.');
            return false;
        }
        return true;
    };

    const handleStepOne = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError('');
        if (!validatePasswords()) return;
        setStep(2);
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError('');
        if (!validatePasswords()) return;
        if (accountType === 'b2b' && salesChannels.length === 0) {
            setError('Selecciona al menos un canal de venta.');
            return;
        }
        if (accountType === 'b2b' && !businessStage) {
            setError('Selecciona la etapa actual del negocio.');
            return;
        }

        const basePayload: RegisterPayload = {
            account_type: accountType,
            name: name.trim(),
            email: email.trim().toLowerCase(),
            password,
            country,
            phone: phone.trim(),
            dial_code: dialCode,
        };

        if (accountType === 'b2b') {
            onSubmit({
                ...basePayload,
                store_name: storeName.trim(),
                store_slug: slugify(storeName),
                business_stage: businessStage,
                tax_id: taxId.trim(),
                city: city.trim(),
                sales_channels: [...salesChannels],
                monthly_volume: monthlyVolume,
                social_url: socialUrl.trim(),
                business_description: description.trim(),
            });
            return;
        }
        if (accountType === 'commissioner' && invitation) {
            onSubmit({ ...basePayload, invite_token: invitation.token });
            return;
        }
        onSubmit(basePayload);
    };

    return (
        <div className="auth-screen orvex-register-screen">
            <style>{`
                .orvex-register-screen {
                    display: grid;
                    grid-template-columns: minmax(280px, .9fr) minmax(420px, 1.1fr);
                    align-items: stretch;
                    gap: clamp(24px, 5vw, 72px);
                    width: min(1180px, 100%);
                    margin-inline: auto;
                    padding: clamp(20px, 4vw, 48px);
                }
                .orvex-register-card {
                    width: 100%;
                    max-width: 700px;
                    min-width: 0;
                    margin: auto;
                    padding: clamp(22px, 4vw, 40px);
                    border: 1px solid var(--border-color, #e5e7eb);
                    border-radius: 22px;
                    background: var(--bg-card, #fff);
                    box-shadow: var(--orvex-shadow, 0 24px 70px rgb(15 23 42 / 12%));
                    color: var(--text-main, #171717);
                }
                .orvex-register-heading { margin-bottom: 24px; }
                .orvex-register-heading img { display: block; max-width: 180px; max-height: 38px; object-fit: contain; object-position: left; }
                .orvex-register-kicker { margin: 20px 0 7px; color: var(--accent, #b88a18); font-size: .68rem; font-weight: 850; letter-spacing: .14em; text-transform: uppercase; }
                .orvex-register-heading h1 { margin: 0; font-size: clamp(1.7rem, 3vw, 2.25rem); letter-spacing: -.045em; line-height: 1.12; }
                .orvex-register-heading p { margin: 9px 0 0; color: var(--text-muted, #6b7280); font-size: .9rem; line-height: 1.55; }
                .orvex-register-profile-label, .orvex-register-label { display: block; margin-bottom: 7px; font-size: .78rem; font-weight: 750; }
                .orvex-register-profiles { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 21px; }
                .orvex-register-profile { display: flex; min-width: 0; align-items: flex-start; gap: 10px; padding: 13px; border: 1px solid var(--border-color, #e5e7eb); border-radius: 13px; background: var(--bg-main, #fff); color: inherit; text-align: left; cursor: pointer; transition: border-color .16s ease, box-shadow .16s ease, transform .16s ease; }
                .orvex-register-profile:hover { transform: translateY(-1px); }
                .orvex-register-profile.is-selected { border-color: var(--accent, #d4af37); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent, #d4af37) 18%, transparent); }
                .orvex-register-profile-icon { display: grid; width: 34px; height: 34px; flex: 0 0 auto; place-items: center; border-radius: 10px; background: color-mix(in srgb, var(--accent, #d4af37) 16%, transparent); color: var(--accent, #a8790a); }
                .orvex-register-profile strong, .orvex-register-profile small { display: block; }
                .orvex-register-profile strong { margin: 1px 0 3px; font-size: .8rem; }
                .orvex-register-profile small { color: var(--text-muted, #6b7280); font-size: .69rem; line-height: 1.4; }
                .orvex-register-form { display: grid; gap: 15px; }
                .orvex-register-field { min-width: 0; }
                .orvex-register-field input, .orvex-register-field select, .orvex-register-field textarea { box-sizing: border-box; width: 100%; min-width: 0; padding: 11px 12px; border: 1px solid var(--border-color, #d1d5db); border-radius: 10px; background: var(--bg-main, #fff); color: var(--text-main, #171717); font: inherit; font-size: .86rem; }
                .orvex-register-field textarea { min-height: 88px; resize: vertical; }
                .orvex-register-field input:focus, .orvex-register-field select:focus, .orvex-register-field textarea:focus { border-color: var(--accent, #d4af37); outline: none; box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent, #d4af37) 20%, transparent); }
                .orvex-register-field input[readonly] { opacity: .76; }
                .orvex-register-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
                .orvex-register-span { grid-column: 1 / -1; }
                .orvex-register-password-wrap { position: relative; }
                .orvex-register-password-wrap input { padding-right: 44px; }
                .orvex-register-eye { position: absolute; top: 50%; right: 9px; display: grid; width: 32px; height: 32px; place-items: center; transform: translateY(-50%); border: 0; border-radius: 8px; background: transparent; color: var(--text-muted, #6b7280); cursor: pointer; }
                .orvex-register-eye:hover { background: color-mix(in srgb, var(--accent, #d4af37) 12%, transparent); }
                .orvex-register-phone { display: grid; grid-template-columns: minmax(130px, .7fr) minmax(0, 1.3fr); gap: 8px; }
                .orvex-register-strength { display: flex; align-items: center; gap: 9px; margin-top: 8px; color: var(--text-muted, #6b7280); font-size: .7rem; }
                .orvex-register-strength-bars { display: flex; flex: 0 0 74px; gap: 3px; }
                .orvex-register-strength-bars span { height: 4px; flex: 1; border-radius: 5px; background: var(--border-color, #e5e7eb); }
                .orvex-register-strength-bars span.active { background: var(--accent, #d4af37); }
                .orvex-register-progress { display: flex; align-items: center; gap: 9px; margin: -4px 0 4px; color: var(--text-muted, #6b7280); font-size: .72rem; font-weight: 700; }
                .orvex-register-progress-line { height: 3px; flex: 1; overflow: hidden; border-radius: 9px; background: var(--border-color, #e5e7eb); }
                .orvex-register-progress-line span { display: block; height: 100%; border-radius: inherit; background: var(--accent, #d4af37); transition: width .2s ease; }
                .orvex-register-slug { margin: 7px 0 0; color: var(--text-muted, #6b7280); font-size: .72rem; overflow-wrap: anywhere; }
                .orvex-register-channels { display: flex; flex-wrap: wrap; gap: 8px; }
                .orvex-register-channel { display: inline-flex; align-items: center; gap: 6px; padding: 8px 10px; border: 1px solid var(--border-color, #e5e7eb); border-radius: 999px; background: var(--bg-main, #fff); color: inherit; font: inherit; font-size: .72rem; cursor: pointer; }
                .orvex-register-channel.is-selected { border-color: var(--accent, #d4af37); background: color-mix(in srgb, var(--accent, #d4af37) 14%, transparent); }
                .orvex-register-error { margin: 0; color: #b91c1c; font-size: .78rem; line-height: 1.45; }
                .orvex-register-actions { display: flex; align-items: center; gap: 10px; margin-top: 2px; }
                .orvex-register-submit, .orvex-register-back, .orvex-register-login { min-height: 46px; border-radius: 10px; font: inherit; font-size: .83rem; font-weight: 800; cursor: pointer; }
                .orvex-register-submit { display: inline-flex; flex: 1; align-items: center; justify-content: center; gap: 8px; border: 0; background: var(--accent, #fbbf24); color: #171717; }
                .orvex-register-submit:hover { filter: brightness(.97); }
                .orvex-register-back { display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 0 14px; border: 1px solid var(--border-color, #e5e7eb); background: transparent; color: inherit; }
                .orvex-register-login { width: 100%; min-height: auto; padding: 6px; border: 0; background: transparent; color: var(--accent, #a8790a); }
                .orvex-register-note { margin: 0; color: var(--text-muted, #6b7280); font-size: .7rem; line-height: 1.5; text-align: center; }
                @media (max-width: 850px) {
                    .orvex-register-screen { grid-template-columns: minmax(0, 1fr); gap: 18px; padding: 20px 14px 36px; }
                    .orvex-register-screen .auth-brand-panel { min-height: 210px; padding: 24px; }
                    .orvex-register-screen .auth-brand-features { display: none; }
                    .orvex-register-card { max-width: 680px; }
                }
                @media (max-width: 520px) {
                    .orvex-register-screen { padding-inline: 10px; }
                    .orvex-register-card { padding: 22px 17px; border-radius: 17px; }
                    .orvex-register-profiles { gap: 7px; }
                    .orvex-register-profile { gap: 7px; padding: 10px 8px; }
                    .orvex-register-profile-icon { width: 29px; height: 29px; }
                    .orvex-register-profile strong { font-size: .72rem; }
                    .orvex-register-profile small { font-size: .64rem; }
                    .orvex-register-grid { grid-template-columns: minmax(0, 1fr); gap: 12px; }
                    .orvex-register-span { grid-column: auto; }
                    .orvex-register-phone { grid-template-columns: minmax(105px, .75fr) minmax(0, 1.25fr); gap: 6px; }
                    .orvex-register-actions { align-items: stretch; }
                }
            `}</style>

            <AuthBrandPanel />

            <main className="orvex-register-card">
                <header className="orvex-register-heading">
                    <p className="orvex-register-kicker">Únete a ORVEX</p>
                    <h1>Crea tu cuenta</h1>
                    <p>Elige cómo quieres comprar y completa tus datos para comenzar.</p>
                </header>

                {invitation ? (
                    <aside className="orvex-register-invitation" style={{ marginBottom: 20, padding: 16, borderRadius: 14, background: '#111827', color: '#fff', border: '1px solid #D97706' }}>
                        <p className="orvex-register-kicker" style={{ marginTop: 0, color: '#EAB308' }}>INVITACIÓN OFICIAL</p>
                        <strong>Invitación de {invitation.store.name}</strong>
                        <p style={{ margin: '6px 0 0', color: '#F5F2EB', fontSize: '.82rem' }}>Comisión pactada: {invitation.commission_rate}%</p>
                    </aside>
                ) : null}
                {!invitation ? <div>
                    <span className="orvex-register-profile-label" id="register-profile-label">¿Qué perfil necesitas?</span>
                    <div className="orvex-register-profiles" role="group" aria-labelledby="register-profile-label">
                        <button
                            type="button"
                            className={`orvex-register-profile ${accountType === 'customer' ? 'is-selected' : ''}`}
                            aria-pressed={accountType === 'customer'}
                            onClick={() => { setAccountType('customer'); setStep(1); setError(''); }}
                        >
                            <span className="orvex-register-profile-icon"><ShoppingBag size={17} /></span>
                            <span><strong>Comprar para mí</strong><small>Acceso B2C al catálogo ORVEX.</small></span>
                        </button>
                        <button
                            type="button"
                            className={`orvex-register-profile ${accountType === 'b2b' ? 'is-selected' : ''}`}
                            aria-pressed={accountType === 'b2b'}
                            onClick={() => { setAccountType('b2b'); setStep(1); setError(''); }}
                        >
                            <span className="orvex-register-profile-icon"><Building2 size={17} /></span>
                            <span><strong>Vender en mi tienda</strong><small>Solicita tu perfil mayorista B2B.</small></span>
                        </button>
                    </div>
                </div> : null}

                {accountType === 'b2b' && (
                    <div className="orvex-register-progress" aria-label={`Paso ${step} de 2`}>
                        <span>Paso {step} de 2</span>
                        <span className="orvex-register-progress-line"><span style={{ width: step === 1 ? '50%' : '100%' }} /></span>
                        <span>{step === 1 ? 'Tu cuenta' : 'Tu negocio'}</span>
                    </div>
                )}

                {accountType === 'b2b' && step === 2 ? (
                    <form className="orvex-register-form" onSubmit={handleSubmit}>
                        <div className="orvex-register-grid">
                            <div className="orvex-register-field orvex-register-span">
                                <label className="orvex-register-label" htmlFor="register-store-name">Nombre de la tienda</label>
                                <input id="register-store-name" value={storeName} onChange={event => setStoreName(event.target.value)} required maxLength={120} autoComplete="organization" placeholder="Ej. Tienda Central" />
                                <p className="orvex-register-slug">Vista previa: orvex.proyectoscampus.top/tienda/{slugify(storeName) || 'tu-tienda'}</p>
                            </div>

                            <div className="orvex-register-field orvex-register-span">
                                <span className="orvex-register-label">Etapa del negocio</span>
                                <div className="orvex-register-channels" role="group" aria-label="Etapa del negocio">
                                    {[
                                        ['company_established', 'Empresa constituida'],
                                        ['active_store', 'Tienda física o virtual activa'],
                                        ['launching', 'Emprendimiento en lanzamiento'],
                                    ].map(([value, label]) => (
                                        <button key={value} type="button" className={`orvex-register-channel ${businessStage === value ? 'is-selected' : ''}`} aria-pressed={businessStage === value} onClick={() => setBusinessStage(value)}>
                                            {businessStage === value && <Check size={13} aria-hidden="true" />}{label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="orvex-register-field">
                                <label className="orvex-register-label" htmlFor="register-tax-id">NIT / identificación tributaria</label>
                                <input id="register-tax-id" value={taxId} onChange={event => setTaxId(event.target.value)} required maxLength={40} autoComplete="off" placeholder="Número de identificación" />
                            </div>
                            <div className="orvex-register-field">
                                <label className="orvex-register-label" htmlFor="register-city">Ciudad</label>
                                <input id="register-city" value={city} onChange={event => setCity(event.target.value)} required maxLength={100} autoComplete="address-level2" placeholder="Tu ciudad" />
                            </div>
                            <div className="orvex-register-field">
                                <label className="orvex-register-label" htmlFor="register-country">País</label>
                                <select id="register-country" value={country} onChange={event => updateCountry(event.target.value)} required>
                                    {countries.map(option => <option key={option.name} value={option.name}>{option.name}</option>)}
                                </select>
                            </div>
                            <div className="orvex-register-field orvex-register-span">
                                <span className="orvex-register-label" id="register-channels-label">¿Dónde vendes actualmente?</span>
                                <div className="orvex-register-channels" role="group" aria-labelledby="register-channels-label">
                                    {channels.map(channel => {
                                        const selected = salesChannels.includes(channel);
                                        return (
                                            <button
                                                key={channel}
                                                type="button"
                                                className={`orvex-register-channel ${selected ? 'is-selected' : ''}`}
                                                aria-pressed={selected}
                                                onClick={() => toggleChannel(channel)}
                                            >
                                                {selected && <Check size={13} aria-hidden="true" />}{channel}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                            <div className="orvex-register-field">
                                <label className="orvex-register-label" htmlFor="register-volume">Volumen mensual aproximado</label>
                                <select id="register-volume" value={monthlyVolume} onChange={event => setMonthlyVolume(event.target.value)} required>
                                    <option value="">Selecciona un rango</option>
                                    <option value="12-50">12 – 50 uds/mes</option>
                                    <option value="50-200">50 – 200 uds/mes</option>
                                    <option value="200+">+200 uds/mes</option>
                                </select>
                            </div>
                            <div className="orvex-register-field">
                                <label className="orvex-register-label" htmlFor="register-social">Red social o sitio web <span style={{ fontWeight: 500, opacity: .7 }}>(opcional)</span></label>
                                <input id="register-social" type="url" value={socialUrl} onChange={event => setSocialUrl(event.target.value)} maxLength={255} placeholder="https://instagram.com/mitienda" />
                            </div>
                            <div className="orvex-register-field orvex-register-span">
                                <label className="orvex-register-label" htmlFor="register-description">Cuéntanos sobre tu negocio <span style={{ fontWeight: 500, opacity: .7 }}>(opcional)</span></label>
                                <textarea id="register-description" value={description} onChange={event => setDescription(event.target.value)} maxLength={1000} placeholder="¿Qué productos vendes y a quiénes?" />
                            </div>
                        </div>
                        {(error || externalError) && <p className="orvex-register-error" role="alert">{error || externalError}</p>}
                        <div className="orvex-register-actions">
                            <button type="button" className="orvex-register-back" onClick={() => { setStep(1); setError(''); }}><ArrowLeft size={16} /> Atrás</button>
                            <button type="submit" className="orvex-register-submit" disabled={submitting}><Store size={17} /> {submitting ? 'Enviando…' : 'Enviar solicitud B2B'}</button>
                        </div>
                        <p className="orvex-register-note">Revisaremos la información de tu negocio para activar tu perfil mayorista.</p>
                    </form>
                ) : (
                    <form className="orvex-register-form" onSubmit={accountType === 'b2b' ? handleStepOne : handleSubmit}>
                        <div className="orvex-register-field">
                            <label className="orvex-register-label" htmlFor="register-name">Nombre completo</label>
                            <input id="register-name" value={name} onChange={event => setName(event.target.value)} required maxLength={255} autoComplete="name" placeholder="Tu nombre y apellido" />
                        </div>
                        <div className="orvex-register-field">
                            <label className="orvex-register-label" htmlFor="register-email">Correo electrónico</label>
                            <input id="register-email" type="email" value={email} onChange={event => setEmail(event.target.value)} required maxLength={255} autoComplete="email" readOnly={Boolean(initialEmail)} placeholder="correo@ejemplo.com" />
                        </div>
                        {accountType === 'b2b' ? <div className="orvex-register-field">
                            <label className="orvex-register-label" htmlFor="register-phone">WhatsApp</label>
                            <div className="orvex-register-phone">
                                <select aria-label="Prefijo telefónico del país" value={dialCode} onChange={event => {
                                    setDialCode(event.target.value);
                                    const matchingCountry = countries.find(option => option.code === event.target.value);
                                    if (matchingCountry) setCountry(matchingCountry.name);
                                }}>
                                    {countries.map(option => <option key={option.code} value={option.code}>{option.code} · {option.name}</option>)}
                                </select>
                                <input id="register-phone" type="tel" inputMode="tel" value={phone} onChange={event => setPhone(event.target.value)} required maxLength={40} autoComplete="tel-national" placeholder="300 123 4567" />
                            </div>
                        </div> : null}
                        <div className="orvex-register-grid">
                            <div className="orvex-register-field">
                                <label className="orvex-register-label" htmlFor="register-password">Contraseña</label>
                                <div className="orvex-register-password-wrap">
                                    <input id="register-password" type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} required minLength={8} autoComplete="new-password" placeholder="Al menos 8 caracteres" />
                                    <button type="button" className="orvex-register-eye" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowPassword(visible => !visible)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                                </div>
                                <div className="orvex-register-strength" aria-live="polite">
                                    <span className="orvex-register-strength-bars" aria-hidden="true">
                                        {passwordChecks.map((checked, index) => <span key={index} className={checked ? 'active' : ''} />)}
                                    </span>
                                    <span>{password.length === 0 ? 'Mínimo 8 caracteres, letras y números' : passwordIsValid ? (passwordStrength >= 4 ? 'Contraseña segura' : 'Contraseña aceptable') : 'Incluye 8 caracteres, letras y números'}</span>
                                </div>
                            </div>
                            <div className="orvex-register-field">
                                <label className="orvex-register-label" htmlFor="register-confirm-password">Confirma tu contraseña</label>
                                <div className="orvex-register-password-wrap">
                                    <input id="register-confirm-password" type={showConfirmPassword ? 'text' : 'password'} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required minLength={8} autoComplete="new-password" placeholder="Repite tu contraseña" />
                                    <button type="button" className="orvex-register-eye" aria-label={showConfirmPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowConfirmPassword(visible => !visible)}>{showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                                </div>
                            </div>
                        </div>
                        {(error || externalError) && <p className="orvex-register-error" role="alert">{error || externalError}</p>}
                        <button type="submit" className="orvex-register-submit" disabled={submitting}>
                            {submitting ? 'Enviando…' : accountType === 'b2b' ? <>Continuar con mi negocio <ArrowRight size={17} /></> : accountType === 'commissioner' ? <>Activar cuenta de comisionista <ArrowRight size={17} /></> : <>Crear cuenta B2C <ArrowRight size={17} /></>}
                        </button>
                    </form>
                )}

                {!invitation ? <button type="button" className="orvex-register-login" onClick={onBackToLogin}><ArrowLeft size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />Ya tengo una cuenta · Iniciar sesión</button> : null}
                <p className="orvex-register-note"><Globe2 size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />Un solo lugar para impulsar tu negocio.</p>
            </main>
        </div>
    );
}
