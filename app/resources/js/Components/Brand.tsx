// Placeholder wordmark until the official Cinemaz logo is supplied.
export default function Brand({ size = 'md' }: { size?: 'md' | 'lg' }) {
    return (
        <span className={`inline-flex items-baseline font-display font-black uppercase leading-none tracking-[0.06em] text-white ${size === 'lg' ? 'text-3xl' : 'text-[22px]'}`}>
            Cinema<span className="text-accent-400">z</span>
        </span>
    );
}
