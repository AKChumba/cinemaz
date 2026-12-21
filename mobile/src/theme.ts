import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, createElement, PropsWithChildren, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

const dark = {
  bg: '#0a0a0b', surface: '#111113', field: '#18181b', line: '#2f2f35', text: '#f4f4f5', body: '#d4d4d8', muted: '#9a9aa2', dim: '#71717a',
  accent: '#e5242f', accentSoft: '#f2545e', vip: '#d9a441', ok: '#34d399', seat: '#3f3f46',
};
const light: typeof dark = {
  bg: '#ffffff', surface: '#f7f7f8', field: '#efeff1', line: '#dcdce0', text: '#16161a', body: '#3f3f46', muted: '#56565e', dim: '#77777f',
  accent: '#d81f2a', accentSoft: '#c4161f', vip: '#a87616', ok: '#047857', seat: '#8b8b94',
};

export type Mode = 'light' | 'dark';
export type Preference = Mode | 'system';

/** The active palette. It is updated in place; the app tree is remounted on a change, so read it during render. */
export const c = { ...dark };
let mode: Mode = 'dark';

/** A stylesheet that depends on the palette: built once per mode, on first use. */
export function themed<T extends object>(build: () => T): T {
  const cache: Partial<Record<Mode, T>> = {};
  return new Proxy({} as T, { get: (_, key) => (cache[mode] ??= build())[key as keyof T] });
}

interface ThemeState { mode: Mode; preference: Preference; setPreference: (p: Preference) => void }
const Ctx = createContext<ThemeState>({ mode: 'dark', preference: 'system', setPreference: () => {} });
export const useTheme = () => useContext(Ctx);
const KEY = 'cinemaz.theme';

export function ThemeProvider({ children }: PropsWithChildren) {
  const system = useColorScheme();
  const [preference, setPref] = useState<Preference>('system');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => { if (v === 'light' || v === 'dark' || v === 'system') setPref(v); }).catch(() => {}).finally(() => setReady(true));
  }, []);

  const active: Mode = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
  mode = active;
  Object.assign(c, active === 'light' ? light : dark);   // before children render

  const setPreference = (p: Preference) => { setPref(p); AsyncStorage.setItem(KEY, p).catch(() => {}); };
  return createElement(Ctx.Provider, { value: { mode: active, preference, setPreference } }, ready ? children : null);
}
