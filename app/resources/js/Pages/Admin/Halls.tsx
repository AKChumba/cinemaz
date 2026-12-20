import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';

interface S { id: number; row_label: string; number: number; grid_col: number; type: 'standard' | 'vip' | 'accessible'; is_active: boolean }
interface H { id: number; location_id: number | null; location: string | null; name: string; screen_type: string; is_active: boolean; seats_count: number; seats: S[] }
const NEXT: Record<string, string> = { standard: 'vip', vip: 'accessible', accessible: 'off', off: 'standard' };
const stateOf = (s: S) => (s.is_active ? s.type : 'off');

function Editor({ hall }: { hall: H }) {
    const [seats, setSeats] = useState(hall.seats);
    const [saving, setSaving] = useState(false);
    const cycle = (id: number) => setSeats((p) => p.map((s) => {
        if (s.id !== id) return s;
        const n = NEXT[stateOf(s)];
        return n === 'off' ? { ...s, is_active: false } : { ...s, is_active: true, type: n as S['type'] };
    }));
    const rows = [...new Set(seats.map((s) => s.row_label))];
    const cols = Math.max(...seats.map((s) => s.grid_col));
    const color: Record<string, string> = { standard: 'bg-ink-600 text-zinc-300', vip: 'border border-accent-500 bg-accent-500/20 text-accent-300', accessible: 'border border-sky-400 bg-sky-400/20 text-sky-300', off: 'bg-transparent border border-dashed border-ink-500 text-ink-500' };
    return (
        <div>
            <p className="mb-3 text-xs text-zinc-500">Click a seat to cycle: standard → VIP → accessible → out of service. Changes apply to showtimes created afterwards.</p>
            <div className="overflow-x-auto"><div className="mx-auto w-max space-y-1">
                {rows.map((r) => (
                    <div key={r} className="flex items-center gap-2"><span className="w-4 text-xs text-zinc-500">{r}</span>
                        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, 1.75rem)` }}>
                            {seats.filter((s) => s.row_label === r).map((s) => <button key={s.id} style={{ gridColumn: s.grid_col }} onClick={() => cycle(s.id)} className={`h-7 rounded-t-md text-[10px] font-semibold ${color[stateOf(s)]}`}>{s.number}</button>)}
                        </div></div>
                ))}
            </div></div>
            <button className="btn-primary mt-4" disabled={saving} onClick={() => { setSaving(true); router.put(`/admin/halls/${hall.id}/seats`, { seats: seats.map((s) => ({ id: s.id, type: s.type, is_active: s.is_active })) } as any, { preserveScroll: true, onFinish: () => setSaving(false) }); }}>Save seat configuration</button>
        </div>
    );
}

export default function Halls({ halls, locations }: { halls: H[]; locations: { id: number; name: string }[] }) {
    const [open, setOpen] = useState<number | null>(null);
    const f = useForm({ location_id: locations[0]?.id ?? 0, name: '', screen_type: '2D', rows: 8, per_row: 12, aisle_after: 6, vip_rows: 2 });
    const num = (k: keyof typeof f.data) => (e: React.ChangeEvent<HTMLInputElement>) => f.setData(k, Number(e.target.value) as never);
    return (
        <AdminLayout title="Halls & seating">
            <Head title="Halls" />
            <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
                <div className="space-y-4">
                    {halls.map((h) => (
                        <section key={h.id} className="card p-5">
                            <button className="flex w-full items-center justify-between text-left" onClick={() => setOpen(open === h.id ? null : h.id)}>
                                <div><h2 className="font-display text-lg font-bold text-white">{h.name}</h2><p className="text-xs text-zinc-500">{h.location ?? 'No location'} · {h.screen_type} · {h.seats_count} seats</p></div>
                                <span className="text-accent-400">{open === h.id ? 'Close' : 'Configure seats'}</span>
                            </button>
                            {open === h.id && <div className="mt-5 border-t border-ink-700 pt-5"><Editor hall={h} /></div>}
                        </section>
                    ))}
                </div>
                <form className="card h-fit space-y-3 p-5" onSubmit={(e) => { e.preventDefault(); f.post('/admin/halls', { preserveScroll: true, onSuccess: () => f.reset('name') }); }}>
                    <h2 className="font-display text-lg font-bold text-white">New hall</h2>
                    <div><label className="label">Location</label><select className="w-full" value={f.data.location_id} onChange={(e) => f.setData('location_id', Number(e.target.value))}>{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>{f.errors.location_id && <p className="text-sm text-crimson-500">{f.errors.location_id}</p>}</div>
                    <div><label className="label">Name</label><input className="w-full" value={f.data.name} onChange={(e) => f.setData('name', e.target.value)} />{f.errors.name && <p className="text-sm text-crimson-500">{f.errors.name}</p>}</div>
                    <div><label className="label">Screen</label><select className="w-full" value={f.data.screen_type} onChange={(e) => f.setData('screen_type', e.target.value)}><option>2D</option><option>3D</option><option>IMAX</option></select></div>
                    <div className="grid grid-cols-2 gap-3">
                        <div><label className="label">Rows (A…)</label><input type="number" className="w-full" value={f.data.rows} onChange={num('rows')} /></div>
                        <div><label className="label">Seats / row</label><input type="number" className="w-full" value={f.data.per_row} onChange={num('per_row')} /></div>
                        <div><label className="label">Aisle after seat</label><input type="number" className="w-full" value={f.data.aisle_after} onChange={num('aisle_after')} /></div>
                        <div><label className="label">VIP back rows</label><input type="number" className="w-full" value={f.data.vip_rows} onChange={num('vip_rows')} /></div>
                    </div>
                    <button className="btn-primary w-full" disabled={f.processing || !f.data.name || !f.data.location_id}>Generate layout</button>
                </form>
            </div>
        </AdminLayout>
    );
}
