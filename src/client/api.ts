// API client. In hosted mode calls the HTTP API. In browser-preview mode the same API
// (same handlers, same Postgres row-level security) runs inside the page.
type FetchFn = (r: Request) => Promise<Response>;
let local: FetchFn | null = null;
let token: string | null = null;
let saveToken: (t: string | null) => void = () => {};
export const isPreview = () => !!local;
export function useLocalBackend(fn: FetchFn) { local = fn; }
export function initToken(t: string | null, saver: (t: string | null) => void) { token = t; saveToken = saver; }
export function setToken(t: string | null) { token = t; saveToken(t); }
export function getToken() { return token; }

export class ApiError extends Error { constructor(public status: number, msg: string) { super(msg); } }

/** Low-level call that returns status and body, used by the privacy proof panel. */
export async function raw(method: string, path: string, body?: unknown, tok: string | null = token) {
  const base = local ? 'http://futureready.local' : location.origin;
  const req = new Request(base + path, {
    method, headers: { 'content-type': 'application/json', ...(tok ? { authorization: `Bearer ${tok}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const res = await (local ? local(req) : fetch(req));
  let data: any = null;
  try { data = await res.json(); } catch { /* empty */ }
  return { status: res.status, data };
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const { status, data } = await raw(opts.method || (opts.body ? 'POST' : 'GET'), path, opts.body);
  if (status >= 400) throw new ApiError(status, data?.error || 'Something went wrong');
  return data as T;
}
