import { router, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { PageProps } from '@/types';

/** Multi-select of cinema locations. Nothing ticked = every location. The choice is kept in the session. */
export default function LocationPicker({ className = '' }: { className?: string }) {
    const { locations, selectedLocations } = usePage<PageProps>().props;
    const [open, setOpen] = useState(false);
    const [picked, setPicked] = useState<number[]>(selectedLocations);
    const box = useRef<HTMLDivElement>(null);
    useEffect(() => setPicked(selectedLocations), [selectedLocations]);
    useEffect(() => {
        const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, []);
    if (locations.length < 2) return null;

    const label = selectedLocations.length === 0 || selectedLocations.length === locations.length ? 'All locations'
        : selectedLocations.length === 1 ? locations.find((l) => l.id === selectedLocations[0])?.name ?? 'Location' : `${selectedLocations.length} locations`;
    const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    const apply = (ids: number[]) => {
        setOpen(false);
        const all = ids.length === locations.length ? [] : ids;
        router.get(window.location.pathname, { loc: all.join(',') }, { preserveScroll: true, preserveState: false });
    };

    return (
        <div ref={box} className={`relative ${className}`}>
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center gap-2 border border-ink-600 px-3 py-2 text-[12px] font-bold uppercase tracking-[0.14em] text-white hover:border-zinc-400">
                <svg viewBox="0 0 24 24" className="h-4 w-4 text-accent-400" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
                {label}
                <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3"><path d="M6 9l6 6 6-6" /></svg>
            </button>
            {open && (
                <div className="absolute left-0 z-50 mt-2 w-72 border border-ink-600 bg-ink-900 p-4 shadow-xl shadow-black/60">
                    <p className="label">Choose one or more</p>
                    <ul className="space-y-1">
                        {locations.map((l) => (
                            <li key={l.id}>
                                <label className="flex cursor-pointer items-center gap-3 px-1 py-2 text-sm text-white hover:bg-ink-800">
                                    <input type="checkbox" checked={picked.includes(l.id)} onChange={() => toggle(l.id)} className="h-4 w-4 accent-[#e5242f]" />
                                    <span>{l.name}{l.city && l.city !== l.name && <span className="text-zinc-500"> · {l.city}</span>}</span>
                                </label>
                            </li>
                        ))}
                    </ul>
                    <div className="mt-3 flex gap-2 border-t border-ink-700 pt-3">
                        <button type="button" onClick={() => apply(picked)} className="btn-primary flex-1 !py-2">Show</button>
                        <button type="button" onClick={() => apply([])} className="btn-ghost !px-3 !py-2">All</button>
                    </div>
                </div>
            )}
        </div>
    );
}
