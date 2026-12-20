import { useEffect, useState } from 'react';
import { youtubeAuto } from '@/lib/util';

/** Image that falls back to the generated placeholder poster if the remote image fails. */
export function Img({ src, fallback, alt, className }: { src?: string | null; fallback?: string; alt: string; className?: string }) {
    const [s, setS] = useState(src || fallback);
    useEffect(() => setS(src || fallback), [src, fallback]);
    return s ? (
        <img src={s} alt={alt} loading="lazy" className={className} onError={() => fallback && s !== fallback && setS(fallback)} />
    ) : (
        <div className={`${className} bg-ink-700`} />
    );
}

export const PlayIcon = () => <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden><path d="M8 5v14l11-7z" /></svg>;

export const Cert = ({ value }: { value: string }) => (
    <span className="cert" title="Kenya Film Classification Board rating">{value}</span>
);

export function TrailerModal({ url, onClose }: { url: string; onClose: () => void }) {
    useEffect(() => {
        const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', k);
        document.body.style.overflow = 'hidden';
        return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
    }, [onClose]);
    return (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/90 p-4" onClick={onClose} role="dialog" aria-label="Trailer">
            <button className="absolute right-4 top-4 text-sm font-bold uppercase tracking-widest text-white" onClick={onClose}>Close ✕</button>
            <div className="aspect-video w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
                <iframe src={youtubeAuto(url)} className="h-full w-full" allow="autoplay; encrypted-media; fullscreen" allowFullScreen title="Trailer" />
            </div>
        </div>
    );
}
