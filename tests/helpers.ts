import { PGlite } from '@electric-sql/pglite';
import { serve } from '@hono/node-server';
import { Db } from '../src/server/db';
import { createApp } from '../src/server/app';
import { seed, DEMO_PASSWORD } from '../src/server/seed';

/** Starts the real HTTP server on a random port with a fresh seeded database. */
export async function startServer() {
  const db = new Db(new PGlite());
  await db.init();
  await seed(db);
  const app = createApp(db);
  const server = serve({ fetch: app.fetch, port: 0 });
  await new Promise(r => server.once('listening', r));
  const port = (server.address() as any).port;
  const base = `http://127.0.0.1:${port}`;
  const call = async (method: string, path: string, token?: string | null, body?: unknown) => {
    const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    let data: any = null; try { data = await r.json(); } catch { /* */ }
    return { status: r.status, data };
  };
  const login = async (email: string) => (await call('POST', '/api/auth/login', null, { email, password: DEMO_PASSWORD })).data.token as string;
  return { db, call, login, close: () => new Promise(r => server.close(r)) };
}
