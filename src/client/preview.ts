// Browser preview backend: runs the real API and real Postgres (PGlite, WebAssembly) in the page.
// Data is saved between visits to the viewer's private artifact storage (or browser storage as a fallback).
import { PGlite } from '@electric-sql/pglite';
import { Db } from '../server/db';
import { createApp } from '../server/app';
import { seed } from '../server/seed';

export interface Store { kind: string; load(): Promise<any | null>; save(v: unknown): Promise<void>; clear(): Promise<void>; getKey(k: string): Promise<string | null>; setKey(k: string, v: string | null): Promise<void>; }

const CHUNK = 90_000;
async function claudeStore(): Promise<Store | null> {
  const c = (globalThis as any).claude;
  if (!c?.use) return null;
  const timeout = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>(r => setTimeout(() => r(null), ms))]);
  const db: any = await timeout(c.use('db'), 8000);
  const user: any = await timeout(c.use('user'), 8000);
  if (!db || !user) return null;
  const id = await user.id();
  if (!id) return null;
  const base = `data/users/${id}`;
  return {
    kind: 'Saved privately to your Claude account',
    async load() {
      const head = await db.doc(`${base}/fr360-head`).get();
      if (!head.exists) return null;
      const { n, v } = head.data();
      if (v !== 1) return null;
      let s = '';
      for (let i = 0; i < n; i++) { const d = await db.doc(`${base}/fr360-chunk-${i}`).get(); if (!d.exists) return null; s += d.data().s; }
      return JSON.parse(s);
    },
    async save(v) {
      const s = JSON.stringify(v); const n = Math.ceil(s.length / CHUNK);
      for (let i = 0; i < n; i++) await db.doc(`${base}/fr360-chunk-${i}`).set({ s: s.slice(i * CHUNK, (i + 1) * CHUNK) });
      await db.doc(`${base}/fr360-head`).set({ n, v: 1, at: new Date().toISOString() });
    },
    async clear() { await db.doc(`${base}/fr360-head`).delete(); },
    async getKey(k) { const d = await db.doc(`${base}/fr360-key-${k}`).get(); return d.exists ? d.data().v : null; },
    async setKey(k, v) { if (v === null) await db.doc(`${base}/fr360-key-${k}`).delete(); else await db.doc(`${base}/fr360-key-${k}`).set({ v }); },
  };
}

function idbStore(): Store | null {
  try {
    if (!('indexedDB' in globalThis)) return null;
    const open = () => new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('fr360', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const op = async (mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest) => { const d = await open(); return new Promise<any>((res, rej) => { const t = d.transaction('kv', mode); const r = f(t.objectStore('kv')); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); };
    return {
      kind: 'Saved in this browser',
      load: async () => (await op('readonly', s => s.get('snapshot'))) ?? null,
      save: async v => { await op('readwrite', s => s.put(v, 'snapshot')); },
      clear: async () => { await op('readwrite', s => s.delete('snapshot')); },
      getKey: async k => (await op('readonly', s => s.get('key-' + k))) ?? null,
      setKey: async (k, v) => { await op('readwrite', s => v === null ? s.delete('key-' + k) : s.put(v, 'key-' + k)); },
    };
  } catch { return null; }
}
function memoryStore(): Store {
  const m = new Map<string, any>();
  return { kind: 'Not saved (storage unavailable)', load: async () => null, save: async () => {}, clear: async () => {}, getKey: async k => m.get(k) ?? null, setKey: async (k, v) => { m.set(k, v); } };
}

export async function startPreview(progress: (msg: string) => void) {
  progress('Starting the secure database engine…');
  let store: Store | null = null;
  try { store = await claudeStore(); } catch { store = null; }
  if (!store) {
    const s = idbStore();
    if (s) { try { await s.getKey('probe'); store = s; } catch { store = null; } }
  }
  store ??= memoryStore();
  progress('Downloading the database engine (about 12 MB, first visit only)…');
  // The Postgres filesystem bundle is shipped gzip-compressed under a neutral name and unpacked here.
  const res = await fetch(new URL('./assets/pglite-fs.gz.wasm', document.baseURI));
  if (!res.ok) throw new Error('Could not load the database files (' + res.status + ')');
  const fsBundle = await new Response(res.body!.pipeThrough(new DecompressionStream('gzip'))).blob();
  const pg = await PGlite.create({ fsBundle });
  const db = new Db(pg);
  progress('Applying schema and row-level security policies…');
  await db.init();
  let snap: any = null;
  try { snap = await store.load(); } catch { snap = null; }
  if (snap) { progress('Loading your saved demo data…'); await db.importAll(snap); }
  else { progress('Creating fictional demo employers and employees…'); await seed(db); }
  let timer: any = null, saving = Promise.resolve();
  const s = store;
  db.onWrite = () => { clearTimeout(timer); timer = setTimeout(() => { saving = saving.then(async () => { try { await s.save(await db.exportAll()); } catch (e) { console.warn('save failed', e); } }); }, 700); };
  if (!snap) db.onWrite();
  const app = createApp(db);
  return {
    fetch: app.fetch, store,
    async reset() { await s.clear(); await s.setKey('token', null); },
    flush: () => saving,
    db,
  };
}
