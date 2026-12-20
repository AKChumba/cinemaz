import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import { PageProps } from '@/types';
import { kes } from '@/lib/util';

interface B { id: number; reference: string; customer: string; phone: string | null; channel: string; status: string; total: number; tickets: number; movie: string; show: string; method: string | null; receipt: string | null; created: string }
interface Pg { data: B[]; links: { url: string | null; label: string; active: boolean }[] }

const tone: Record<string, string> = { paid: '!border-emerald-500/50 text-emerald-400', pending: '!border-accent-500/50 text-accent-400', needs_refund: '!border-crimson-500/60 text-crimson-500', cancelled: 'text-zinc-500', expired: 'text-zinc-500' };

export default function Bookings({ bookings, filters }: { bookings: Pg; filters: { q?: string; status?: string; channel?: string } }) {
    const { auth } = usePage<PageProps>().props;
    const [q, setQ] = useState(filters.q ?? '');
    const go = (extra: object) => router.get('/admin/bookings', { ...filters, q, ...extra }, { preserveState: true });
    const manager = auth.user!.role === 'manager' || auth.user!.role === 'super_admin';
    return (
        <AdminLayout title="Bookings & payments">
            <Head title="Bookings" />
            <div className="mb-5 flex flex-wrap gap-3">
                <form onSubmit={(e) => { e.preventDefault(); go({}); }} className="flex gap-2"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Reference, phone or name" className="w-64" /><button className="btn-ghost">Search</button></form>
                <select value={filters.status ?? ''} onChange={(e) => go({ status: e.target.value })}><option value="">All statuses</option>{['paid', 'pending', 'needs_refund', 'cancelled', 'expired'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select>
                <select value={filters.channel ?? ''} onChange={(e) => go({ channel: e.target.value })}><option value="">Online + counter</option><option value="online">Online</option><option value="counter">Counter</option></select>
            </div>
            <div className="card overflow-x-auto">
                <table className="w-full min-w-[820px] text-sm">
                    <thead className="border-b border-ink-700 text-left text-xs uppercase tracking-wider text-zinc-500"><tr><th className="px-4 py-3">Reference</th><th>Customer</th><th>Movie / show</th><th>Channel</th><th>Paid via</th><th>Total</th><th>Status</th><th /></tr></thead>
                    <tbody className="divide-y divide-ink-700">
                        {bookings.data.map((b) => (
                            <tr key={b.id} className="hover:bg-ink-800/60">
                                <td className="px-4 py-3 font-mono text-xs text-accent-300">{b.reference}<br /><span className="text-zinc-500">{b.created}</span></td>
                                <td>{b.customer}<br /><span className="text-xs text-zinc-500">{b.phone}</span></td>
                                <td>{b.movie}<br /><span className="text-xs text-zinc-500">{b.show} · {b.tickets} seat(s)</span></td>
                                <td className="capitalize">{b.channel}</td>
                                <td className="capitalize">{b.method ?? '—'}{b.receipt && <><br /><span className="font-mono text-xs text-zinc-500">{b.receipt}</span></>}</td>
                                <td className="font-semibold">{kes(b.total)}</td>
                                <td><span className={`chip capitalize ${tone[b.status]}`}>{b.status.replace('_', ' ')}</span></td>
                                <td className="whitespace-nowrap px-4 text-right">
                                    {b.status === 'paid' && <Link href={`/tickets/${b.reference}`} className="mr-3 text-accent-400 hover:underline">Tickets</Link>}
                                    {manager && ['paid', 'pending', 'needs_refund'].includes(b.status) && <button className="text-crimson-500 hover:underline" onClick={() => confirm(`Cancel ${b.reference}? Tickets are voided and seats released.`) && router.post(`/admin/bookings/${b.id}/cancel`, {}, { preserveScroll: true })}>Cancel</button>}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className="mt-4 flex flex-wrap gap-1">{bookings.links.map((l, i) => <button key={i} disabled={!l.url} onClick={() => l.url && router.get(l.url, {}, { preserveState: true })} className={`rounded px-3 py-1 text-sm ${l.active ? 'bg-accent-500 text-white' : 'text-zinc-400 hover:bg-ink-700'}`} dangerouslySetInnerHTML={{ __html: l.label }} />)}</div>
        </AdminLayout>
    );
}
