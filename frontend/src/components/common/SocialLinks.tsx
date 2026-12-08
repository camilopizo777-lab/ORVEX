interface SocialLink {
    name: string;
    url: string;
    path: string;
}

const socialLinks: SocialLink[] = [
    { name: 'Instagram', url: 'https://instagram.com/orvex.co', path: 'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7Zm5 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm5.5-3a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z' },
    { name: 'Facebook', url: 'https://facebook.com/orvex.co', path: 'M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.5V10H7v3h2.8v8h3.7Z' },
    { name: 'TikTok', url: 'https://tiktok.com/@orvex.co', path: 'M19.6 6.2a5.8 5.8 0 0 1-3.5-1.2v8.2a5.8 5.8 0 1 1-5-5.7v3a2.8 2.8 0 1 0 2 2.7V2h3a5.8 5.8 0 0 0 3.5 4.2v0Z' },
    { name: 'WhatsApp', url: 'https://wa.me/573001234567', path: 'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 2a8 8 0 0 1 0 16 8 8 0 0 1-4.1-1.1l-.5-.3-2.5.7.7-2.4-.3-.5A8 8 0 0 1 12 4Zm-3.4 3c-.2 0-.5.1-.7.4-.3.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.8 2.9 4.5 4 .6.2 1 .4 1.4.4.6.1 1.1.1 1.5 0 .5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2-.1-.1-.2-.2-.5-.3l-1.7-.8c-.2-.1-.4-.1-.6.2l-.8 1c-.1.2-.3.2-.5.1-.3-.1-1.1-.4-2-1.2-.7-.6-1.2-1.4-1.4-1.7-.1-.2 0-.4.1-.5l.4-.5.3-.5c.1-.2 0-.4 0-.5L9 7.3c-.1-.2-.3-.3-.4-.3Z' },
    { name: 'YouTube', url: 'https://youtube.com/@orvex', path: 'M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8ZM9.7 15.6V8.4l6.2 3.6-6.2 3.6Z' },
];

export function SocialLinks({ compact = false }: { compact?: boolean }) {
    return (
        <nav className={`orvex-social-links${compact ? ' is-compact' : ''}`} aria-label="Redes sociales ORVEX">
            {socialLinks.map(link => (
                <a key={link.name} href={link.url} target="_blank" rel="noopener noreferrer" aria-label={`Visitar ORVEX en ${link.name}`}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={link.path} /></svg>
                </a>
            ))}
        </nav>
    );
}
