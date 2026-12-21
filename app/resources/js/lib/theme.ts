import { useEffect, useState } from 'react';

export type Preference = 'system' | 'light' | 'dark';
const KEY = 'cinemaz.theme';   // same key as the inline script in app.blade.php
const EVENT = 'cinemaz:theme';

function read(): Preference {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
}

export function applyTheme(p: Preference) {
    const light = p === 'light' || (p === 'system' && window.matchMedia('(prefers-color-scheme: light)').matches);
    document.documentElement.classList.toggle('light', light);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#ffffff' : '#0a0a0b');
}

export function useTheme() {
    const [preference, set] = useState<Preference>(read);
    useEffect(() => {
        const sync = () => { set(read()); applyTheme(read()); };
        const media = window.matchMedia('(prefers-color-scheme: light)');
        media.addEventListener('change', sync);
        window.addEventListener(EVENT, sync);
        sync();
        return () => { media.removeEventListener('change', sync); window.removeEventListener(EVENT, sync); };
    }, []);
    const setPreference = (p: Preference) => { localStorage.setItem(KEY, p); window.dispatchEvent(new Event(EVENT)); };
    return { preference, setPreference };
}
