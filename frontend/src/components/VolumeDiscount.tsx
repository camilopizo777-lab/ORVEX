import { motion } from 'motion/react';

const tiers = [['Lotes 10+', '5% dto'], ['Lotes 30+', '10% dto'], ['Lotes 50+', '15% dto']];

export function VolumeDiscount() {
    return <section className="w-full px-2 py-5 sm:px-4 lg:px-6"><div className="grid grid-cols-1 gap-2 rounded-xl bg-gradient-to-r from-[#b8860b] via-[#D4AF37] to-gray-900 p-3 text-white sm:grid-cols-[1.2fr_2fr] sm:items-center"><div className="px-3 py-2 text-center sm:text-left"><p className="text-2xl font-black leading-none">¡MÁS COMPRAS,<br />MÁS AHORROS!</p></div><div className="grid grid-cols-3 gap-1">{tiers.map(([label, discount]) => <motion.div key={label} whileHover={{ y: -2 }} className="rounded-lg border border-white/35 bg-black/15 px-1 py-3 text-center"><p className="text-[10px] font-semibold">{label}</p><strong className="text-base text-[#fff3b0] sm:text-xl">{discount}</strong></motion.div>)}</div></div></section>;
}
