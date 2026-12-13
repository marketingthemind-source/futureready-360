// Node server entry: real HTTP API + static client. Uses embedded Postgres (PGlite) on disk by default.
// Production: point this layer at managed Postgres (e.g. Supabase, Sydney region) with the same schema and policies.
import { PGlite } from '@electric-sql/pglite';
import { serve } from '@hono/node-server';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { Db } from './db';
import { createApp } from './app';
import { seed } from './seed';

const DATA_DIR = process.env.FR_DATA_DIR || './data/pg';
const PORT = +(process.env.PORT || 8787);
const STATIC = process.env.FR_STATIC || './dist';
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.bin': 'application/octet-stream', '.data': 'application/octet-stream' };

const pg = await PGlite.create(DATA_DIR);
const db = new Db(pg);
await db.init();
if (await seed(db)) console.log('Seeded fictional demo data');
const app = createApp(db);

serve({ port: PORT, fetch: async (req: Request) => {
  const url = new URL(req.url);
  if (url.pathname.startsWith('/api/')) return app.fetch(req);
  const path = normalize(url.pathname === '/' ? '/index.html' : url.pathname).replace(/^(\.\.[\/\\])+/, '');
  try {
    const body = await readFile(join(STATIC, path));
    return new Response(body, { headers: { 'content-type': TYPES[extname(path)] || 'application/octet-stream',
      'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY' } });
  } catch { return new Response('Not found', { status: 404 }); }
} });
console.log(`FutureReady 360 API on http://localhost:${PORT}`);
