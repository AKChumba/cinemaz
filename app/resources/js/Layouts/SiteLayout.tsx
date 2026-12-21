import ThemeToggle from '@/Components/ThemeToggle';
import { Link, router, usePage } from '@inertiajs/react';
import { PropsWithChildren, useState } from 'react';
import Brand from '@/Components/Brand';
import LocationPicker from '@/Components/LocationPicker';
import { PageProps } from '@/types';

export default function SiteLayout({ children, bare }: PropsWithChildren<{ bare?: boolean }>) {
    const { auth, flash, locations } = usePage<PageProps>().props;
    const [open, setOpen] = useState(false);
    const staff = auth.user && auth.user.role !== 'customer';
    const link = 'text-[12px] font-bold uppercase tracking-[0.16em] text-zinc-300 transition hover:text-fg';
    return (
        <div className="flex min-h-screen flex-col overflow-x-clip pb-14 md:pb-0">
            <header className="sticky top-0 z-40 border-b border-ink-700 bg-ink-950">
                <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between px-4 sm:px-8">
                    <div className="flex items-center gap-10">
                        <Link href="/"><Brand /></Link>
                        <nav className="hidden items-center gap-8 md:flex">
                            <Link href="/#now-showing" className={link}>Now Showing</Link>
                            <Link href="/#coming-soon" className={link}>Coming Soon</Link>
                            {auth.user && <Link href="/my-bookings" className={link}>My Tickets</Link>}
                            {staff && <Link href="/admin" className={link}>Staff</Link>}
                        </nav>
                    </div>
                    <div className="flex items-center gap-4">
                        <ThemeToggle className="hidden lg:inline-flex" />
                        <LocationPicker className="hidden sm:block" />
                        {auth.user ? (
                            <div className="relative">
                                <button onClick={() => setOpen(!open)} className="flex items-center gap-2 text-[13px] font-semibold text-fg">
                                    <span className="grid h-8 w-8 place-items-center bg-fg text-xs font-black text-ink-950">{auth.user.name[0]?.toUpperCase()}</span>
                                    <span className="hidden max-w-[9rem] truncate sm:block">{auth.user.name}</span>
                                </button>
                                {open && (
                                    <div className="absolute right-0 mt-3 w-48 border border-ink-600 bg-ink-900 text-sm" onMouseLeave={() => setOpen(false)}>
                                        <Link href="/my-bookings" className="block px-4 py-3 hover:bg-ink-800">My tickets</Link>
                                        {staff && <Link href="/admin" className="block px-4 py-3 hover:bg-ink-800">Staff portal</Link>}
                                        <button onClick={() => router.post('/logout')} className="block w-full border-t border-ink-700 px-4 py-3 text-left text-accent-400 hover:bg-ink-800">Sign out</button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <>
                                <a href="/login" className="text-[12px] font-bold uppercase tracking-[0.16em] text-fg hover:underline">Sign in</a>
                                <a href="/register" className="btn-primary hidden !px-4 !py-2 sm:inline-flex">Join</a>
                            </>
                        )}
                    </div>
                </div>
            </header>
            {(flash.success || flash.error) && (
                <div className={`border-b px-4 py-3 text-center text-sm ${flash.error ? 'border-accent-600 bg-accent-600/15 text-accent-300' : 'border-emerald-700 bg-emerald-700/15 text-emerald-300'}`}>{flash.error || flash.success}</div>
            )}
            <div className="border-b border-ink-700 px-4 py-2 sm:hidden"><LocationPicker /></div>
            <main className="flex-1">{children}</main>
            {!bare && (
                <footer className="mt-24 border-t border-ink-700">
                    <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-12 text-sm sm:grid-cols-4 sm:px-8">
                        <div className="sm:col-span-2"><Brand /><p className="mt-4 max-w-sm text-zinc-500">{locations.length > 0 ? locations.map((l) => l.name).join(' · ') + '. ' : ''}Reserved seating, M-Pesa payments and QR tickets on your phone.</p></div>
                        <div><h4 className="label">Visit</h4><p className="text-zinc-400">Show your QR ticket at the entrance.<br />Doors open 30 minutes before each showing.</p></div>
                        <div><h4 className="label">Pay</h4><p className="text-zinc-400">M-Pesa STK Push.<br />Tickets arrive the moment payment is confirmed.</p></div>
                    </div>
                    <div className="border-t border-ink-700">
                        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-[11px] text-zinc-600 sm:px-8">
                            <span>© {new Date().getFullYear()} Cinemaz · A product of <a href="https://kitocha.com" target="_blank" rel="noreferrer" className="underline hover:text-fg">Kitocha Technologies</a></span>
                            <span>Film data and images by TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</span>
                            <ThemeToggle />
                        </div>
                    </div>
                </footer>
            )}
            <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-ink-700 bg-ink-950 text-[10px] font-bold uppercase tracking-wider md:hidden safe-bottom">
                {[['/', 'Movies', 'M4 5h16v14H4zM4 9h16M9 5v14'], ['/my-bookings', 'Tickets', 'M3 9a2 2 0 002-2h14a2 2 0 002 2v2a2 2 0 000 4v2a2 2 0 00-2 2H5a2 2 0 00-2-2v-2a2 2 0 000-4z'], [auth.user ? '/my-bookings' : '/login', auth.user ? 'Account' : 'Sign in', 'M12 12a4 4 0 100-8 4 4 0 000 8zm-7 8a7 7 0 0114 0']].map(([h, l, d]) => (
                    <a key={l} href={h} className="flex flex-col items-center gap-1 pt-2.5 text-zinc-400 active:text-fg">
                        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>{l}
                    </a>
                ))}
            </nav>
        </div>
    );
}
