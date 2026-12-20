import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/util';

interface Hit { id: number; title: string; year: string | null; poster: string | null; overview: string }

/** Search The Movie Database and import a film with poster, backdrop, trailer, cast and director. */
export default function TmdbImport({ onClose }: { onClose: () => void }) {
    const [q, setQ] = useState('');
    const [hits, setHits] = useState<Hit[]>([]);
    const [busy, setBusy] = useState<number | null>(null);
    const [status, setStatus] = useState<'now_showing' | 'coming_soon'>('now_showing');
    const [searching, setSearching] = useState(false);

    useEffect(() => {
        if (q.trim().length < 2) { setHits([]); return; }
        setSearching(true);
        const t = setTimeout(async () => {
            const r = await api<Hit[]>(`/admin/movies/tmdb-search?q=${encodeURIComponent(q)}`);
            setHits(r.ok ? r.data : []); setSearching(false);
        }, 350);
        return () => clearTimeout(t);
    }, [q]);

    const add = (id: number) => {
        setBusy(id);
        router.post('/admin/movies/import', { tmdb_id: id, status }, { preserveScroll: true, onSuccess: onClose, onFinish: () => setBusy(null) });
    };

    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70" onClick={onClose}>
            <div className="flex h-full w-full max-w-lg flex-col border-l border-ink-600 bg-ink-900" onClick={(e) => e.stopPropagation()}>
                <div className="border-b border-ink-700 p-6">
                    <h2 className="font-display text-xl font-extrabold uppercase text-white">Import from TMDB</h2>
                    <input autoFocus className="mt-4 w-full" placeholder="Search a film title…" value={q} onChange={(e) => setQ(e.target.value)} />
                    <div className="mt-3 flex items-center gap-3 text-sm">
                        <span className="label !mb-0">Add as</span>
                        {(['now_showing', 'coming_soon'] as const).map((s) => (
                            <button key={s} onClick={() => setStatus(s)} className={`border px-3 py-1 text-xs font-bold uppercase tracking-wider ${status === s ? 'border-white bg-white text-ink-950' : 'border-ink-600 text-zinc-400'}`}>{s === 'now_showing' ? 'Now showing' : 'Coming soon'}</button>
                        ))}
                    </div>
                </div>
                <ul className="flex-1 divide-y divide-ink-700 overflow-y-auto">
                    {searching && <li className="p-6 text-sm text-zinc-500">Searching…</li>}
                    {!searching && q.length >= 2 && hits.length === 0 && <li className="p-6 text-sm text-zinc-500">No results.</li>}
                    {hits.map((h) => (
                        <li key={h.id} className="flex gap-4 p-4">
                            {h.poster ? <img src={h.poster} alt="" className="h-[96px] w-16 shrink-0 object-cover" /> : <div className="h-[96px] w-16 shrink-0 bg-ink-700" />}
                            <div className="min-w-0 flex-1">
                                <p className="font-semibold text-white">{h.title} <span className="font-normal text-zinc-500">{h.year}</span></p>
                                <p className="mt-1 line-clamp-2 text-xs text-zinc-500">{h.overview}</p>
                                <button className="btn-primary mt-2 !px-4 !py-1.5" disabled={busy !== null} onClick={() => add(h.id)}>{busy === h.id ? 'Importing…' : 'Import'}</button>
                            </div>
                        </li>
                    ))}
                </ul>
                <p className="border-t border-ink-700 p-4 text-[11px] text-zinc-600">Film data and images by TMDB.</p>
            </div>
        </div>
    );
}
