import { useState, type FormEvent } from 'react';
import { apiFetch, mensajeDeError } from '../../services/api';

export const LEGAL_SECTIONS = [
    { slug: 'terminos-y-condiciones', title: 'Términos y condiciones' },
    { slug: 'politica-de-privacidad', title: 'Política de privacidad' },
    { slug: 'politica-de-tratamiento-de-datos', title: 'Política de tratamiento de datos' },
    { slug: 'politica-de-cookies', title: 'Política de cookies' },
    { slug: 'aviso-de-privacidad', title: 'Aviso de privacidad' },
    { slug: 'autorizacion-de-tratamiento-de-datos', title: 'Autorización de tratamiento de datos' },
    { slug: 'derechos-del-consumidor', title: 'Derechos del consumidor' },
    { slug: 'solicitud-de-eliminacion-de-datos', title: 'Solicitud de eliminación de datos' },
] as const;

export type LegalSlug = typeof LEGAL_SECTIONS[number]['slug'];

interface LegalCenterViewProps {
    slug: LegalSlug;
    onNavigate: (slug: LegalSlug) => void;
    onClose: () => void;
}

interface DeletionReceipt {
    radicado: string;
    created_at: string;
}

const content: Record<Exclude<LegalSlug, 'solicitud-de-eliminacion-de-datos'>, { intro: string; sections: { title: string; body: string }[] }> = {
    'terminos-y-condiciones': {
        intro: 'Estos términos describen el uso del marketplace ORVEX, que conecta compradores con el catálogo central y tiendas independientes.',
        sections: [
            { title: 'Cuentas y compras mayoristas', body: 'El acceso a precios y funciones mayoristas puede requerir registro, validación y aprobación comercial. El usuario debe entregar información exacta y proteger sus credenciales.' },
            { title: 'Marketplace y tiendas aliadas', body: 'ORVEX opera el catálogo central y facilita tiendas aliadas administradas por terceros. Cada subtienda gestiona sus existencias, condiciones comerciales, confirmaciones y atención de pedidos.' },
            { title: 'Precios, pagos y envíos', body: 'Los precios se muestran según el mercado y la moneda configurada (COP, VES o USD); las tasas y condiciones aplicables se informan en el pedido. Los pagos con Wompi solo se consideran confirmados tras verificación del proveedor. Cuando esté disponible, el despacho puede coordinarse mediante 99 Envíos y está sujeto a cobertura y confirmación.' },
        ],
    },
    'politica-de-privacidad': {
        intro: 'ORVEX usa los datos necesarios para crear cuentas, atender compras y prestar soporte, con medidas razonables de seguridad y acceso limitado.',
        sections: [
            { title: 'Datos que podemos recolectar', body: 'Identificación y nombre, correo, teléfono, dirección de entrega y datos de ubicación requeridos para normalizar direcciones DANE, historial de pedidos, pagos y comunicaciones de soporte.' },
            { title: 'Seguridad y conservación', body: 'La plataforma implementa cookies HttpOnly de sesión cuando aplica, protección CSRF, cifrado en tránsito y controles de acceso. Conservamos los datos durante el tiempo necesario para los fines comerciales y obligaciones legales aplicables.' },
            { title: 'No comercialización', body: 'ORVEX no vende ni comercializa bases de datos personales. Los datos se comparten solo cuando es necesario para prestar el servicio, cumplir obligaciones legales o procesar pagos y logística.' },
        ],
    },
    'politica-de-tratamiento-de-datos': {
        intro: 'Esta política se formula conforme a la Ley 1581 de 2012 y el Decreto 1377 de 2013, sujetos a las normas vigentes y a la operación real del servicio.',
        sections: [
            { title: 'Responsable y finalidades', body: 'Responsable informado: ORVEX · Ibagué, Tolima. Los datos se tratan para autenticación, gestión de pedidos, comprobantes y facturación cuando corresponda, logística, seguridad de cuenta (incluida autenticación de dos factores cuando esté habilitada) y soporte.' },
            { title: 'Derechos del titular', body: 'El titular puede solicitar acceso, actualización o rectificación, presentar consultas o reclamos, pedir supresión y revocar la autorización cuando proceda, con las limitaciones legales aplicables.' },
            { title: 'Canales de atención', body: 'Para ejercer estos derechos usa el formulario de eliminación y revocatoria de este Centro Legal o los canales de soporte oficiales disponibles dentro de ORVEX. Las solicitudes se validan para proteger al titular.' },
        ],
    },
    'politica-de-cookies': {
        intro: 'ORVEX utiliza almacenamiento técnico para mantener segura la sesión y recordar preferencias de navegación.',
        sections: [
            { title: 'Cookies esenciales', body: 'laravel_session mantiene la sesión del usuario cuando la autenticación por cookies está habilitada. XSRF-TOKEN permite validar solicitudes frente a ataques CSRF. Son cookies técnicas necesarias para el funcionamiento seguro.' },
            { title: 'Almacenamiento local', body: 'El navegador puede guardar en localStorage preferencias de interfaz, moneda seleccionada y estado del carrito para facilitar la experiencia. Puedes borrar estos datos desde la configuración del navegador; esto puede cerrar la sesión o vaciar preferencias guardadas.' },
        ],
    },
    'aviso-de-privacidad': {
        intro: 'ORVEX, con operación informada en Ibagué, Tolima, trata datos personales para gestionar cuentas, compras, pagos, logística y atención al cliente.',
        sections: [
            { title: 'Derechos y consultas', body: 'El titular puede conocer, actualizar y rectificar sus datos, solicitar prueba de autorización, presentar consultas o reclamos y, cuando proceda, solicitar supresión o revocar la autorización.' },
            { title: 'Política integral y canales', body: 'La política integral de tratamiento está disponible en la sección “Política de tratamiento de datos” de este Centro Legal. Para atención, utiliza los canales oficiales de soporte publicados dentro de ORVEX.' },
        ],
    },
    'autorizacion-de-tratamiento-de-datos': {
        intro: 'Al registrarse o realizar una compra, la persona titular declara haber recibido información sobre el tratamiento y autoriza de forma previa, expresa e informada a ORVEX para tratar sus datos personales conforme a la Política de tratamiento de datos.',
        sections: [
            { title: 'Alcance de la autorización', body: 'La autorización comprende la recolección, almacenamiento, uso, circulación restringida y supresión de los datos estrictamente necesarios para crear y proteger la cuenta, gestionar pedidos y pagos, emitir comprobantes, coordinar entregas y atender solicitudes.' },
            { title: 'Derechos del titular', body: 'La autorización no elimina los derechos legales de acceso, rectificación, consulta, reclamo, revocatoria y supresión cuando sean procedentes. El titular puede utilizar el formulario de esta sección para solicitar revocatoria o eliminación.' },
        ],
    },
    'derechos-del-consumidor': {
        intro: 'La información se ofrece como orientación general sobre compras no presenciales en Colombia, de acuerdo con la Ley 1480 de 2011. La aplicación concreta depende de las circunstancias y excepciones legales.',
        sections: [
            { title: 'Retracto', body: 'En los casos previstos para ventas a distancia, el consumidor puede ejercer el derecho de retracto dentro de los cinco (5) días hábiles siguientes a la entrega del bien, sujeto a las excepciones y condiciones establecidas en la ley.' },
            { title: 'Garantía y reversión del pago', body: 'Los productos cuentan con la garantía legal aplicable según el tipo de bien. La reversión del pago procede únicamente en los supuestos, canales y plazos previstos por la normativa vigente para pagos electrónicos.' },
            { title: 'Autoridad de protección', body: 'Puedes consultar información y canales de atención de la Superintendencia de Industria y Comercio en su sitio oficial: sic.gov.co.' },
        ],
    },
};

export function LegalCenterView({ slug, onNavigate, onClose }: LegalCenterViewProps) {
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [requestType, setRequestType] = useState('eliminacion_total');
    const [details, setDetails] = useState('');
    const [confirmed, setConfirmed] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [receipt, setReceipt] = useState<DeletionReceipt | null>(null);
    const active = LEGAL_SECTIONS.find(section => section.slug === slug) ?? LEGAL_SECTIONS[0];
    const page = slug === 'solicitud-de-eliminacion-de-datos' ? null : content[slug];

    const submitDeletionRequest = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError('');
        setSubmitting(true);
        try {
            const response = await apiFetch('/api/public/data-deletion-requests', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ full_name: fullName, email, request_type: requestType, details, identity_confirmed: confirmed }),
            });
            const result = await response.json() as { radicado?: string; created_at?: string; message?: string; errors?: Record<string, string[]> };
            if (!response.ok) {
                const validationMessage = result.errors ? Object.values(result.errors).flat()[0] : undefined;
                throw new Error(validationMessage ?? result.message ?? 'No se pudo radicar la solicitud. Intenta nuevamente.');
            }
            if (!result.radicado || !result.created_at) throw new Error('El servidor no devolvió el comprobante esperado.');
            setReceipt({ radicado: result.radicado, created_at: result.created_at });
        } catch (submitError) {
            setError(mensajeDeError(submitError, 'No se pudo radicar la solicitud.'));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <main className="legal-center">
            <header className="legal-center-header">
                <button type="button" className="legal-back" onClick={onClose}>← Volver a ORVEX</button>
                <p>ORVEX · CENTRO LEGAL</p>
                <h1>Información legal y privacidad</h1>
                <span>Consulta nuestras políticas y ejerce tus derechos como titular o consumidor.</span>
            </header>
            <div className="legal-center-layout">
                <nav className="legal-center-nav" aria-label="Documentos legales ORVEX">
                    {LEGAL_SECTIONS.map(section => <button key={section.slug} type="button" onClick={() => onNavigate(section.slug)} aria-current={section.slug === active.slug ? 'page' : undefined}>{section.title}</button>)}
                </nav>
                <article className="legal-document">
                    <span className="legal-document-kicker">ORVEX · INFORMACIÓN INSTITUCIONAL</span>
                    <h2>{active.title}</h2>
                    {page ? <>
                        <p className="legal-document-intro">{page.intro}</p>
                        {page.sections.map(section => <section key={section.title}><h3>{section.title}</h3><p>{section.body}</p></section>)}
                        {slug === 'derechos-del-consumidor' && <a className="legal-external-link" href="https://www.sic.gov.co/" target="_blank" rel="noopener noreferrer">Visitar la Superintendencia de Industria y Comercio ↗</a>}
                        {slug === 'politica-de-tratamiento-de-datos' && <button className="legal-inline-link" type="button" onClick={() => onNavigate('solicitud-de-eliminacion-de-datos')}>Solicitar eliminación o revocatoria de datos</button>}
                    </> : <>
                        <p className="legal-document-intro">Solicita la eliminación de tus datos o la revocatoria de autorización. ORVEX verificará tu identidad antes de procesar la solicitud.</p>
                        {receipt ? <div className="legal-receipt" role="status"><strong>Solicitud radicada correctamente</strong><span>Número de radicado</span><b>{receipt.radicado}</b><p>Conserva este código para consultar tu solicitud. ORVEX responderá en un plazo de hasta 15 días hábiles, sujeto a los términos y prórrogas previstos por la Ley 1581 de 2012.</p><time dateTime={receipt.created_at}>{new Date(receipt.created_at).toLocaleString('es-CO')}</time></div> : <form className="legal-deletion-form" onSubmit={submitDeletionRequest}>
                            <label>Nombre completo del titular<input required minLength={2} maxLength={180} value={fullName} onChange={event => setFullName(event.target.value)} autoComplete="name" /></label>
                            <label>Correo electrónico registrado en ORVEX<input required type="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" /></label>
                            <label>Tipo de solicitud<select value={requestType} onChange={event => setRequestType(event.target.value)}><option value="eliminacion_total">Eliminación total de cuenta y datos personales</option><option value="revocatoria_autorizacion">Revocatoria de autorización de tratamiento</option><option value="supresion_marketing">Supresión de historial de contacto/marketing</option></select></label>
                            <label>Motivo o detalle adicional (opcional)<textarea rows={4} maxLength={2000} value={details} onChange={event => setDetails(event.target.value)} /></label>
                            <label className="legal-confirmation"><input required type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} /><span>Confirmo que soy el titular de los datos o estoy facultado legalmente para presentar esta solicitud.</span></label>
                            {error ? <p className="legal-form-error" role="alert">{error}</p> : null}
                            <button type="submit" disabled={submitting}>{submitting ? 'Radicando solicitud…' : 'Enviar solicitud'}</button>
                            <small>La eliminación puede estar sujeta a obligaciones legales de conservación de registros comerciales o contables.</small>
                        </form>}
                    </>}
                    <p className="legal-disclaimer">Esta información es institucional y general; no constituye asesoría jurídica individual.</p>
                </article>
            </div>
        </main>
    );
}
