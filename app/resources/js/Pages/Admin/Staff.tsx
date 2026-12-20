import { Head } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';

export default function Staff({ staff, customers, keycloakUsers }: { staff: { id: number; name: string; email: string; role: string; updated_at: string }[]; customers: number; keycloakUsers: string }) {
    return (
        <AdminLayout title="Staff">
            <Head title="Staff" />
            <div className="card mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
                <p className="max-w-xl text-sm text-zinc-400">Accounts and roles are managed centrally in <b className="text-zinc-200">Keycloak</b> (realm <code>rupas-cinemaz</code>). Create a user there and assign one of the roles: <b>super_admin, manager, cashier, inspector</b>. Roles sync into this app when they next sign in. {customers} customer account(s) registered.</p>
                <a href={keycloakUsers} target="_blank" rel="noreferrer" className="btn-primary">Manage users in Keycloak ↗</a>
            </div>
            <div className="card overflow-x-auto">
                <table className="w-full text-sm"><thead className="border-b border-ink-700 text-left text-xs uppercase tracking-wider text-zinc-500"><tr><th className="px-4 py-3">Name</th><th>Email</th><th>Role</th></tr></thead>
                    <tbody className="divide-y divide-ink-700">{staff.map((s) => <tr key={s.id}><td className="px-4 py-3">{s.name}</td><td className="text-zinc-400">{s.email}</td><td><span className="chip capitalize !border-accent-500/40 text-accent-300">{s.role.replace('_', ' ')}</span></td></tr>)}</tbody></table>
            </div>
        </AdminLayout>
    );
}
