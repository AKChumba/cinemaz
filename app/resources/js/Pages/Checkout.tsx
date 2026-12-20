import { Head, router, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import SiteLayout from '@/Layouts/SiteLayout';
import { Steps, Summary } from '@/Components/Booking';
import { PageProps, ShowtimeDto } from '@/types';
import { api, kes } from '@/lib/util';

interface Props { showtime: ShowtimeDto; seats: { id: number; label: string; type: string; price: number }[]; subtotal: number; expiresAt: string; lockedPromo?: { code: string; name: string; discount: number } | null }
type Phase = 'form' | 'waiting' | 'failed';

export default function Checkout({ showtime, seats, subtotal, expiresAt, lockedPromo }: Props) {
    const { auth } = usePage<PageProps>().props;
    const [phone, setPhone] = useState('');
    const [promo, setPromo] = useState('');
    const [applied, setApplied] = useState<{ code: string; name: string; discount: number } | null>(lockedPromo ?? null);
    const [promoErr, setPromoErr] = useState('');
    const [err, setErr] = useState('');
    const [phase, setPhase] = useState<Phase>('form');
    const [busy, setBusy] = useState(false);
    const [left, setLeft] = useState(() => Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)));
    const ref = useRef<string | null>(null);
    const total = subtotal - (applied?.discount ?? 0);

    useEffect(() => { const t = setInterval(() => setLeft((l) => l - 1), 1000); return () => clearInterval(t); }, []);
    useEffect(() => { if (left <= 0 && phase === 'form') router.visit('/'); }, [left, phase]);

    // After the STK prompt: poll the server (which verifies with Daraja) until paid / failed.
    useEffect(() => {
        if (phase !== 'waiting') return;
        let n = 0;
        const t = setInterval(async () => {
            n++;
            const r = await api<{ status: string; payment: string; message?: string }>(`/bookings/${ref.current}/status`);
            if (!r.ok) return;
            const fail = (m: string) => { clearInterval(t); setErr(m); setPhase('failed'); };
            if (r.data.status === 'paid') { clearInterval(t); router.visit(`/tickets/${ref.current}`); }
            else if (r.data.status === 'needs_refund') fail('Your payment was received but the seats were released. Our team will refund you shortly.');
            else if (r.data.payment === 'failed' || r.data.payment === 'cancelled') fail(r.data.payment === 'cancelled' ? 'You cancelled the M-Pesa prompt.' : r.data.message || 'The payment was not completed.');
            else if (n > 60) fail('We have not received a confirmation yet. If money was deducted your tickets will arrive by SMS.');
        }, 3000);
        return () => clearInterval(t);
    }, [phase]);

    const applyPromo = async () => {
        setPromoErr('');
        const r = await api('/checkout/promo', 'POST', { code: promo, subtotal });
        if (r.ok) setApplied(r.data); else { setApplied(null); setPromoErr(r.data?.message || 'Invalid code'); }
    };
    const pay = async () => {
        setErr(''); setBusy(true);
        const r = await api<{ reference: string; message?: string }>('/checkout/pay', 'POST', { phone, promo: applied?.code });
        setBusy(false);
        if (!r.ok) { setErr(r.data?.message || (r.status === 419 ? 'Session expired. Refresh the page.' : 'Something went wrong.')); return; }
        ref.current = r.data.reference; setPhase('waiting');
    };
    const mm = String(Math.max(0, Math.floor(left / 60))).padStart(2, '0'), ss = String(Math.max(0, left % 60)).padStart(2, '0');

    return (
        <SiteLayout bare>
            <Head title="Payment" />
            <div className="border-b border-ink-700"><div className="mx-auto flex max-w-[1320px] items-center justify-between px-4 py-4 sm:px-8"><Steps current={2} /></div></div>
            <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-10 sm:px-8 lg:grid-cols-[1fr_380px]">
                <section className="max-w-xl">
                    <h1 className="font-display text-2xl font-black uppercase">Payment</h1>
                    {phase === 'waiting' ? (
                        <div className="mt-6 border border-ink-700 bg-ink-900 p-8">
                            <div className="mb-5 h-10 w-10 animate-spin rounded-full border-[3px] border-ink-600 border-t-white" />
                            <h2 className="font-display text-2xl font-extrabold">Check your phone</h2>
                            <p className="mt-2 leading-relaxed text-zinc-400">We sent an M-Pesa prompt for <b className="text-white">{kes(total)}</b> to <b className="text-white">{phone}</b>. Enter your PIN to complete the purchase.</p>
                            <p className="mt-5 text-xs text-zinc-500">Keep this page open. Your tickets appear automatically once payment is confirmed.</p>
                        </div>
                    ) : (
                        <div className="mt-6 space-y-7">
                            <div className={`flex items-center justify-between border px-4 py-3 text-sm ${left < 90 ? 'border-accent-600 text-accent-300' : 'border-ink-600 text-zinc-300'}`}>
                                <span>Your seats are held for</span><span className="font-mono text-lg font-bold text-white">{mm}:{ss}</span>
                            </div>
                            <div>
                                <label className="label" htmlFor="phone">M-Pesa phone number</label>
                                <input id="phone" inputMode="tel" autoComplete="tel" placeholder="0712 345 678" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full !py-3.5 text-lg" />
                                <p className="mt-2 text-xs text-zinc-500">Safaricom number. You'll get a prompt to enter your M-Pesa PIN.</p>
                            </div>
                            <div>
                                <label className="label" htmlFor="promo">Promo code <span className="font-normal normal-case tracking-normal">(optional)</span></label>
                                <div className="flex gap-2">
                                    <input id="promo" value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} placeholder="WELCOME10" className="flex-1 uppercase" />
                                    <button type="button" className="btn-ghost" onClick={applyPromo} disabled={!promo || !!lockedPromo}>Apply</button>
                                </div>
                                {promoErr && <p className="mt-2 text-sm text-accent-400">{promoErr}</p>}
                                {applied && <p className="mt-2 text-sm text-emerald-400">{applied.name}: you save {kes(applied.discount)}</p>}
                            </div>
                            {err && <p className="border border-accent-600 bg-accent-600/10 px-4 py-3 text-sm text-accent-300">{err}</p>}
                            <button className="btn-primary w-full !py-4 text-sm" disabled={!phone || !auth.user || busy} onClick={pay}>
                                {busy ? 'Sending prompt…' : phase === 'failed' ? 'Try again' : `Pay ${kes(total)} with M-Pesa`}
                            </button>
                        </div>
                    )}
                </section>
                <Summary showtime={showtime} lines={seats.map((s) => ({ key: s.id, label: s.label, type: s.type, price: s.price }))} discount={applied ? { code: applied.code, amount: applied.discount } : null} />
            </div>
        </SiteLayout>
    );
}
