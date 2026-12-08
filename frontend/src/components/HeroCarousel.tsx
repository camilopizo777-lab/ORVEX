import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { useBranding } from '../store/BrandingContext';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export interface BannerSlide {
    id: string;
    title: string;
    subtitle: string;
    image: string;
    imageAlt: string;
    actionLabel: string;
    category?: string;
    /** Video opcional (MP4/WebM) mostrado a pantalla completa dentro del banner. */
    video?: string;
    custom?: boolean;
}

interface HeroCarouselProps {
    slides: BannerSlide[];
    onCategory: (category: string) => void;
    onCustomize?: () => void;
}

export function HeroCarousel({ slides, onCategory, onCustomize }: HeroCarouselProps) {
    const { settings } = useBranding();
    const reduceMotion = useReducedMotion() ?? false;
    const [activeIndex, setActiveIndex] = useState(0);
    const [paused, setPaused] = useState(false);
    const [imageReady, setImageReady] = useState(false);
    const [imageFailed, setImageFailed] = useState(false);
    const [videoFailed, setVideoFailed] = useState(false);
    const videoRef = useRef<HTMLVideoElement>(null);
    const sectionRef = useRef<HTMLElement>(null);
    const mediaRef = useRef<HTMLDivElement>(null);
    const touchStart = useRef<number | null>(null);
    const safeSlides = slides.filter(Boolean);

    // Parallax cinematográfico: useGSAP crea un gsap.context y revierte
    // tweens/ScrollTriggers automáticamente al desmontar (sin memory leaks).
    useGSAP(() => {
        if (reduceMotion || !mediaRef.current || !sectionRef.current) return;
        gsap.fromTo(mediaRef.current,
            { yPercent: -6, scale: 1.1 },
            {
                yPercent: 10,
                scale: 1.1,
                ease: 'none',
                scrollTrigger: {
                    trigger: sectionRef.current,
                    start: 'top top',
                    end: 'bottom top',
                    scrub: 1,
                    invalidateOnRefresh: true,
                },
            },
        );
        ScrollTrigger.refresh();
    }, { scope: sectionRef, dependencies: [reduceMotion] });

    useEffect(() => {
        setActiveIndex(current => Math.min(current, Math.max(0, safeSlides.length - 1)));
        if (paused || safeSlides.length < 2) return;
        const timer = window.setInterval(() => {
            setActiveIndex(current => (current + 1) % safeSlides.length);
        }, 6500);
        return () => window.clearInterval(timer);
    }, [paused, safeSlides.length]);

    useEffect(() => {
        setImageReady(false);
        setImageFailed(false);
        setVideoFailed(false);
        const nextSlide = safeSlides[(activeIndex + 1) % safeSlides.length];
        if (!nextSlide) return;
        const preload = new Image();
        preload.src = nextSlide.image;
    }, [activeIndex, safeSlides]);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;
        // React solo asigna la propiedad `muted`; el navegador evalúa el atributo
        // al decidir si permite el autoplay. Lo forzamos antes de reproducir.
        video.muted = true;
        video.defaultMuted = true;
        video.setAttribute('muted', '');
        // Se respeta `reduceMotion` en las transiciones, pero los videos se
        // reproducen igual: son contenido promocional explícito del carrusel.
        const attemptPlay = () => {
            const playPromise = video.play();
            if (!playPromise) return;
            void playPromise.catch(() => {
                // Si el navegador bloquea el autoplay, el usuario puede tocar el video.
            });
        };
        if (video.readyState >= 2) {
            attemptPlay();
        } else {
            video.addEventListener('loadeddata', attemptPlay, { once: true });
        }
        return () => video.removeEventListener('loadeddata', attemptPlay);
    }, [activeIndex]);

    if (!safeSlides.length) return null;

    const move = (offset: number) => {
        setActiveIndex(current => (current + offset + safeSlides.length) % safeSlides.length);
    };
    const activeSlide = safeSlides[activeIndex];

    return (
        <section
            ref={sectionRef}
            className="relative mt-4 h-[320px] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#121214] shadow-[0_24px_70px_-28px_rgba(0,0,0,0.85)] sm:h-auto sm:aspect-[2.4/1]"
            aria-label="Campañas promocionales ORVEX"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onTouchStart={event => { touchStart.current = event.touches[0]?.clientX ?? null; }}
            onTouchEnd={event => {
                if (touchStart.current === null) return;
                const delta = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current;
                if (Math.abs(delta) > 40) move(delta > 0 ? -1 : 1);
                touchStart.current = null;
            }}
        >
            <AnimatePresence initial={false} mode="sync">
                <motion.div
                    key={activeSlide.id}
                    ref={mediaRef}
                    className="absolute inset-0"
                    initial={{ opacity: 0, scale: reduceMotion ? 1 : 1.025 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.55 }}
                >
                    {!activeSlide.video && !imageReady && !imageFailed ? <div className="absolute inset-0 animate-pulse bg-[#18181B]" aria-label="Cargando promoción" /> : null}
                    {imageFailed || videoFailed ? (
                        <div className="absolute inset-0 grid place-items-center bg-[#18181B] text-center text-white">
                            <div><strong className="text-2xl font-black tracking-[0.18em] text-[#FACC15]">ORVEX</strong><p className="mt-2 text-xs text-white/60">Promoción temporalmente no disponible</p></div>
                        </div>
                    ) : activeSlide.video ? (
                        <video
                            ref={videoRef}
                            className="orvex-hero-media h-full w-full bg-[#18181B] object-contain object-center sm:object-cover sm:object-bottom"
                            src={activeSlide.video}
                            poster={activeSlide.image}
                            autoPlay
                            muted
                            loop
                            playsInline
                            preload="auto"
                            aria-hidden="true"
                            onClick={() => {
                                const playPromise = videoRef.current?.play();
                                if (playPromise) void playPromise.catch(() => {});
                            }}
                            onError={() => setVideoFailed(true)}
                        />
                    ) : (
                        <img className={`orvex-hero-media h-full w-full object-contain object-center transition-opacity duration-300 sm:object-cover sm:object-bottom ${imageReady ? 'opacity-100' : 'opacity-0'}`} src={activeSlide.image} alt={activeSlide.imageAlt} loading="eager" fetchPriority="high" decoding="async" onLoad={() => setImageReady(true)} onError={() => setImageFailed(true)} />
                    )}
                    {!activeSlide.video ? (
                        <div className="absolute inset-0 bg-gradient-to-r from-[#121214]/90 via-[#121214]/40 to-transparent" />
                    ) : null}
                </motion.div>
            </AnimatePresence>

            {/* Velo de lectura: abajo en móvil (el video trae texto propio),
                de izquierda a derecha en escritorio. */}
            <div
                className="absolute inset-0 z-[1] bg-gradient-to-t from-[#08080A]/85 via-[#08080A]/35 to-transparent sm:bg-[radial-gradient(ellipse_70%_100%_at_0%_50%,rgba(8,8,10,0.92),rgba(8,8,10,0.45)_45%,transparent_80%)]"
                aria-hidden="true"
            />
            <div
                className="absolute inset-x-0 top-0 z-[1] h-44 bg-gradient-to-b from-[#08080A]/90 to-transparent sm:hidden"
                aria-hidden="true"
            />

            <div
                className="relative z-10 flex h-full max-w-2xl flex-col justify-end p-4 text-white sm:p-10"
                style={activeSlide.video ? { textShadow: '0 2px 14px rgba(0,0,0,0.95), 0 1px 4px rgba(0,0,0,0.9)' } : undefined}
            >
                <div className="mx-9 rounded-2xl border border-white/10 bg-black/55 p-4 backdrop-blur-md sm:mx-0 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
                    <span className="inline-flex items-center text-[10px] font-black uppercase tracking-[0.3em] text-yellow-300">
                        <span className="mr-2 inline-block h-px w-6 bg-yellow-300 align-middle" aria-hidden="true" />
                        {settings.brand_name} · MAYORISTA
                    </span>
                    <h1 className="mt-2 max-w-xl text-3xl font-black leading-[1.05] tracking-tight sm:text-5xl">{activeSlide.title}</h1>
                    <p className="mt-2 max-w-lg text-xs leading-relaxed text-white/80 sm:text-base">{activeSlide.subtitle}</p>
                    {activeSlide.category || activeSlide.custom ? (
                        <motion.button
                            type="button"
                            onClick={() => activeSlide.custom ? onCustomize?.() : onCategory(activeSlide.category!)}
                            className="group mt-4 inline-flex w-fit items-center gap-2 rounded-xl bg-[var(--orvex-gold-bright,#fbbf24)] px-4 py-2.5 text-xs font-black text-[var(--orvex-gold-fg,#0B0B0D)] shadow-[0_10px_30px_-10px_rgba(250,204,21,0.5)] sm:px-5 sm:py-3 sm:text-sm"
                            whileHover={reduceMotion ? undefined : { y: -3, scale: 1.03 }}
                            whileTap={reduceMotion ? undefined : { scale: 0.97 }}
                            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        >
                            {activeSlide.actionLabel}
                            <ArrowRight size={14} className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                        </motion.button>
                    ) : null}
                </div>
            </div>

            <button type="button" onClick={() => move(-1)} className="absolute left-1.5 top-1/2 z-20 -translate-y-1/2 rounded-full border border-white/15 bg-black/35 p-1.5 text-white backdrop-blur-md transition hover:scale-110 hover:bg-black/60 sm:left-3 sm:p-2" aria-label="Banner anterior">
                <ArrowLeft size={18} />
            </button>
            <button type="button" onClick={() => move(1)} className="absolute right-1.5 top-1/2 z-20 -translate-y-1/2 rounded-full border border-white/15 bg-black/35 p-1.5 text-white backdrop-blur-md transition hover:scale-110 hover:bg-black/60 sm:right-3 sm:p-2" aria-label="Banner siguiente">
                <ArrowRight size={18} />
            </button>
            <div className="absolute bottom-4 left-5 z-20 flex items-center gap-2">
                <button type="button" onClick={() => setPaused(current => !current)} className="rounded-full border border-white/15 bg-black/35 p-2 text-white backdrop-blur-md" aria-label={paused ? 'Reanudar carrusel' : 'Pausar carrusel'}>
                    {paused ? <Play size={12} /> : <Pause size={12} />}
                </button>
                <div className="flex gap-1.5" aria-label="Paginación del carrusel">
                    {safeSlides.map((slide, index) => (
                        <button key={slide.id} type="button" onClick={() => setActiveIndex(index)} className={`h-1.5 rounded-full transition-all ${index === activeIndex ? 'w-8 bg-yellow-300' : 'w-2 bg-white/60'}`} aria-label={`Ver banner ${index + 1}`} aria-current={index === activeIndex ? 'true' : undefined} />
                    ))}
                </div>
            </div>
            <span className="absolute bottom-4 right-5 z-20 rounded-full bg-black/35 px-3 py-1 text-[10px] font-bold tracking-widest text-white backdrop-blur-md">{String(activeIndex + 1).padStart(2, '0')} / {String(safeSlides.length).padStart(2, '0')}</span>
        </section>
    );
}
