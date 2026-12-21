import ThemeToggle from '@/Components/ThemeToggle';
import { Link, router, usePage } from '@inertiajs/react';
import { PropsWithChildren, useState } from 'react';
import Brand from '@/Components/Brand';
import { PageProps } from '@/types';

const NAV: { href: string; label: string; roles: string[]; icon: string }[] = [
    { href: '/admin/dashboard', label: 'Dashboard', roles: ['manager'], icon: 'M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z' },
    { href: '/admin/counter', label: 'Counter sales', roles: ['manager', 'cashier'], icon: 'M3 7h18v10H3zM7 7V5h10v2M12 10v4' },
    { href: '/admin/scanner', label: 'Ticket scanner', roles: ['manager', 'inspector'], icon: 'M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M4 12h16' },
    { href: '/admin/bookings', label: 'Bookings', roles: ['manager', 'cashier'], icon: 'M4 6h16M4 12h16M4 18h10' },
    { href: '/admin/movies', label: 'Movies', roles: ['manager'], icon: 'M4 4h16v16H4zM8 4v16M16 4v16M4 9h4M4 15h4M16 9h4M16 15h4' },
    { href: '/admin/showtimes', label: 'Showtimes & pricing', roles: ['manager'], icon: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
    { href: '/admin/locations', label: 'Locations', roles: ['manager'], icon: 'M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z' },
    { href: '/admin/halls', label: 'Halls & seating', roles: ['manager'], icon: 'M3 18h18M5 18v-5h14v5M7 13V9h10v4' },
    { href: '/admin/promos', label: 'Promotions', roles: ['manager'], icon: 'M7 7h.01M3 12l9 9 9-9-9-9H3z' },
    { href: '/admin/reports', label: 'Reports', roles: ['manager'], icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
    { href: '/admin/staff', label: 'Staff', roles: ['manager'], icon: 'M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21a8 8 0 0116 0' },
];

export default function AdminLayout({ title, children }: PropsWithChildren<{ title: string }>) {
    const { auth, flash, errors } = usePage<PageProps & { errors: Record<string, string> }>().props;
    const [open, setOpen] = useState(false);
    const role = auth.user!.role;
    const items = NAV.filter((n) => role === 'super_admin' || n.roles.includes(role));
    const path = typeof window !== 'undefined' ? window.location.pathname : '';
    const err = Object.values(errors || {})[0];
    return (
        <div className="min-h-screen bg-ink-950 md:flex">
            <aside className={`fixed inset-y-0 left-0 z-50 w-64 transform border-r border-ink-700 bg-ink-900 transition md:static md:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
                <div className="flex h-16 items-center border-b border-ink-700 px-5"><Link href="/"><Brand /></Link></div>
                <nav className="space-y-1 p-3">
                    {items.map((n) => (
                        <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${path.startsWith(n.href) ? 'bg-accent-500/15 text-accent-300' : 'text-zinc-400 hover:bg-ink-800 hover:text-zinc-100'}`}>
                            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={n.icon} /></svg>{n.label}
                        </Link>
                    ))}
                </nav>
                <div className="absolute inset-x-0 bottom-0 border-t border-ink-700 p-4 text-sm">
                    <p className="truncate font-semibold text-zinc-200">{auth.user!.name}</p>
                    <p className="mb-2 text-xs capitalize text-accent-400">{role.replace('_', ' ')}</p>
                    <ThemeToggle className="mb-3" />
                    <div className="flex gap-3 text-xs"><Link href="/" className="text-zinc-400 hover:text-fg">Customer site</Link><button onClick={() => router.post('/logout')} className="text-crimson-500">Sign out</button></div>
                </div>
            </aside>
            {open && <div className="fixed inset-0 z-40 bg-black/60 md:hidden" onClick={() => setOpen(false)} />}
            <div className="min-w-0 flex-1">
                <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-ink-700 bg-ink-950/90 px-4 backdrop-blur md:px-8">
                    <button className="md:hidden" onClick={() => setOpen(true)} aria-label="Menu"><svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg></button>
                    <h1 className="font-display text-xl font-bold text-fg">{title}</h1>
                </header>
                <div className="p-4 md:p-8">
                    {flash.success && <div className="mb-5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{flash.success}</div>}
                    {err && <div className="mb-5 rounded-lg border border-crimson-500/40 bg-crimson-600/10 px-4 py-3 text-sm text-crimson-500">{err}</div>}
                    {children}
                </div>
            </div>
        </div>
    );
}
