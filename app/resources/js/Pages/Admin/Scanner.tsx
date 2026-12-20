import { Head } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import AdminLayout from '@/Layouts/AdminLayout';
import { api } from '@/lib/util';

interface Res { result: 'ok' | 'used' | 'void' | 'invalid' | 'wrong_day'; ticket: null | { seat: string; movie: string; hall: string; location?: string | null; when: string; customer: string; reference: string; used_at: string | null } }
const META: Record<string, { label: string; tone: string; hint: string }> = {
    ok: { label: 'VALID · ADMIT', tone: 'bg-emerald-600', hint: 'Ticket checked in.' },
    used: { label: 'ALREADY USED', tone: 'bg-crimson-600', hint: 'This ticket was scanned before.' },
    void: { label: 'TICKET VOID', tone: 'bg-crimson-600', hint: 'Cancelled or unpaid booking.' },
    wrong_day: { label: 'WRONG SHOWING', tone: 'bg-amber-600', hint: 'Not within the entry window for this showing.' },
    wrong_location: { label: 'WRONG LOCATION', tone: 'bg-amber-600', hint: 'This ticket is for another Cinemaz location.' },
    invalid: { label: 'INVALID CODE', tone: 'bg-crimson-600', hint: 'Not a genuine Cinemaz ticket.' },
};

export default function Scanner({ today }: { today: number }) {
    const video = useRef<HTMLVideoElement>(null);
    const [res, setRes] = useState<Res | null>(null);
    const [manual, setManual] = useState('');
    const [count, setCount] = useState(today);
    const [camErr, setCamErr] = useState('');
    const lock = useRef(false);

    const submit = useCallback(async (payload: string) => {
        if (lock.current) return; lock.current = true;
        const r = await api<Res>('/admin/scan', 'POST', { payload });
        if (r.ok) { setRes(r.data); if (r.data.result === 'ok') setCount((c) => c + 1); navigator.vibrate?.(r.data.result === 'ok' ? 80 : [200, 80, 200]); }
        setTimeout(() => { lock.current = false; }, 2200);
    }, []);

    useEffect(() => {
        let stream: MediaStream | undefined, raf = 0, stop = false;
        const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment' } }).then((s) => {
            stream = s; const v = video.current!; v.srcObject = s; v.play();
            const tick = () => {
                if (stop) return;
                if (v.readyState === v.HAVE_ENOUGH_DATA && !lock.current) {
                    canvas.width = v.videoWidth; canvas.height = v.videoHeight; ctx.drawImage(v, 0, 0);
                    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    const code = jsQR(img.data, img.width, img.height);
                    if (code?.data) submit(code.data);
                }
                raf = requestAnimationFrame(tick);
            };
            tick();
        }).catch(() => setCamErr('Camera unavailable. Allow camera access (HTTPS required) or type the code below.'));
        return () => { stop = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
    }, [submit]);

    const m = res && META[res.result];
    return (
        <AdminLayout title="Ticket scanner">
            <Head title="Scanner" />
            <div className="mx-auto max-w-md space-y-4">
                <div className="relative aspect-square overflow-hidden rounded-2xl border border-ink-600 bg-black">
                    <video ref={video} className="h-full w-full object-cover" playsInline muted />
                    <div className="pointer-events-none absolute inset-8 rounded-xl border-2 border-accent-400/70" />
                    {camErr && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-zinc-400">{camErr}</p>}
                </div>
                <p className="text-center text-sm text-zinc-400">Checked in today: <b className="text-accent-400">{count}</b></p>
                {res && m && (
                    <div className={`${m.tone} rounded-2xl p-5 text-white shadow-lg`}>
                        <p className="text-center text-2xl font-extrabold tracking-wide">{m.label}</p>
                        <p className="text-center text-sm opacity-90">{m.hint}</p>
                        {res.ticket && (
                            <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-white/30 pt-3 text-sm">
                                <div><dt className="opacity-70">Movie</dt><dd className="font-semibold">{res.ticket.movie}</dd></div><div><dt className="opacity-70">Seat</dt><dd className="text-xl font-bold">{res.ticket.seat}</dd></div>
                                <div><dt className="opacity-70">Showing</dt><dd>{res.ticket.when}</dd></div><div><dt className="opacity-70">Hall</dt><dd>{res.ticket.hall}</dd></div>
                                <div><dt className="opacity-70">Guest</dt><dd>{res.ticket.customer}</dd></div><div><dt className="opacity-70">Ref</dt><dd className="font-mono">{res.ticket.reference}</dd></div>
                                {res.result === 'used' && res.ticket.used_at && <div className="col-span-2"><dt className="opacity-70">First scanned at</dt><dd>{res.ticket.used_at}</dd></div>}
                            </dl>
                        )}
                    </div>
                )}
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (manual) { lock.current = false; submit(manual.trim()); setManual(''); } }}>
                    <input className="flex-1 font-mono text-sm" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Paste ticket code (RC1.…)" /><button className="btn-ghost">Check</button>
                </form>
            </div>
        </AdminLayout>
    );
}
