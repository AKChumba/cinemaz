import { Head, Link } from '@inertiajs/react';
import SiteLayout from '@/Layouts/SiteLayout';
import { Img } from '@/Components/Media';
import { kes } from '@/lib/util';

interface B { reference: string; status: string; total: number; tickets: number; movie: string; poster: string | null; starts_at: string; upcoming: boolean }

export default function MyBookings({ bookings }: { bookings: B[] }) {
    return (
        <SiteLayout>
            <Head title="My tickets" />
            <div className="mx-auto max-w-3xl px-4 py-12 sm:px-8">
                <h1 className="section-title mb-8 border-b border-ink-700 pb-4">My tickets</h1>
                {bookings.length === 0 && <p className="border border-ink-700 p-10 text-center text-zinc-400">No bookings yet. <Link href="/" className="font-semibold text-white underline">Find a film</Link></p>}
                <div className="divide-y divide-ink-700 border-y border-ink-700">
                    {bookings.map((b) => (
                        <Link key={b.reference} href={b.status === 'paid' ? `/tickets/${b.reference}` : `/bookings/${b.reference}/resume`} className="flex gap-5 py-5 transition hover:bg-ink-900">
                            <Img src={b.poster} alt="" className="h-28 w-[75px] shrink-0 object-cover" />
                            <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-3">
                                    <h2 className="font-display text-xl font-extrabold leading-tight text-white">{b.movie}</h2>
                                    <span className={`shrink-0 text-[11px] font-bold uppercase tracking-wider ${b.status === 'paid' ? (b.upcoming ? 'text-emerald-400' : 'text-zinc-500') : 'text-accent-400'}`}>{b.status === 'paid' ? (b.upcoming ? 'Upcoming' : 'Attended') : 'Awaiting payment'}</span>
                                </div>
                                <p className="mt-1 text-sm text-zinc-400">{b.starts_at}</p>
                                <p className="mt-3 text-xs text-zinc-500"><span className="font-mono text-zinc-300">{b.reference}</span>{b.status === 'pending' && <span className="ml-2 font-semibold text-white underline">Complete payment</span>} · {b.tickets} ticket{b.tickets === 1 ? '' : 's'} · {kes(b.total)}</p>
                            </div>
                        </Link>
                    ))}
                </div>
            </div>
        </SiteLayout>
    );
}
