import { Head } from '@inertiajs/react';
import SiteLayout from '@/Layouts/SiteLayout';
import { Steps } from '@/Components/Booking';
import { Img } from '@/Components/Media';
import { ShowtimeDto } from '@/types';
import { kes } from '@/lib/util';

interface Props {
    booking: { reference: string; customer_name: string; total: number; discount: number; payment_method: string; paid_at: string };
    showtime: ShowtimeDto;
    tickets: { seat: string; type: string; status: string; svg: string }[];
}

export default function Ticket({ booking, showtime, tickets }: Props) {
    return (
        <SiteLayout bare>
            <Head title={`Tickets · ${booking.reference}`} />
            <div className="border-b border-ink-700 print:hidden"><div className="mx-auto flex max-w-[1320px] items-center px-4 py-4 sm:px-8"><Steps current={3} /></div></div>
            <div className="mx-auto max-w-3xl px-4 py-10 sm:px-8">
                <div className="mb-8 flex flex-wrap items-end justify-between gap-4 print:hidden">
                    <div>
                        <p className="eyebrow !text-emerald-400">Booking confirmed</p>
                        <h1 className="mt-1 font-display text-3xl font-black uppercase">Your tickets</h1>
                        <p className="mt-1 text-sm text-zinc-400">Reference <b className="font-mono text-white">{booking.reference}</b>. Show a QR code at the entrance.</p>
                    </div>
                    <button className="btn-ghost" onClick={() => window.print()}>Print / save PDF</button>
                </div>
                <div className="space-y-4">
                    {tickets.map((t) => (
                        <article key={t.seat} className="relative flex border border-ink-600 bg-ink-900 print:break-inside-avoid print:border-black print:bg-white">
                            <Img src={showtime.movie.poster_url} fallback={`/posters/${showtime.movie.slug}.svg`} alt="" className="hidden w-32 shrink-0 object-cover sm:block" />
                            <div className="flex flex-1 flex-col justify-between p-5">
                                <div>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-500">Cinemaz · Admit one</p>
                                    <h2 className="mt-1 font-display text-2xl font-black leading-tight text-white print:text-black">{showtime.movie.title}</h2>
                                </div>
                                <dl className="mt-5 grid grid-cols-4 gap-3 text-sm">
                                    <div className="col-span-2"><dt className="label !mb-0.5">Date</dt><dd className="font-semibold text-white print:text-black">{showtime.starts_at}</dd></div>
                                    <div><dt className="label !mb-0.5">Time</dt><dd className="font-semibold text-white print:text-black">{showtime.time}</dd></div>
                                    <div><dt className="label !mb-0.5">Seat</dt><dd className="font-display text-2xl font-black leading-none text-white print:text-black">{t.seat}</dd></div>
                                    {showtime.location && <div className="col-span-2"><dt className="label !mb-0.5">Location</dt><dd className="text-zinc-300 print:text-black">{showtime.location}{showtime.address ? `, ${showtime.address}` : ''}</dd></div>}
                                    <div className="col-span-2"><dt className="label !mb-0.5">Hall</dt><dd className="text-zinc-300 print:text-black">{showtime.hall}</dd></div>
                                    <div className="col-span-2"><dt className="label !mb-0.5">Guest</dt><dd className="truncate text-zinc-300 print:text-black">{booking.customer_name}</dd></div>
                                </dl>
                            </div>
                            <div className="relative flex w-40 shrink-0 flex-col items-center justify-center border-l-2 border-dashed border-ink-600 bg-white p-3">
                                <div className="h-32 w-32" dangerouslySetInnerHTML={{ __html: t.svg }} />
                                <span className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">{t.type}</span>
                                {t.status !== 'valid' && <span className="absolute inset-0 grid place-items-center bg-black/80 text-sm font-black uppercase tracking-widest text-white">{t.status === 'used' ? 'Used' : 'Void'}</span>}
                            </div>
                        </article>
                    ))}
                </div>
                <p className="mt-6 text-sm text-zinc-500 print:hidden">
                    Total paid {kes(booking.total)}{booking.discount ? ` (saved ${kes(booking.discount)})` : ''} via {booking.payment_method}. A copy was sent by email and SMS.
                </p>
            </div>
        </SiteLayout>
    );
}
