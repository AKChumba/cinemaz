import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import { BarChart, Occupancy, Stat } from '@/Components/Charts';
import { kes } from '@/lib/util';

interface Props {
    from: string; to: string; totals: { revenue: number; bookings: number; tickets: number };
    daily: { date: string; revenue: number; bookings: number; tickets: number; online: number }[];
    monthly: { month: string; revenue: number; bookings: number; tickets: number }[];
    byMovie: { title: string; revenue: number; bookings: number }[];
    occupancy: { movie: string; hall: string; when: string; sold: number; capacity: number; pct: number }[];
}

export default function Reports({ from, to, totals, daily, monthly, byMovie, occupancy }: Props) {
    const [f, setF] = useState(from), [t, setT] = useState(to);
    const csv = () => {
        const rows = [['Date', 'Revenue (KES)', 'Bookings', 'Tickets', 'Online revenue'], ...daily.map((d) => [d.date, d.revenue, d.bookings, d.tickets, d.online])];
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' })); a.download = `sales_${from}_${to}.csv`; a.click();
    };
    return (
        <AdminLayout title="Reports">
            <Head title="Reports" />
            <form className="mb-6 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); router.get('/admin/reports', { from: f, to: t }); }}>
                <div><label className="label">From</label><input type="date" value={f} onChange={(e) => setF(e.target.value)} /></div>
                <div><label className="label">To</label><input type="date" value={t} onChange={(e) => setT(e.target.value)} /></div>
                <button className="btn-primary">Apply</button><button type="button" className="btn-ghost" onClick={csv}>Export CSV</button>
            </form>
            <div className="grid gap-4 sm:grid-cols-3"><Stat label="Revenue" value={kes(totals.revenue)} /><Stat label="Paid bookings" value={String(totals.bookings)} /><Stat label="Tickets" value={String(totals.tickets)} /></div>
            <section className="card mt-6 p-5"><h2 className="mb-4 font-display text-lg font-bold text-white">Daily sales</h2><BarChart data={daily.map((d) => ({ label: d.date.slice(5), value: d.revenue }))} /></section>
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <section className="card p-5"><h2 className="mb-3 font-display text-lg font-bold text-white">Monthly sales</h2>
                    <table className="w-full text-sm"><thead className="text-left text-xs uppercase text-zinc-500"><tr><th className="py-2">Month</th><th>Bookings</th><th>Tickets</th><th className="text-right">Revenue</th></tr></thead>
                        <tbody className="divide-y divide-ink-700">{monthly.map((m) => <tr key={m.month}><td className="py-2">{m.month}</td><td>{m.bookings}</td><td>{m.tickets}</td><td className="text-right font-semibold text-accent-400">{kes(m.revenue)}</td></tr>)}</tbody></table></section>
                <section className="card p-5"><h2 className="mb-3 font-display text-lg font-bold text-white">Revenue by movie</h2>
                    <ul className="space-y-3 text-sm">{byMovie.map((m) => <li key={m.title}><div className="flex justify-between"><span>{m.title}</span><span className="font-semibold text-accent-400">{kes(m.revenue)}</span></div>
                        <Occupancy pct={Math.round((m.revenue / Math.max(1, byMovie[0].revenue)) * 100)} /></li>)}</ul></section>
            </div>
            <section className="card mt-6 overflow-x-auto p-5"><h2 className="mb-3 font-display text-lg font-bold text-white">Occupancy by showtime</h2>
                <table className="w-full min-w-[560px] text-sm"><thead className="text-left text-xs uppercase text-zinc-500"><tr><th className="py-2">Movie</th><th>Hall</th><th>When</th><th>Sold</th><th className="w-40">Occupancy</th></tr></thead>
                    <tbody className="divide-y divide-ink-700">{occupancy.map((o, i) => <tr key={i}><td className="py-2">{o.movie}</td><td>{o.hall}</td><td>{o.when}</td><td>{o.sold}/{o.capacity}</td><td><div className="flex items-center gap-2"><Occupancy pct={o.pct} /><span className="w-9 text-xs text-zinc-400">{o.pct}%</span></div></td></tr>)}</tbody></table></section>
        </AdminLayout>
    );
}
