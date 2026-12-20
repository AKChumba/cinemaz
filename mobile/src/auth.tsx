import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, setTokenProvider } from './api';
import { store } from './util';

interface Tokens { accessToken: string; refreshToken: string; expiresAt: number }
interface Me { id: number; name: string; email: string; role: string }
interface TokenReply { access_token: string; refresh_token: string; expires_in: number }
interface AuthState {
  ready: boolean; user: Me | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState>(null as never);
export const useAuth = () => useContext(Ctx);
const KEY = 'cinemaz.tokens';

/** Sign-in and sign-up happen inside the app: the API proxies the credentials to Keycloak, so no browser is opened. */
export function AuthProvider({ children }: PropsWithChildren) {
  const tokens = useRef<Tokens | null>(null);
  const [user, setUser] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);

  const keep = async (t: TokenReply) => {
    tokens.current = { accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: Date.now() + t.expires_in * 1000 };
    await store.set(KEY, JSON.stringify(tokens.current));
  };
  const clear = useCallback(async () => { tokens.current = null; setUser(null); await store.del(KEY); }, []);

  /** A valid access token, refreshed shortly before it expires. Null when signed out. */
  const getToken = useCallback(async (): Promise<string | null> => {
    const t = tokens.current;
    if (!t) return null;
    if (t.expiresAt - Date.now() > 30_000) return t.accessToken;
    try {
      await keep(await api<TokenReply>('/auth/refresh', { method: 'POST', body: { refresh_token: t.refreshToken } }));
      return tokens.current!.accessToken;
    } catch (e: any) {
      if (e?.status === 0) return t.accessToken;   // offline: let the request fail on its own
      await clear();
      return null;
    }
  }, [clear]);

  useEffect(() => { setTokenProvider(getToken); }, [getToken]);

  useEffect(() => {  // restore a previous session
    (async () => {
      const raw = await store.get(KEY);
      if (raw) tokens.current = JSON.parse(raw);
      if (tokens.current && (await getToken())) setUser(await api<Me>('/me', { auth: true }).catch(() => null));
      setReady(true);
    })();
  }, [getToken]);

  const finish = async (t: TokenReply) => { await keep(t); setUser(await api<Me>('/me', { auth: true })); };

  const signIn = useCallback((email: string, password: string) =>
    api<TokenReply>('/auth/login', { method: 'POST', body: { email: email.trim(), password } }).then(finish), []);
  const signUp = useCallback((name: string, email: string, password: string) =>
    api<TokenReply>('/auth/register', { method: 'POST', body: { name: name.trim(), email: email.trim(), password } }).then(finish), []);

  const signOut = useCallback(async () => {
    const rt = tokens.current?.refreshToken;
    await clear();
    if (rt) api('/auth/logout', { method: 'POST', body: { refresh_token: rt } }).catch(() => {});
  }, [clear]);

  const value = useMemo(() => ({ ready, user, signIn, signUp, signOut }), [ready, user, signIn, signUp, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
