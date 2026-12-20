import { Head, router, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import SiteLayout from '@/Layouts/SiteLayout';
import SeatMap from '@/Components/SeatMap';
import { Steps, Summary } from '@/Components/Booking';
import { PageProps, Seat, SeatMapData, ShowtimeDto } from '@/types';
import { api, kes } from '@/lib/util';

export default function Seats({ showtime, map, maxSeats }: { showtime: ShowtimeDto; map: SeatMapData; maxSeats: number }) {
    const { auth, errors } = usePage<PageProps & { errors: Record<string, string> }>().props;
    const [data, setData] = useState(map);
    const [selected, setSelected] = useState<number[]>(() => map.seats.filter((s) => s.status === 'mine').map((s) => s.id));
    const [notice, setNotice] = useState('');
    const [busy, setBusy] = useState(false);
    const sel = useRef(selected); sel.current = selected;

    // Live availability: poll every 5s and drop seats another customer just took.
    useEffect(() => {
        const t = setInterval(async () => {
            const r = await api<SeatMapData>(`/api/showtimes/${showtime.id}/seats`);
            if (!r.ok) return;
            setData(r.data);
            const gone = sel.current.filter((id) => ['sold', 'held'].includes(r.data.seats.find((s) => s.id === id)?.status ?? 'sold'));
            if (gone.length) { setSelected((p) => p.filter((id) => !gone.includes(id))); setNotice('Some seats were just taken by another customer and were removed from your selection.'); }
        }, 5000);
        return () => clearInterval(t);
    }, [showtime.id]);

    const chosen = useMemo(() => data.seats.filter((s) => selected.includes(s.id)), [data, selected]);
    const total = chosen.reduce((a, s) => a + s.price, 0);
    const toggle = (s: Seat) => {
        setNotice('');
        setSelected((p) => p.includes(s.id) ? p.filter((x) => x !== s.id) : p.length >= maxSeats ? (setNotice(`You can book up to ${maxSeats} seats at a time.`), p) : [...p, s.id]);
    };
    const go = () => {
        if (!auth.user) { window.location.href = `/login?intended=${encodeURIComponent(location.pathname)}`; return; }
        setBusy(true);
        router.post(`/showtimes/${showtime.id}/hold`, { seats: selected }, { onFinish: () => setBusy(false) });
    };
    const lines = chosen.map((s) => ({ key: s.id, label: `${s.row}${s.number}`, type: s.type, price: s.price }));
    const cta = (
        <button className="btn-primary mt-5 w-full !py-3.5" disabled={!selected.length || busy} onClick={go}>
            {busy ? 'Holding seats…' : auth.user ? 'Continue to payment' : 'Sign in to continue'}
        </button>
    );

    return (
        <SiteLayout bare>
            <Head title={`Select seats · ${showtime.movie.title}`} />
            <div className="border-b border-ink-700"><div className="mx-auto flex max-w-[1320px] items-center justify-between px-4 py-4 sm:px-8"><Steps current={1} /><span className="hidden text-xs text-zinc-500 sm:block">Seats are held for you once you continue</span></div></div>
            <div className="mx-auto grid max-w-[1320px] gap-8 px-4 pb-40 pt-8 sm:px-8 lg:grid-cols-[1fr_380px] lg:pb-16">
                <section>
                    <h1 className="mb-6 font-display text-2xl font-black uppercase">Choose your seats</h1>
                    {(notice || errors.seats) && <div className="mb-5 border border-accent-600 bg-accent-600/10 px-4 py-3 text-sm text-accent-300">{notice || errors.seats}</div>}
                    <div className="border border-ink-700 bg-ink-900 px-2 py-10 sm:px-6"><SeatMap seats={data.seats} cols={data.cols} selected={selected} onToggle={toggle} /></div>
                    <p className="mt-4 text-xs text-zinc-500">Standard from {kes(Math.min(...data.seats.map((s) => s.price)))}. VIP seats are in the back rows. Up to {maxSeats} seats per booking.</p>
                </section>
                <div className="hidden lg:block"><div className="sticky top-24"><Summary showtime={showtime} lines={lines}>{cta}</Summary></div></div>
            </div>
            <div className="safe-bottom fixed inset-x-0 bottom-14 z-30 border-t border-ink-600 bg-ink-950 px-4 pt-3 lg:hidden">
                <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0"><p className="truncate text-xs text-zinc-400">{chosen.length ? chosen.map((s) => `${s.row}${s.number}`).join(', ') : 'Tap seats to select'}</p><p className="font-display text-xl font-black text-white">{kes(total)}</p></div>
                    <button className="btn-primary shrink-0 !px-7" disabled={!selected.length || busy} onClick={go}>{busy ? 'Holding…' : 'Continue'}</button>
                </div>
            </div>
        </SiteLayout>
    );
}
