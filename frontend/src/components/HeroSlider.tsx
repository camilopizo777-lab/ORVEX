import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react';
import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Campaign } from './OrvexCampaignCarousel';

interface HeroSliderProps {
    campaigns: Campaign[];
    onCategory: (category: string) => void;
}

export function HeroSlider({ campaigns, onCategory }: HeroSliderProps) {
    const reduceMotion = useReducedMotion() ?? false;
    const [active, setActive] = useState(0);
    const [paused, setPaused] = useState(false);
    const touchStart = useRef<number | null>(null);
    const slides = campaigns.filter(Boolean);

    useEffect(() => {
        setActive(current => Math.min(current, Math.max(0, slides.length - 1)));
        if (slides.length < 2 || paused) return;
        const timer = window.setInterval(() => setActive(current => (current + 1) % slides.length), 6000);
        return () => window.clearInterval(timer);
    }, [paused, slides.length]);

    if (slides.length === 0) {
        return (
            <section className="mt-4 flex min-h-[260px] w-full items-end rounded-2xl bg-gray-900 p-6 text-white shadow-2xl sm:min-h-[340px]" aria-label="ORVEX gorras mayoristas">
                <div><p className="text-xs font-bold tracking-[0.3em] text-[#D4AF37]">ORVEX · MAYORISTA DE GORRAS</p><h1 className="mt-2 text-3xl font-black sm:text-5xl">Gorras que mueven tu negocio.</h1></div>
            </section>
        );
    }

    const campaign = slides[active];
    const move = (delta: number) => setActive(current => (current + delta + slides.length) % slides.length);

    return (
        <section
            className="relative mt-4 min-h-[260px] w-full overflow-hidden rounded-2xl bg-gray-950 shadow-2xl sm:min-h-[390px]"
            aria-label="Ofertas destacadas de gorras"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onTouchStart={event => { touchStart.current = event.touches[0]?.clientX ?? null; }}
            onTouchEnd={event => {
                if (touchStart.current === null) return;
                const delta = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current;
                if (Math.abs(delta) > 40) move(delta > 0 ? -1 : 1);
                touchStart.current = null;
            }}
            onKeyDown={event => { if (event.key === 'ArrowLeft') move(-1); if (event.key === 'ArrowRight') move(1); }}
            tabIndex={0}
        >
            {slides.map((slide, index) => (
                <motion.article
                    key={slide.id}
                    className="absolute inset-0"
                    initial={false}
                    animate={{ opacity: index === active ? 1 : 0, scale: index === active ? 1 : 1.03 }}
                    transition={{ duration: reduceMotion ? 0 : 0.55 }}
                    aria-hidden={index !== active}
                >
                    {slide.image_url ? <img className="h-full w-full object-cover" src={slide.image_url} alt={slide.image_alt || slide.title} /> : null}
                    <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/35 to-transparent" />
                </motion.article>
            ))}
            <motion.div className="relative z-10 flex min-h-[260px] max-w-2xl flex-col justify-end p-6 text-white sm:min-h-[390px] sm:p-10" initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.4 }}>
                <span className="text-xs font-bold tracking-[0.3em] text-[#D4AF37]">ORVEX · MAYORISTA DE GORRAS</span>
                <h1 className="mt-2 text-3xl font-black leading-tight sm:text-5xl">{campaign.title}</h1>
                {campaign.subtitle ? <p className="mt-3 max-w-lg text-sm text-white/85 sm:text-base">{campaign.subtitle}</p> : null}
                {campaign.destination_type === 'url' && campaign.destination_url ? (
                    <a href={campaign.destination_url} className="mt-5 inline-flex w-fit items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-3 text-sm font-bold text-gray-950 transition hover:bg-yellow-300">{campaign.button_text}<ExternalLink size={16} /></a>
                ) : campaign.category ? (
                    <button type="button" className="mt-5 inline-flex w-fit items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-3 text-sm font-bold text-gray-950 transition hover:bg-yellow-300" onClick={() => onCategory(campaign.category!.name)}>{campaign.button_text}<ArrowRight size={16} /></button>
                ) : null}
            </motion.div>
            <button type="button" className="absolute left-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/80 p-2 text-gray-900 transition-transform hover:scale-110" onClick={() => move(-1)} aria-label="Banner anterior"><ArrowLeft size={18} /></button>
            <button type="button" className="absolute right-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/80 p-2 text-gray-900 transition-transform hover:scale-110" onClick={() => move(1)} aria-label="Banner siguiente"><ArrowRight size={18} /></button>
            <div className="absolute bottom-4 left-5 z-20 flex items-center gap-2">
                <button type="button" className="rounded-full bg-black/45 p-2 text-white transition hover:bg-black/70" onClick={() => setPaused(current => !current)} aria-label={paused ? 'Reanudar carrusel' : 'Pausar carrusel'}>{paused ? <Play size={13} /> : <Pause size={13} />}</button>
                <div className="flex gap-1.5" aria-label="Seleccionar banner">
                    {slides.map((slide, index) => <button key={slide.id} type="button" className={`h-1.5 rounded-full transition-all ${index === active ? 'w-7 bg-[#D4AF37]' : 'w-2 bg-white/70'}`} onClick={() => setActive(index)} aria-label={`Ver banner ${index + 1}`} aria-current={index === active ? 'true' : undefined} />)}
                </div>
            </div>
            <span className="absolute bottom-4 right-5 z-20 rounded-full bg-black/45 px-3 py-1 text-xs font-semibold tracking-widest text-white">{String(active + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}</span>
        </section>
    );
}
