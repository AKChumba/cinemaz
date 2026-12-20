// Placeholder wordmark until Rupas Cinemaz supplies its official logo.
export default function Brand({ size = 'md' }: { size?: 'md' | 'lg' }) {
    return (
        <span className="inline-flex items-baseline gap-2 font-display leading-none">
            <span className={`font-black uppercase tracking-[0.04em] text-white ${size === 'lg' ? 'text-3xl' : 'text-[22px]'}`}>Rupas</span>
            <span className={`font-semibold uppercase tracking-[0.3em] text-accent-400 ${size === 'lg' ? 'text-sm' : 'text-[10px]'}`}>Cinemaz</span>
        </span>
    );
}
