import { Seat } from '@/types';
import { kes } from '@/lib/util';

interface Props { seats: Seat[]; cols: number; selected: number[]; onToggle: (s: Seat) => void }

const style = (s: Seat, sel: boolean) => {
    if (sel) return 'bg-accent-500 text-white';
    if (s.status === 'sold') return 'border border-ink-600 bg-ink-950 text-ink-500 cursor-not-allowed';
    if (s.status === 'held') return 'border border-dashed border-zinc-600 bg-ink-900 text-zinc-600 cursor-not-allowed';
    if (s.type === 'vip') return 'border border-vip text-vip hover:bg-vip hover:text-ink-950';
    if (s.type === 'accessible') return 'border border-sky-400 text-sky-300 hover:bg-sky-400 hover:text-ink-950';
    return 'bg-ink-600 text-zinc-300 hover:bg-zinc-300 hover:text-ink-950';
};

export default function SeatMap({ seats, cols, selected, onToggle }: Props) {
    const rows = [...new Set(seats.map((s) => s.row))].sort();
    return (
        <div className="w-full overflow-x-auto pb-2">
            <div className="mx-auto w-max min-w-full px-2">
                <div className="mx-auto mb-12 w-4/5 max-w-lg">
                    <div className="screen-curve" />
                    <p className="mt-2 text-center text-[10px] font-bold uppercase tracking-[0.5em] text-zinc-500">Screen</p>
                </div>
                <div className="mx-auto flex w-max flex-col gap-[6px]">
                    {rows.map((r) => (
                        <div key={r} className="flex items-center gap-3">
                            <span className="w-4 text-center text-[11px] font-bold text-zinc-500">{r}</span>
                            <div className="grid gap-[6px]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, auto))` }}>
                                {seats.filter((s) => s.row === r).map((s) => {
                                    const sel = selected.includes(s.id);
                                    return (
                                        <button key={s.id} type="button" style={{ gridColumn: s.col }} className={`seat ${style(s, sel)}`}
                                            disabled={s.status === 'sold' || s.status === 'held'} aria-pressed={sel}
                                            aria-label={`Row ${s.row} seat ${s.number}, ${s.type}, ${kes(s.price)}, ${s.status === 'sold' ? 'sold' : s.status === 'held' ? 'held by another customer' : 'available'}`}
                                            title={`${s.row}${s.number} · ${kes(s.price)}`} onClick={() => onToggle(s)}>
                                            {s.status === 'sold' ? '×' : s.number}
                                        </button>
                                    );
                                })}
                            </div>
                            <span className="w-4 text-center text-[11px] font-bold text-zinc-500">{r}</span>
                        </div>
                    ))}
                </div>
                <ul className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    {[['bg-ink-600', 'Standard'], ['border border-vip', 'VIP'], ['bg-accent-500', 'Selected'], ['border border-dashed border-zinc-600', 'Held'], ['border border-ink-600 bg-ink-950', 'Sold']].map(([c, l]) => (
                        <li key={l} className="inline-flex items-center gap-2"><i className={`inline-block h-4 w-4 rounded-t-[4px] ${c}`} />{l}</li>
                    ))}
                </ul>
            </div>
        </div>
    );
}
