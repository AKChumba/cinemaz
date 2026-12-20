import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, setTokenProvider } from './api';
import { CLIENT_ID, KEYCLOAK_ISSUER, URL_SCHEME } from './config';
import { store } from './util';

WebBrowser.maybeCompleteAuthSession();

interface Tokens { accessToken: string; refreshToken?: string; expiresAt: number }
interface Me { id: number; name: string; email: string; role: string }
interface AuthState { ready: boolean; user: Me | null; busy: boolean; error: string | null; signIn: () => Promise<void>; signOut: () => Promise<void> }

const Ctx = createContext<AuthState>(null as never);
export const useAuth = () => useContext(Ctx);
const KEY = 'cinemaz.tokens';

export function AuthProvider({ children }: PropsWithChildren) {
  const discovery = AuthSession.useAutoDiscovery(KEYCLOAK_ISSUER);
  const redirectUri = AuthSession.makeRedirectUri({ scheme: URL_SCHEME, path: 'callback' });
  const [request, , promptAsync] = AuthSession.useAuthRequest({ clientId: CLIENT_ID, redirectUri, scopes: ['openid', 'profile', 'email'], usePKCE: true }, discovery);
  const tokens = useRef<Tokens | null>(null);
  const [user, setUser] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const keep = async (t: AuthSession.TokenResponse) => {
    tokens.current = { accessToken: t.accessToken, refreshToken: t.refreshToken ?? tokens.current?.refreshToken, expiresAt: Date.now() + (t.expiresIn ?? 300) * 1000 };
    await store.set(KEY, JSON.stringify(tokens.current));
  };

  const clear = useCallback(async () => { tokens.current = null; setUser(null); await store.del(KEY); }, []);

  /** A valid access token, refreshed when it is about to expire. Null when signed out. */
  const getToken = useCallback(async (): Promise<string | null> => {
    const t = tokens.current;
    if (!t) return null;
    if (t.expiresAt - Date.now() > 30_000) return t.accessToken;
    if (!t.refreshToken || !discovery) { await clear(); return null; }
    try {
      const fresh = await AuthSession.refreshAsync({ clientId: CLIENT_ID, refreshToken: t.refreshToken }, discovery);
      await keep(fresh);
      return tokens.current!.accessToken;
    } catch {
      await clear();
      return null;
    }
  }, [discovery, clear]);

  useEffect(() => { setTokenProvider(getToken); }, [getToken]);

  useEffect(() => {  // restore a previous session
    (async () => {
      const raw = await store.get(KEY);
      if (raw) tokens.current = JSON.parse(raw);
      if (tokens.current && discovery) {
        const t = await getToken();
        if (t) setUser(await api<Me>('/me', { auth: true }).catch(() => null));
      }
      if (discovery || !tokens.current) setReady(true);
    })();
  }, [discovery, getToken]);

  const signIn = useCallback(async () => {
    if (!request || !discovery) { setError('Sign-in is not ready yet. Check your connection.'); return; }
    setBusy(true); setError(null);
    try {
      const res = await promptAsync();
      if (res.type !== 'success') return;
      const exchanged = await AuthSession.exchangeCodeAsync(
        { clientId: CLIENT_ID, code: res.params.code, redirectUri, extraParams: { code_verifier: request.codeVerifier ?? '' } }, discovery);
      await keep(exchanged);
      setUser(await api<Me>('/me', { auth: true }));
    } catch (e: any) {
      setError(e?.message ?? 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }, [request, discovery, promptAsync, redirectUri]);

  const signOut = useCallback(async () => {
    const t = tokens.current;
    await clear();
    if (t?.refreshToken && discovery?.revocationEndpoint) {
      AuthSession.revokeAsync({ clientId: CLIENT_ID, token: t.refreshToken }, discovery).catch(() => {});
    }
  }, [clear, discovery]);

  const value = useMemo(() => ({ ready, user, busy, error, signIn, signOut }), [ready, user, busy, error, signIn, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
