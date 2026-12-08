import type { Transition, Variants } from 'motion/react';

const easeOut = [0.22, 1, 0.36, 1] as [number, number, number, number];

export const motionDurations = {
    micro: 0.18,
    panel: 0.28,
    section: 0.42,
    card: 0.3,
};

export const instantTransition: Transition = { duration: 0 };

export const pageVariants: Variants = {
    hidden: { opacity: 0, y: 10 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: motionDurations.section, ease: easeOut },
    },
    exit: {
        opacity: 0,
        y: -6,
        transition: { duration: motionDurations.micro, ease: easeOut },
    },
};

export const staggerVariants: Variants = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.045, delayChildren: 0.04 } },
};

export const fadeUpVariants: Variants = {
    hidden: { opacity: 0, y: 9 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: motionDurations.panel, ease: easeOut },
    },
};

export const cardVariants: Variants = {
    hidden: { opacity: 0, y: 12, scale: 0.98 },
    visible: (index: number) => ({
        opacity: 1,
        y: 0,
        scale: 1,
        transition: {
            duration: motionDurations.card,
            delay: Math.min(index, 7) * 0.025,
            ease: easeOut,
        },
    }),
    exit: {
        opacity: 0,
        y: 5,
        transition: { duration: motionDurations.micro, ease: easeOut },
    },
};

export const overlayVariants: Variants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration: motionDurations.panel } },
    exit: { opacity: 0, transition: { duration: motionDurations.micro } },
};

export const drawerVariants: Variants = {
    hidden: { x: '100%' },
    visible: { x: 0, transition: { duration: motionDurations.panel, ease: easeOut } },
    exit: { x: '100%', transition: { duration: motionDurations.panel, ease: easeOut } },
};

export const modalVariants: Variants = {
    hidden: { opacity: 0, y: 12, scale: 0.985 },
    visible: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: motionDurations.panel, ease: easeOut },
    },
    exit: {
        opacity: 0,
        y: 8,
        scale: 0.99,
        transition: { duration: motionDurations.micro, ease: easeOut },
    },
};

export const tabVariants: Variants = {
    hidden: { opacity: 0, y: 8 },
    visible: { opacity: 1, y: 0, transition: { duration: motionDurations.panel, ease: easeOut } },
    exit: { opacity: 0, y: -6, transition: { duration: motionDurations.micro, ease: easeOut } },
};
