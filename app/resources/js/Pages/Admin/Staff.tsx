import { Head, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';

interface Row { id: number; name: string; email: string; role: string; location_id: number | null }

export default function Staff({ staff, locations, customers, keycloakUsers }: { staff: Row[]; locations: { id: number; name: string }[]; customers: number; keycloakUsers: string }) {
    return (
        <AdminLayout title="Staff">
            <Head title="Staff" />
            <div className="card mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
                <p className="max-w-xl text-sm text-zinc-400">Sign-in accounts and roles are managed in <b className="text-zinc-200">Keycloak</b>: create a user there and give them one role (<b>super_admin, manager, cashier, inspector</b>). They appear here after their first sign-in. {customers} customer account(s) registered.</p>
                <a href={keycloakUsers} target="_blank" rel="noreferrer" className="btn-primary">Manage users in Keycloak ↗</a>
            </div>
            <div className="card overflow-x-auto">
                <table className="w-full text-sm">
                    <thead className="border-b border-ink-700 text-left text-xs uppercase tracking-wider text-zinc-500"><tr><th className="px-4 py-3">Name</th><th>Email</th><th>Role</th><th>Works at</th></tr></thead>
                    <tbody className="divide-y divide-ink-700">
                        {staff.map((s) => (
                            <tr key={s.id}>
                                <td className="px-4 py-3">{s.name}</td><td className="text-zinc-400">{s.email}</td>
                                <td><span className="chip capitalize !border-accent-500/40 text-accent-300">{s.role.replace('_', ' ')}</span></td>
                                <td className="pr-4">
                                    {s.role === 'cashier' || s.role === 'inspector' ? (
                                        <select aria-label={`Location for ${s.name}`} className="w-full max-w-[12rem] !py-1.5" value={s.location_id ?? ''}
                                            onChange={(e) => router.put(`/admin/staff/${s.id}/location`, { location_id: e.target.value || null } as any, { preserveScroll: true })}>
                                            <option value="">All locations</option>
                                            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                                        </select>
                                    ) : <span className="text-zinc-600">All locations</span>}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </AdminLayout>
    );
}
