import { Img } from '@/Components/Media';
import { ShowtimeDto } from '@/types';
import { kes } from '@/lib/util';

export function Steps({ current }: { current: 1 | 2 | 3 }) {
    const items = ['Seats', 'Payment', 'Tickets'];
    return (
        <ol className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.18em]">
            {items.map((l, i) => (
                <li key={l} className="flex items-center gap-3">
                    <span className={`flex items-center gap-2 ${i + 1 === current ? 'text-white' : i + 1 < current ? 'text-zinc-400' : 'text-zinc-600'}`}>
                        <span className={`grid h-5 w-5 place-items-center text-[10px] ${i + 1 === current ? 'bg-accent-500 text-white' : i + 1 < current ? 'bg-zinc-600 text-white' : 'border border-ink-600'}`}>{i + 1}</span>{l}
                    </span>
                    {i < items.length - 1 && <span className="h-px w-6 bg-ink-600 sm:w-10" />}
                </li>
            ))}
        </ol>
    );
}

export interface Line { key: string | number; label: string; type: string; price: number }

/** Order panel shared by seat selection and checkout. */
export function Summary({ showtime, lines, discount, children }: { showtime: ShowtimeDto; lines: Line[]; discount?: { code: string; amount: number } | null; children?: React.ReactNode }) {
    const subtotal = lines.reduce((a, l) => a + l.price, 0);
    return (
        <aside className="border border-ink-700 bg-ink-900">
            <div className="flex gap-4 border-b border-ink-700 p-5">
                <Img src={showtime.movie.poster_url} fallback={`/posters/${showtime.movie.slug}.svg`} alt="" className="h-[108px] w-[72px] shrink-0 object-cover" />
                <div className="min-w-0">
                    <h2 className="font-display text-lg font-extrabold leading-tight text-white">{showtime.movie.title}</h2>
                    <p className="mt-1.5 text-[13px] text-zinc-400">{showtime.starts_at}</p>
                    <p className="text-[13px] text-zinc-400"><b className="text-white">{showtime.time}</b> · {showtime.location ? `${showtime.location} · ` : ''}{showtime.hall}</p>
                    <p className="text-[11px] uppercase tracking-wider text-zinc-500">{showtime.format} · {showtime.movie.age_rating}</p>
                </div>
            </div>
            <div className="p-5">
                {lines.length === 0 ? <p className="text-sm text-zinc-500">No seats selected yet.</p> : (
                    <ul className="divide-y divide-ink-700 text-sm">
                        {lines.map((l) => (
                            <li key={l.key} className="flex items-center justify-between py-2.5">
                                <span className="text-white">Seat {l.label} <span className="ml-1 text-[11px] uppercase tracking-wider text-zinc-500">{l.type}</span></span>
                                <span className="text-zinc-300">{kes(l.price)}</span>
                            </li>
                        ))}
                    </ul>
                )}
                <dl className="mt-3 space-y-1.5 border-t border-ink-600 pt-3 text-sm">
                    {discount && (<><div className="flex justify-between text-zinc-400"><dt>Subtotal</dt><dd>{kes(subtotal)}</dd></div>
                        <div className="flex justify-between text-emerald-400"><dt>Promo {discount.code}</dt><dd>− {kes(discount.amount)}</dd></div></>)}
                    <div className="flex items-baseline justify-between"><dt className="text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-500">Total</dt><dd className="font-display text-2xl font-black text-white">{kes(subtotal - (discount?.amount ?? 0))}</dd></div>
                </dl>
                {children}
            </div>
        </aside>
    );
}
