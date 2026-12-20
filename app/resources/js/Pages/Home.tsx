import { Head, Link } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import SiteLayout from '@/Layouts/SiteLayout';
import PosterCard, { NextTimes } from '@/Components/PosterCard';
import { Cert, Img, PlayIcon, TrailerModal } from '@/Components/Media';
import { Movie } from '@/types';
import { mins, sized } from '@/lib/util';

type M = Movie & { next?: NextTimes | null };

export default function Home({ nowShowing, comingSoon }: { nowShowing: M[]; comingSoon: Movie[] }) {
    const featured = nowShowing.filter((m) => m.backdrop_url).slice(0, 5);
    const [i, setI] = useState(0);
    const [paused, setPaused] = useState(false);
    const [trailer, setTrailer] = useState<string | null>(null);
    useEffect(() => {
        if (paused || featured.length < 2 || trailer) return;
        const t = setInterval(() => setI((x) => (x + 1) % featured.length), 8000);
        return () => clearInterval(t);
    }, [paused, featured.length, trailer]);
    const hero = featured[i];

    return (
        <SiteLayout>
            <Head title="Now showing in Eldoret" />
            {hero && (
                <section className="relative h-[78vh] max-h-[760px] min-h-[520px] overflow-hidden bg-ink-900" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
                    {featured.map((m, k) => (
                        <img key={m.id} src={sized(m.backdrop_url, 'w1280')} alt="" className={`absolute inset-0 h-full w-full object-cover object-[50%_20%] transition-opacity duration-700 ${k === i ? 'opacity-100' : 'opacity-0'}`} />
                    ))}
                    <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/55 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink-950 to-transparent" />
                    <div className="relative mx-auto flex h-full max-w-[1320px] flex-col justify-end px-4 pb-14 sm:px-8 sm:pb-20">
                        <p className="eyebrow">Now showing</p>
                        <h1 className="mt-3 max-w-3xl break-words font-display text-4xl font-black leading-[0.95] sm:text-7xl">{hero.title}</h1>
                        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-zinc-300">
                            <Cert value={hero.age_rating} />
                            <span>{hero.genre}</span>
                            <span className="text-zinc-600">|</span>
                            <span>{mins(hero.duration_min)}</span>
                            {hero.score && (<><span className="text-zinc-600">|</span><span className="font-semibold text-white">★ {hero.score.toFixed(1)}</span></>)}
                        </div>
                        <p className="mt-4 line-clamp-2 max-w-xl text-[15px] leading-relaxed text-zinc-300">{hero.tagline || hero.synopsis}</p>
                        <div className="mt-7 flex flex-wrap gap-3">
                            <Link href={`/movies/${hero.slug}`} className="btn-primary !px-8 !py-3.5">Get tickets</Link>
                            {hero.trailer_url && <button className="btn-ghost !px-8 !py-3.5" onClick={() => setTrailer(hero.trailer_url)}><PlayIcon /> Trailer</button>}
                        </div>
                    </div>
                    {featured.length > 1 && (
                        <div className="absolute bottom-14 right-8 hidden gap-2 sm:bottom-20 lg:flex">
                            {featured.map((m, k) => (
                                <button key={m.id} onClick={() => setI(k)} aria-label={m.title} className={`h-[84px] w-14 overflow-hidden border-2 transition ${k === i ? 'border-white' : 'border-transparent opacity-60 hover:opacity-100'}`}>
                                    <Img src={m.poster_url} alt="" className="h-full w-full object-cover" />
                                </button>
                            ))}
                        </div>
                    )}
                </section>
            )}

            <section id="now-showing" className="mx-auto max-w-[1320px] scroll-mt-20 px-4 pt-16 sm:px-8">
                <div className="mb-8 flex items-end justify-between border-b border-ink-700 pb-4">
                    <h2 className="section-title">Now showing</h2>
                    <span className="text-xs text-zinc-500">{nowShowing.length} films</span>
                </div>
                <div className="grid grid-cols-2 gap-x-5 gap-y-12 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {nowShowing.map((m) => <PosterCard key={m.id} movie={m} />)}
                </div>
            </section>

            <section id="coming-soon" className="mx-auto max-w-[1320px] scroll-mt-20 px-4 pt-24 sm:px-8">
                <div className="mb-8 flex items-end justify-between border-b border-ink-700 pb-4"><h2 className="section-title">Coming soon</h2></div>
                <div className="no-scrollbar -mx-4 flex gap-5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
                    {comingSoon.map((m) => (
                        <Link key={m.id} href={`/movies/${m.slug}`} className="group w-[168px] shrink-0 sm:w-[200px]">
                            <div className="relative aspect-[2/3] overflow-hidden bg-ink-800">
                                <Img src={m.poster_url} fallback={`/posters/${m.slug}.svg`} alt={m.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
                            </div>
                            <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.18em] text-accent-400">
                                {m.release_date ? new Date(m.release_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'Soon'}
                            </p>
                            <h3 className="mt-1 line-clamp-1 font-display text-base font-extrabold text-white group-hover:underline">{m.title}</h3>
                            <p className="text-xs text-zinc-500">{m.genre?.split(' / ')[0]}</p>
                        </Link>
                    ))}
                </div>
            </section>

            <section className="mx-auto mt-24 grid max-w-[1320px] gap-px bg-ink-700 sm:grid-cols-3 sm:px-8">
                {[
                    ['Reserved seating', 'Pick your exact seat on a live map. We hold it while you pay.'],
                    ['Pay with M-Pesa', 'Enter your number, approve the prompt on your phone. No queues.'],
                    ['QR tickets', 'Tickets land on your phone and by SMS. Scan at the door and walk in.'],
                ].map(([t, d]) => (
                    <div key={t} className="bg-ink-950 px-4 py-8 sm:px-8">
                        <h3 className="font-display text-lg font-extrabold uppercase text-white">{t}</h3>
                        <p className="mt-2 text-sm leading-relaxed text-zinc-500">{d}</p>
                    </div>
                ))}
            </section>
            {trailer && <TrailerModal url={trailer} onClose={() => setTrailer(null)} />}
        </SiteLayout>
    );
}
