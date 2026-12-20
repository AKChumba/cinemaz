import { API_URL } from './config';

export class ApiError extends Error {
  constructor(public status: number, message: string, public body?: any) { super(message); }
}

let tokenProvider: () => Promise<string | null> = async () => null;
export const setTokenProvider = (fn: () => Promise<string | null>) => { tokenProvider = fn; };

export async function api<T>(path: string, opts: { method?: 'GET' | 'POST'; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.auth) {
    const t = await tokenProvider();
    if (!t) throw new ApiError(401, 'Please sign in to continue.');
    headers.Authorization = `Bearer ${t}`;
  }
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/v1${path}`, { method: opts.method ?? 'GET', headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) });
  } catch {
    throw new ApiError(0, 'No connection. Check your internet and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = data?.message || data?.errors && Object.values<string[]>(data.errors)[0]?.[0] || (res.status === 401 ? 'Your session expired. Please sign in again.' : 'Something went wrong. Please try again.');
    throw new ApiError(res.status, msg, data);
  }
  return data as T;
}
