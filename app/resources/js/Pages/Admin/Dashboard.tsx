import { Head, Link } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { BarChart, Occupancy, Stat } from '@/Components/Charts';
import { kes } from '@/lib/util';

interface Props {
    kpi: { today: number; month: number; ticketsToday: number; onlineShare: number; counterShare: number; needsRefund: number };
    daily: { date: string; revenue: number; bookings: number; tickets: number }[];
    upcoming: { id: number; movie: string; hall: string; when: string; sold: number; capacity: number; pct: number }[];
}

export default function Dashboard({ kpi, daily, upcoming }: Props) {
    const total = kpi.onlineShare + kpi.counterShare || 1;
    return (
        <AdminLayout title="Dashboard">
            <Head title="Dashboard" />
            {kpi.needsRefund > 0 && <Link href="/admin/bookings?status=needs_refund" className="mb-5 block rounded-lg border border-crimson-500/50 bg-crimson-600/10 px-4 py-3 text-sm text-crimson-500">⚠ {kpi.needsRefund} booking(s) were paid after the seats were released and need a manual refund. Review →</Link>}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat label="Revenue today" value={kes(kpi.today)} />
                <Stat label="Revenue this month" value={kes(kpi.month)} />
                <Stat label="Tickets sold today" value={String(kpi.ticketsToday)} />
                <Stat label="Online vs counter (month)" value={`${Math.round((kpi.onlineShare / total) * 100)}% / ${Math.round((kpi.counterShare / total) * 100)}%`} hint={`${kpi.onlineShare} online · ${kpi.counterShare} counter bookings`} />
            </div>
            <div className="mt-6 grid gap-6 xl:grid-cols-[2fr_1fr]">
                <section className="card p-5">
                    <h2 className="mb-4 font-display text-lg font-bold text-white">Daily sales · last 14 days</h2>
                    <BarChart data={daily.map((d) => ({ label: d.date.slice(5), value: d.revenue }))} />
                </section>
                <section className="card p-5">
                    <h2 className="mb-4 font-display text-lg font-bold text-white">Upcoming occupancy</h2>
                    <ul className="space-y-4">
                        {upcoming.map((u) => (
                            <li key={u.id}><div className="mb-1 flex justify-between text-sm"><span className="truncate pr-2 text-zinc-200">{u.movie}</span><span className="shrink-0 text-zinc-400">{u.pct}%</span></div>
                                <Occupancy pct={u.pct} /><p className="mt-1 text-xs text-zinc-500">{u.when} · {u.hall} · {u.sold}/{u.capacity}</p></li>
                        ))}
                        {upcoming.length === 0 && <li className="text-sm text-zinc-500">No upcoming showtimes.</li>}
                    </ul>
                </section>
            </div>
        </AdminLayout>
    );
}
