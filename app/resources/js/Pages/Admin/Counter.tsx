import { Head, Link } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { kes } from '@/lib/util';

export default function Counter({ showtimes }: { showtimes: { id: number; movie: string; poster: string | null; hall: string; when: string; left: number; price: number }[] }) {
    return (
        <AdminLayout title="Counter sales">
            <Head title="Counter sales" />
            <p className="mb-5 text-sm text-zinc-400">Pick a showing to sell walk-in tickets. Seats are shared live with online customers.</p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {showtimes.map((s) => (
                    <Link key={s.id} href={`/admin/counter/${s.id}`} className="card flex gap-3 p-3 transition hover:border-accent-500">
                        <img src={s.poster || ''} alt="" className="h-20 w-14 rounded object-cover" />
                        <div className="min-w-0 flex-1"><h3 className="truncate font-semibold text-white">{s.movie}</h3><p className="text-sm text-zinc-400">{s.when}</p><p className="text-xs text-zinc-500">{s.hall}</p>
                            <p className="mt-1 text-xs"><span className="text-accent-400">{kes(s.price)}</span> · <span className={s.left < 10 ? 'text-crimson-500' : 'text-zinc-400'}>{s.left} left</span></p></div>
                    </Link>
                ))}
            </div>
        </AdminLayout>
    );
}
