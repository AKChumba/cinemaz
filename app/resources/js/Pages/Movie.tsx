import { Head, Link } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import SiteLayout from '@/Layouts/SiteLayout';
import { Cert, Img, PlayIcon, TrailerModal } from '@/Components/Media';
import { Movie as MovieT } from '@/types';
import { kes, mins, sized, year } from '@/lib/util';

interface Time { id: number; time: string; location: string; hall: string; format: string; price: number; vip: number; seats_left: number }
interface Day { date: string; label: string; times: Time[] }

export default function Movie({ movie, days }: { movie: MovieT; days: Day[] }) {
    const [day, setDay] = useState(0);
    const [trailer, setTrailer] = useState(false);
    const halls = useMemo(() => {
        const g = new Map<string, Time[]>();
        (days[day]?.times ?? []).forEach((t) => g.set(`${t.location}|${t.hall}|${t.format}`, [...(g.get(`${t.location}|${t.hall}|${t.format}`) ?? []), t]));
        return [...g.entries()].sort(([a], [b]) => a.localeCompare(b));
    }, [days, day]);

    return (
        <SiteLayout>
            <Head title={movie.title} />
            <section className="relative">
                <div className="relative h-[56vh] max-h-[620px] min-h-[360px] overflow-hidden bg-ink-900">
                    <Img src={sized(movie.backdrop_url, 'w1280')} fallback={`/posters/${movie.slug}.svg`} alt="" className="h-full w-full object-cover object-[50%_25%]" />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/30 to-ink-950/20" />
                    {movie.trailer_url && (
                        <button onClick={() => setTrailer(true)} className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-white transition hover:bg-white hover:text-ink-950" aria-label="Play trailer">
                            <svg viewBox="0 0 24 24" className="ml-1 h-8 w-8" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                        </button>
                    )}
                </div>
                <div className="mx-auto -mt-32 grid max-w-[1320px] gap-8 px-4 sm:px-8 md:-mt-44 md:grid-cols-[260px_1fr]">
                    <Img src={sized(movie.poster_url, 'w500')} fallback={`/posters/${movie.slug}.svg`} alt={`${movie.title} poster`} className="relative z-10 mx-auto w-44 border border-ink-600 shadow-2xl shadow-black md:mx-0 md:w-full" />
                    <div className="relative z-10 md:pt-24">
                        <p className="eyebrow">{movie.status === 'now_showing' ? 'Now showing' : 'Coming soon'}</p>
                        <h1 className="mt-2 font-display text-4xl font-black leading-[0.98] sm:text-6xl">{movie.title}</h1>
                        {movie.tagline && <p className="mt-2 text-lg italic text-zinc-400">{movie.tagline}</p>}
                        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-zinc-300">
                            <Cert value={movie.age_rating} />
                            <span>{mins(movie.duration_min)}</span><span className="text-zinc-600">|</span>
                            <span>{movie.genre}</span><span className="text-zinc-600">|</span>
                            <span>{movie.language}</span>
                            {movie.release_date && (<><span className="text-zinc-600">|</span><span>{year(movie.release_date)}</span></>)}
                            {movie.score && (<><span className="text-zinc-600">|</span><span className="font-bold text-white">★ {movie.score.toFixed(1)}<span className="font-normal text-zinc-500"> / 10</span></span></>)}
                        </div>
                        <div className="mt-6 flex flex-wrap gap-3">
                            {days.length > 0 && <a href="#showtimes" className="btn-primary !px-8 !py-3.5">Book tickets</a>}
                            {movie.trailer_url && <button className="btn-ghost !px-8 !py-3.5" onClick={() => setTrailer(true)}><PlayIcon /> Watch trailer</button>}
                        </div>
                    </div>
                </div>
            </section>

            <div className="mx-auto mt-16 grid max-w-[1320px] gap-14 px-4 sm:px-8 lg:grid-cols-[1fr_340px]">
                <div>
                    <section id="showtimes" className="scroll-mt-24">
                        <h2 className="section-title mb-6 border-b border-ink-700 pb-4">Showtimes</h2>
                        {movie.status !== 'now_showing' || days.length === 0 ? (
                            <p className="border border-ink-700 p-8 text-zinc-400">
                                {movie.status === 'coming_soon'
                                    ? `Opens ${movie.release_date ? new Date(movie.release_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'soon'}. Showtimes will appear here once scheduled.`
                                    : 'No upcoming showtimes. Please check back soon.'}
                            </p>
                        ) : (
                            <>
                                <div className="no-scrollbar mb-8 flex gap-2 overflow-x-auto" role="tablist">
                                    {days.map((d, k) => {
                                        const dt = new Date(d.date + 'T00:00');
                                        return (
                                            <button key={d.date} role="tab" aria-selected={k === day} onClick={() => setDay(k)} className={`w-[68px] shrink-0 border py-2.5 text-center transition ${k === day ? 'border-white bg-white text-ink-950' : 'border-ink-600 text-zinc-300 hover:border-zinc-400'}`}>
                                                <span className="block text-[10px] font-bold uppercase tracking-widest opacity-70">{dt.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                                                <span className="block font-display text-2xl font-black leading-none">{dt.getDate()}</span>
                                                <span className="block text-[10px] font-bold uppercase tracking-widest opacity-70">{dt.toLocaleDateString('en-GB', { month: 'short' })}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                                <div className="space-y-8">
                                    {halls.map(([key, times]) => {
                                        const [location, hall, format] = key.split('|');
                                        return (
                                            <div key={key} className="grid gap-4 border-t border-ink-700 pt-5 sm:grid-cols-[180px_1fr]">
                                                <div>
                                                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent-400">{location}</p>
                                                    <h3 className="font-display text-base font-extrabold uppercase text-white">{hall}</h3>
                                                    <p className="text-xs text-zinc-500">{format} · from {kes(Math.min(...times.map((t) => t.price)))}</p>
                                                </div>
                                                <div className="flex flex-wrap gap-3">
                                                    {times.map((t) => (
                                                        <Link key={t.id} href={t.seats_left ? `/showtimes/${t.id}/seats` : '#'} className={`min-w-[96px] border px-4 py-2.5 text-center transition ${t.seats_left ? 'border-zinc-500 text-white hover:border-accent-500 hover:bg-accent-500' : 'pointer-events-none border-ink-700 text-zinc-600'}`}>
                                                            <span className={`block text-lg font-extrabold ${t.seats_left ? '' : 'line-through'}`}>{t.time}</span>
                                                            <span className={`block text-[10px] font-bold uppercase tracking-wider ${!t.seats_left ? 'text-zinc-600' : t.seats_left < 15 ? 'text-accent-300' : 'text-zinc-500'}`}>
                                                                {t.seats_left ? (t.seats_left < 15 ? `${t.seats_left} left` : 'Available') : 'Sold out'}
                                                            </span>
                                                        </Link>
                                                    ))}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </>
                        )}
                    </section>

                    <section className="mt-16">
                        <h2 className="section-title mb-6 border-b border-ink-700 pb-4">Synopsis</h2>
                        <p className="max-w-2xl text-[17px] leading-[1.75] text-zinc-300">{movie.synopsis}</p>
                    </section>
                </div>

                <aside>
                    <h2 className="section-title mb-6 border-b border-ink-700 pb-4 !text-xl">Details</h2>
                    <dl className="space-y-4 text-sm">
                        {movie.director && <div><dt className="label !mb-0.5">Director</dt><dd className="text-white">{movie.director}</dd></div>}
                        <div><dt className="label !mb-0.5">Genre</dt><dd className="text-white">{movie.genre}</dd></div>
                        <div><dt className="label !mb-0.5">Runtime</dt><dd className="text-white">{mins(movie.duration_min)}</dd></div>
                        <div><dt className="label !mb-0.5">Classification</dt><dd className="text-white">{movie.age_rating}</dd></div>
                    </dl>
                    {movie.cast && movie.cast.length > 0 && (
                        <>
                            <h3 className="label mt-10">Cast</h3>
                            <ul className="grid grid-cols-2 gap-x-4 gap-y-5">
                                {movie.cast.slice(0, 8).map((c) => (
                                    <li key={c.name} className="flex items-center gap-3">
                                        <Img src={c.photo} alt={c.name} className="h-11 w-11 shrink-0 rounded-full bg-ink-700 object-cover" />
                                        <div className="min-w-0">
                                            <p className="truncate text-[13px] font-semibold text-white">{c.name}</p>
                                            <p className="truncate text-[11px] text-zinc-500">{c.character}</p>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </aside>
            </div>
            {trailer && movie.trailer_url && <TrailerModal url={movie.trailer_url} onClose={() => setTrailer(false)} />}
        </SiteLayout>
    );
}
