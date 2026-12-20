export const kes = (n: number) => 'KES ' + Math.round(n).toLocaleString('en-KE');
export const csrf = () => decodeURIComponent((document.cookie.match(/XSRF-TOKEN=([^;]+)/) || [])[1] || '');

export async function api<T = any>(url: string, method = 'GET', body?: unknown): Promise<{ ok: boolean; status: number; data: T }> {
    const res = await fetch(url, {
        method, credentials: 'same-origin',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-XSRF-TOKEN': csrf(), 'X-Requested-With': 'XMLHttpRequest' },
        body: body ? JSON.stringify(body) : undefined,
    });
    let data: any = null;
    try { data = await res.json(); } catch { /* empty */ }
    return { ok: res.ok, status: res.status, data };
}

/** TMDB image URLs carry their size in the path: swap it for a larger/smaller rendition. */
export const sized = (url: string | null | undefined, size: string) => (url ? url.replace(/\/t\/p\/w\d+\//, `/t/p/${size}/`) : '');
export const mins = (n: number) => `${Math.floor(n / 60)}h ${String(n % 60).padStart(2, '0')}m`;
export const year = (d: string | null) => (d ? new Date(d).getFullYear() : '');
export const youtubeAuto = (u: string) => u + (u.includes('?') ? '&' : '?') + 'autoplay=1&rel=0';
