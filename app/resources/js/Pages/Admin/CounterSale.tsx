import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import SeatMap from '@/Components/SeatMap';
import { Seat, SeatMapData, ShowtimeDto } from '@/types';
import { api, kes } from '@/lib/util';

export default function CounterSale({ showtime, map, maxSeats }: { showtime: ShowtimeDto; map: SeatMapData; maxSeats: number }) {
    const [data, setData] = useState(map);
    const [selected, setSelected] = useState<number[]>([]);
    const [name, setName] = useState(''), [phone, setPhone] = useState(''), [promo, setPromo] = useState('');
    const [method, setMethod] = useState<'cash' | 'mpesa'>('cash');
    const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [waiting, setWaiting] = useState<string | null>(null);
    const sel = useRef(selected); sel.current = selected;

    const refresh = async () => { const r = await api<SeatMapData>(`/api/showtimes/${showtime.id}/seats`); if (r.ok) { setData(r.data); setSelected((p) => p.filter((id) => r.data.seats.find((s) => s.id === id)?.status === 'available')); } };
    useEffect(() => { const t = setInterval(refresh, 5000); return () => clearInterval(t); }, []);
    useEffect(() => {
        if (!waiting) return;
        const t = setInterval(async () => {
            const r = await api<{ status: string; payment: string; message?: string }>(`/bookings/${waiting}/status`);
            if (r.data?.status === 'paid') router.visit(`/tickets/${waiting}`);
            else if (r.data?.payment === 'failed' || r.data?.payment === 'cancelled') { clearInterval(t); setWaiting(null); setErr(r.data.message || 'Customer cancelled or payment failed. You can retry.'); refresh(); }
        }, 3000);
        return () => clearInterval(t);
    }, [waiting]);

    const chosen = useMemo(() => data.seats.filter((s) => selected.includes(s.id)), [data, selected]);
    const total = chosen.reduce((a, s) => a + s.price, 0);
    const toggle = (s: Seat) => setSelected((p) => p.includes(s.id) ? p.filter((x) => x !== s.id) : p.length >= maxSeats ? p : [...p, s.id]);

    const sell = async () => {
        setErr(''); setBusy(true);
        const r = await api<{ reference: string; status: string; message?: string }>(`/admin/counter/${showtime.id}/sell`, 'POST', { seats: selected, customer_name: name, phone, method, promo: promo || null });
        setBusy(false);
        if (!r.ok) { setErr(r.data?.message || 'Could not complete the sale.'); refresh(); return; }
        r.data.status === 'paid' ? router.visit(`/tickets/${r.data.reference}`) : setWaiting(r.data.reference);
    };

    return (
        <AdminLayout title="Counter sale">
            <Head title="Counter sale" />
            <div className="mb-5 flex items-center justify-between"><div><h2 className="font-display text-xl font-bold text-white">{showtime.movie.title}</h2><p className="text-sm text-zinc-400">{showtime.starts_at} · {showtime.time} · {showtime.hall}</p></div><Link href="/admin/counter" className="btn-ghost">← Showings</Link></div>
            <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
                <div className="card p-4"><SeatMap seats={data.seats} cols={data.cols} selected={selected} onToggle={toggle} /></div>
                <div className="card h-fit space-y-4 p-5">
                    {waiting ? (
                        <div className="py-6 text-center"><div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-ink-600 border-t-accent-500" /><p className="font-semibold text-white">Waiting for customer to enter M-Pesa PIN…</p><p className="mt-1 text-xs text-zinc-500">Ref {waiting}</p></div>
                    ) : (
                        <>
                            <div><p className="label">Seats</p><p className="text-sm text-zinc-200">{chosen.length ? chosen.map((s) => `${s.row}${s.number}`).join(', ') : 'Select seats on the map'}</p></div>
                            <div><label className="label">Customer name (optional)</label><input className="w-full" value={name} onChange={(e) => setName(e.target.value)} /></div>
                            <div><label className="label">Phone {method === 'mpesa' ? '(required)' : '(optional, for SMS ticket)'}</label><input className="w-full" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678" /></div>
                            <div><label className="label">Promo code</label><input className="w-full uppercase" value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} /></div>
                            <div className="grid grid-cols-2 gap-2">{(['cash', 'mpesa'] as const).map((m) => <button key={m} type="button" onClick={() => setMethod(m)} className={`rounded-lg border py-2.5 text-sm font-semibold capitalize ${method === m ? 'border-accent-500 bg-accent-500/15 text-accent-300' : 'border-ink-600 text-zinc-400'}`}>{m === 'mpesa' ? 'M-Pesa prompt' : 'Cash'}</button>)}</div>
                            {err && <p className="rounded-lg border border-crimson-500/40 bg-crimson-600/10 px-3 py-2 text-sm text-crimson-500">{err}</p>}
                            <button className="btn-primary w-full !py-3" disabled={!selected.length || busy || (method === 'mpesa' && !phone)} onClick={sell}>{busy ? 'Processing…' : `${method === 'cash' ? 'Take cash' : 'Send prompt'} · ${kes(total)}`}</button>
                        </>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
