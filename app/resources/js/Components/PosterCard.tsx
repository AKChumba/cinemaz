import { Link } from '@inertiajs/react';
import { Movie } from '@/types';
import { Img } from '@/Components/Media';
import { mins } from '@/lib/util';

export interface NextTimes { label: string; times: { id: number; time: string; left: number; location?: string | null }[] }

export default function PosterCard({ movie }: { movie: Movie & { next?: NextTimes | null } }) {
    const n = movie.next;
    return (
        <article className="group">
            <Link href={`/movies/${movie.slug}`} className="relative block aspect-[2/3] overflow-hidden bg-ink-800">
                <Img src={movie.poster_url} fallback={`/posters/${movie.slug}.svg`} alt={`${movie.title} poster`} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
                <span className="absolute left-0 top-0 bg-black/80 px-2 py-1 text-[11px] font-bold text-white">{movie.age_rating}</span>
            </Link>
            <h3 className="mt-3 line-clamp-1 font-display text-[17px] font-extrabold leading-tight text-fg">
                <Link href={`/movies/${movie.slug}`} className="hover:underline">{movie.title}</Link>
            </h3>
            <p className="mt-0.5 text-xs text-zinc-500">{movie.genre?.split(' / ')[0]} · {mins(movie.duration_min)}</p>
            {n ? (
                <div className="mt-3">
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500">{n.label}</p>
                    <div className="flex flex-wrap gap-1.5">
                        {n.times.map((t) => (
                            <Link key={t.id} href={`/showtimes/${t.id}/seats`} title={t.location ?? undefined} className={`border px-2.5 py-1 text-xs font-semibold transition ${t.left ? 'border-zinc-600 text-fg hover:border-accent-500 hover:bg-accent-500 hover:text-white' : 'pointer-events-none border-ink-700 text-zinc-600 line-through'}`}>{t.time}</Link>
                        ))}
                    </div>
                    {(() => { const l = [...new Set(n.times.map((t) => t.location).filter(Boolean))]; return l.length > 0 && <p className="mt-1.5 text-[10px] text-zinc-500">{l.length === 1 ? l[0] : `${l.length} locations`}</p>; })()}
                </div>
            ) : (
                <Link href={`/movies/${movie.slug}`} className="mt-3 inline-block text-xs font-bold uppercase tracking-wider text-zinc-400 hover:text-fg">Details →</Link>
            )}
        </article>
    );
}
