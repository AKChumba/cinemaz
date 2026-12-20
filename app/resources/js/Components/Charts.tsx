import { kes } from '@/lib/util';

export function BarChart({ data, height = 180 }: { data: { label: string; value: number }[]; height?: number }) {
    const max = Math.max(1, ...data.map((d) => d.value));
    return (
        <div>
            <div className="flex items-end gap-1" style={{ height }}>
                {data.map((d) => (
                    <div key={d.label} className="group relative flex h-full flex-1 flex-col justify-end">
                        <div className="w-full bg-accent-500 transition group-hover:bg-accent-400" style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 3 : 1 }} />
                        <div className="pointer-events-none absolute -top-9 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-white group-hover:block">{d.label}: {kes(d.value)}</div>
                    </div>
                ))}
            </div>
            <div className="mt-2 flex gap-1 text-[10px] text-zinc-500">
                {data.map((d, i) => <span key={d.label} className="flex-1 text-center">{data.length <= 16 || i % Math.ceil(data.length / 12) === 0 ? d.label : ''}</span>)}
            </div>
        </div>
    );
}

/** Figures sit in a ruled strip rather than a row of separate cards. */
export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
    return (
        <div className="border-l-2 border-ink-600 py-1 pl-4">
            <p className="label !mb-1">{label}</p>
            <p className="font-display text-3xl font-black text-white">{value}</p>
            {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
        </div>
    );
}

export function Occupancy({ pct }: { pct: number }) {
    return <div className="h-1.5 w-full bg-ink-700"><div className={`h-full ${pct > 80 ? 'bg-accent-500' : pct > 50 ? 'bg-zinc-300' : 'bg-zinc-500'}`} style={{ width: `${pct}%` }} /></div>;
}
