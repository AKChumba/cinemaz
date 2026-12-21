import { useTheme } from '@/lib/theme';

export default function ThemeToggle({ className = '' }: { className?: string }) {
    const { preference, setPreference } = useTheme();
    return (
        <div role="radiogroup" aria-label="Colour theme" className={`inline-flex border border-ink-600 ${className}`}>
            {(['system', 'light', 'dark'] as const).map((p) => (
                <button key={p} type="button" role="radio" aria-checked={preference === p} onClick={() => setPreference(p)}
                    className={`px-2.5 py-1 text-[11px] font-bold capitalize ${preference === p ? 'bg-fg text-ink-950' : 'text-zinc-400 hover:text-fg'}`}>
                    {p}
                </button>
            ))}
        </div>
    );
}
