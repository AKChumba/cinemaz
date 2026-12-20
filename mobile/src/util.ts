import { Platform } from 'react-native';

export const kes = (n: number) => `KES ${Math.round(n).toLocaleString('en-KE')}`;
export const mins = (m: number) => `${Math.floor(m / 60)}h ${m % 60}m`;

/** TMDB images come in sizes; local placeholder art (SVG paths) cannot be shown by React Native, so those return null. */
export function img(url: string | null | undefined, size: 'w342' | 'w500' | 'w780' | 'w1280' = 'w500'): string | null {
  if (!url || !url.startsWith('http')) return null;
  return url.replace(/\/t\/p\/(original|w\d+)\//, `/t/p/${size}/`);
}

export function when(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(' ', '')}`;
}

/** Key/value storage: SecureStore on devices, localStorage on web. */
import * as SecureStore from 'expo-secure-store';
export const store = {
  get: async (k: string) => (Platform.OS === 'web' ? globalThis.localStorage?.getItem(k) ?? null : SecureStore.getItemAsync(k)),
  set: async (k: string, v: string) => { if (Platform.OS === 'web') globalThis.localStorage?.setItem(k, v); else await SecureStore.setItemAsync(k, v); },
  del: async (k: string) => { if (Platform.OS === 'web') globalThis.localStorage?.removeItem(k); else await SecureStore.deleteItemAsync(k); },
};
