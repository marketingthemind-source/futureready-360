import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initToken, useLocalBackend } from './api';
import './styles.css';

const root = createRoot(document.getElementById('root')!);
const boot = document.getElementById('boot');
const say = (m: string) => { if (boot) boot.querySelector('p')!.textContent = m; };

async function start() {
  if (import.meta.env.VITE_BACKEND === 'preview') {
    try {
      const { startPreview } = await import('./preview');
      const p = await startPreview(say);
      useLocalBackend(p.fetch);
      const t = await p.store.getKey('token').catch(() => null);
      initToken(t, v => { p.store.setKey('token', v).catch(() => {}); });
      boot?.remove();
      root.render(<App preview={{ store: p.store.kind, reset: p.reset }} />);
    } catch (e: any) {
      say('The preview could not start in this browser: ' + (e?.message || e));
      console.error(e);
    }
    return;
  }
  let t: string | null = null;
  try { t = sessionStorage.getItem('fr360.token'); } catch { /* ignore */ }
  initToken(t, v => { try { v ? sessionStorage.setItem('fr360.token', v) : sessionStorage.removeItem('fr360.token'); } catch { /* ignore */ } });
  boot?.remove();
  root.render(<App preview={{}} />);
}
start();
