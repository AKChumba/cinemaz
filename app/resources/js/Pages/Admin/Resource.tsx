import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import TmdbImport from '@/Components/TmdbImport';

interface Field { name: string; label: string; type: string; options?: [string | number, string][]; default?: any; step?: string; map?: string }
interface Col { key: string; label: string; badge?: boolean; bool?: boolean }
interface Props { title: string; base: string; singular: string; columns: Col[]; rows: any[]; fields: Field[]; deleteLabel?: string; lockedOnEdit?: string[]; tmdb?: boolean }

const fmt = (type: string, v: any) => (v == null ? '' : type === 'date' ? String(v).slice(0, 10) : type === 'datetime' ? String(v).replace(' ', 'T').slice(0, 16) : v);

export default function Resource({ title, base, singular, columns, rows, fields, deleteLabel = 'Delete', lockedOnEdit = [], tmdb }: Props) {
    const blank = Object.fromEntries(fields.map((f) => [f.name, f.default ?? (f.type === 'checkbox' ? false : '')]));
    const form = useForm<Record<string, any>>(blank);
    const [editing, setEditing] = useState<any | null>(null);
    const [open, setOpen] = useState(false);
    const [importing, setImporting] = useState(false);

    const openNew = () => { setEditing(null); form.setData(blank); form.clearErrors(); setOpen(true); };
    const openEdit = (row: any) => {
        setEditing(row);
        form.setData(Object.fromEntries(fields.map((f) => [f.name, fmt(f.type, row[f.map ?? f.name]) ?? ''])));
        form.clearErrors(); setOpen(true);
    };
    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const opts = { preserveScroll: true, onSuccess: () => setOpen(false) };
        editing ? form.put(`${base}/${editing.id}`, opts) : form.post(base, opts);
    };
    const remove = (row: any) => { if (confirm(`${deleteLabel} this ${singular}?`)) router.delete(`${base}/${row.id}`, { preserveScroll: true }); };

    return (
        <AdminLayout title={title}>
            <Head title={title} />
            <div className="mb-5 flex justify-end gap-3">{tmdb && <button className="btn-ghost" onClick={() => setImporting(true)}>Import from TMDB</button>}<button className="btn-primary" onClick={openNew}>+ Add {singular}</button></div>{importing && <TmdbImport onClose={() => setImporting(false)} />}
            <div className="card overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                    <thead className="border-b border-ink-700 text-left text-xs uppercase tracking-wider text-zinc-500"><tr>{columns.map((c) => <th key={c.key} className="px-4 py-3">{c.label}</th>)}<th /></tr></thead>
                    <tbody className="divide-y divide-ink-700">
                        {rows.map((r) => (
                            <tr key={r.id} className="hover:bg-ink-800/60">
                                {columns.map((c) => (
                                    <td key={c.key} className="px-4 py-3">
                                        {c.badge ? <span className={`chip capitalize ${['now_showing', 'scheduled'].includes(r[c.key]) ? '!border-emerald-500/50 text-emerald-400' : r[c.key] === 'cancelled' ? '!border-crimson-500/50 text-crimson-500' : ''}`}>{String(r[c.key]).replace('_', ' ')}</span>
                                            : c.bool ? (r[c.key] ? '✓' : '—') : r[c.key]}
                                    </td>
                                ))}
                                <td className="whitespace-nowrap px-4 py-3 text-right"><button className="mr-3 text-accent-400 hover:underline" onClick={() => openEdit(r)}>Edit</button><button className="text-crimson-500 hover:underline" onClick={() => remove(r)}>{deleteLabel}</button></td>
                            </tr>
                        ))}
                        {rows.length === 0 && <tr><td colSpan={columns.length + 1} className="px-4 py-10 text-center text-zinc-500">Nothing here yet.</td></tr>}
                    </tbody>
                </table>
            </div>
            {open && (
                <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={() => setOpen(false)}>
                    <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-md space-y-4 overflow-y-auto border-l border-ink-600 bg-ink-900 p-6">
                        <h2 className="font-display text-xl font-bold text-white">{editing ? 'Edit' : 'Add'} {singular}</h2>
                        {fields.map((f) => {
                            const locked = !!editing && lockedOnEdit.includes(f.name);
                            const err = form.errors[f.name];
                            return (
                                <div key={f.name}>
                                    {f.type === 'checkbox' ? (
                                        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!form.data[f.name]} onChange={(e) => form.setData(f.name, e.target.checked)} />{f.label}</label>
                                    ) : (
                                        <>
                                            <label className="label">{f.label}</label>
                                            {f.type === 'textarea' ? <textarea rows={4} className="w-full" value={form.data[f.name]} onChange={(e) => form.setData(f.name, e.target.value)} />
                                                : f.type === 'select' ? <select className="w-full" disabled={locked} value={form.data[f.name]} onChange={(e) => form.setData(f.name, e.target.value)}>{!f.default && <option value="">Select…</option>}{f.options!.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                                                    : <input className="w-full" disabled={locked} type={f.type === 'datetime' ? 'datetime-local' : f.type} step={f.step} value={form.data[f.name] ?? ''} onChange={(e) => form.setData(f.name, e.target.value)} />}
                                        </>
                                    )}
                                    {err && <p className="mt-1 text-sm text-crimson-500">{err}</p>}
                                </div>
                            );
                        })}
                        <div className="flex gap-3 pt-2"><button className="btn-primary flex-1" disabled={form.processing}>{form.processing ? 'Saving…' : 'Save'}</button><button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button></div>
                    </form>
                </div>
            )}
        </AdminLayout>
    );
}
