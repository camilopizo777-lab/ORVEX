import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

export interface Campaign {
    id: number;
    internal_name?: string;
    title: string;
    subtitle?: string | null;
    description?: string | null;
    image_url?: string | null;
    image_alt?: string | null;
    button_text: string;
    destination_type: 'category' | 'url';
    destination_url?: string | null;
    category?: { name: string; slug: string } | null;
    status?: string;
    position?: number;
    starts_at?: string | null;
    ends_at?: string | null;
    product_category_id?: number | null;
}

interface Props {
    campaigns: Campaign[];
    onCategory: (category: string) => void;
}

export function OrvexCampaignCarousel({ campaigns, onCategory }: Props) {
    const reduceMotion = useReducedMotion() ?? false;
    const [active, setActive] = useState(0);
    const touchStart = useRef<number | null>(null);
    const visible = useMemo(() => campaigns.filter(Boolean), [campaigns]);
    useEffect(() => setActive(current => Math.min(current, Math.max(0, visible.length - 1))), [visible.length]);

    if (visible.length === 0) return null;
    const move = (delta: number) => setActive(current => (current + delta + visible.length) % visible.length);
    const hrefFor = (campaign: Campaign) => campaign.destination_type === 'url' ? campaign.destination_url ?? '#' : undefined;

    return (
        <section className="orvex-campaign-section" aria-labelledby="campaign-carousel-title">
            <div className="campaign-section-heading">
                <div><span className="marketplace-hero-eyebrow"><span /> ORVEX · CAMPAÑAS DESTACADAS</span><h2 id="campaign-carousel-title">Descubre lo que mueve tu negocio.</h2></div>
                <span className="campaign-count">{String(active + 1).padStart(2, '0')} / {String(visible.length).padStart(2, '0')}</span>
            </div>
            <div
                className="orvex-campaign-carousel"
                role="region"
                aria-roledescription="carrusel"
                aria-label="Campañas destacadas"
                tabIndex={0}
                onKeyDown={event => { if (event.key === 'ArrowLeft') move(-1); if (event.key === 'ArrowRight') move(1); }}
                onTouchStart={event => { touchStart.current = event.touches[0]?.clientX ?? null; }}
                onTouchEnd={event => { if (touchStart.current === null) return; const delta = event.changedTouches[0].clientX - touchStart.current; if (Math.abs(delta) > 40) move(delta > 0 ? -1 : 1); touchStart.current = null; }}
            >
                {visible.map((campaign, index) => {
                    const offset = (index - active + visible.length) % visible.length;
                    const signedOffset = offset > visible.length / 2 ? offset - visible.length : offset;
                    const isActive = signedOffset === 0;
                    const distance = Math.min(Math.abs(signedOffset), 2);
                    return (
                        <motion.article
                            key={campaign.id}
                            className={`campaign-card campaign-card-${isActive ? 'active' : 'side'}`}
                            animate={{
                                x: `${signedOffset * 57}%`,
                                scale: isActive ? 1 : 0.84 - distance * 0.035,
                                rotateY: signedOffset * -14,
                                opacity: isActive ? 1 : distance === 1 ? 0.72 : 0.38,
                                zIndex: 10 - distance,
                            }}
                            transition={{ duration: reduceMotion ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }}
                            aria-hidden={!isActive}
                        >
                            <div className="campaign-card-media">
                                {campaign.image_url ? <img src={campaign.image_url} alt={campaign.image_alt || campaign.title} decoding="async" loading={isActive ? 'eager' : 'lazy'} /> : <span className="campaign-placeholder-mark">ORVEX <b>B2B</b></span>}
                                <span className="campaign-card-shine" aria-hidden="true" />
                            </div>
                            {isActive && <motion.div
                                className="campaign-card-content"
                                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: reduceMotion ? 0 : 0.28, delay: reduceMotion ? 0 : 0.12 }}
                            >
                                <span className="campaign-card-kicker">{campaign.category?.name ?? 'CAMPAÑA ORVEX'}</span>
                                <h3>{campaign.title}</h3>
                                {campaign.subtitle && <p className="campaign-card-subtitle">{campaign.subtitle}</p>}
                                {campaign.description && <p className="campaign-card-description">{campaign.description}</p>}
                                {(hrefFor(campaign) || campaign.category) ? (
                                    campaign.destination_type === 'url' ? <a className="campaign-card-cta" href={hrefFor(campaign)!}>{campaign.button_text}<ExternalLink size={15} /></a> : <button type="button" className="campaign-card-cta" onClick={() => onCategory(campaign.category!.name)}>{campaign.button_text}<ArrowRight size={15} /></button>
                                ) : <span className="campaign-card-unavailable">Destino pendiente de configuración</span>}
                            </motion.div>}
                        </motion.article>
                    );
                })}
                <button type="button" className="campaign-arrow campaign-arrow-left" onClick={() => move(-1)} aria-label="Campaña anterior"><ArrowLeft size={19} /></button>
                <button type="button" className="campaign-arrow campaign-arrow-right" onClick={() => move(1)} aria-label="Campaña siguiente"><ArrowRight size={19} /></button>
            </div>
            <div className="campaign-carousel-footer">
                <div className="campaign-indicators" aria-label="Seleccionar campaña">{visible.map((campaign, index) => <button key={campaign.id} type="button" className={index === active ? 'is-active' : ''} onClick={() => setActive(index)} aria-label={`Ir a campaña ${index + 1}`} aria-current={index === active ? 'true' : undefined} />)}</div>
                <span>Usa las flechas, el teclado o desliza para explorar</span>
            </div>
        </section>
    );
}
