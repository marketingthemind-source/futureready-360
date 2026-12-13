import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api';
import { money } from '../shared/finance';

export const $ = (c: number | null | undefined, decimals = false) => c == null ? '–' : money(Number(c), { decimals });
export const dollarsToCents = (v: string | number) => Math.round(parseFloat(String(v).replace(/[$,\s]/g, '') || '0') * 100);
export const centsToDollars = (c: number | null | undefined) => c == null ? '' : String(Math.round(Number(c)) / 100);
export const fmtDate = (d: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  if (!d) return '–';
  const x = typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T00:00:00') : new Date(d);
  return x.toLocaleDateString('en-AU', opts);
};
export const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function useApi<T = any>(path: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try { setData(await api<T>(path)); setError(null); } catch (e: any) { setError(e.message); }
    setLoading(false);
  }, [path, ...deps]);
  useEffect(() => { load(); }, [load]);
  return { data, error, loading, reload: load, setData };
}

const ToastCtx = createContext<(m: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastHost({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 3200); return () => clearTimeout(t); }, [msg]);
  return <ToastCtx.Provider value={setMsg}>{children}{msg && <div className="toast" role="status">{msg}</div>}</ToastCtx.Provider>;
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  return <div className="modal-bg" onClick={e => e.target === e.currentTarget && onClose()}>
    <div className="modal fade" role="dialog" aria-modal="true" aria-label={title} style={wide ? { maxWidth: 860 } : undefined}>
      <div className="row between" style={{ marginBottom: 12 }}><h3 style={{ margin: 0 }}>{title}</h3><button className="btn ghost sm" onClick={onClose} aria-label="Close">Close</button></div>
      {children}
    </div>
  </div>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <div className="field"><label>{label}{hint && <span className="hint">{hint}</span>}</label>{children}</div>;
}
export function Stat({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: 'good' | 'bad' | 'gold' }) {
  return <div className="card stat"><div className="l">{label}</div><div className="v" style={{ color: tone === 'good' ? 'var(--good)' : tone === 'bad' ? 'var(--bad)' : tone === 'gold' ? 'var(--gold-ink)' : undefined }}>{value}</div>{sub && <div className="s">{sub}</div>}</div>;
}
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, l]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>)}</div>;
}
export function Bar({ pct, gold }: { pct: number; gold?: boolean }) {
  return <div className={'bar' + (gold ? ' gold' : '')} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: Math.max(0, Math.min(100, pct)) + '%' }} /></div>;
}
export const DemoPill = ({ children = 'Demo data' }: { children?: React.ReactNode }) => <span className="pill demo">{children}</span>;
export const SourcePill = ({ source }: { source?: string }) => source === 'verified' ? <span className="pill good">Verified</span> : source === 'csv' ? <span className="pill">Imported CSV</span> : <span className="pill">Your estimate</span>;
export const Unapproved = () => <span className="pill reg">Unapproved calculator: illustration only</span>;

export function Logo({ size = 30 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <rect width="40" height="40" rx="11" fill="#1F4D3A" />
    <path d="M10 27c4-1 7-4 9-8s5-7 11-8" stroke="#C2A26A" strokeWidth="3" fill="none" strokeLinecap="round" />
    <circle cx="30" cy="11" r="3" fill="#FAF6EE" />
    <path d="M10 31h20" stroke="#FAF6EE" strokeWidth="2" strokeLinecap="round" opacity=".6" />
  </svg>;
}

export function Page({ title, intro, actions, children }: { title: string; intro?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }) {
  return <div className="fade"><div className="pagehead"><div><h2 style={{ marginBottom: 4 }}>{title}</h2>{intro && <p>{intro}</p>}</div>{actions && <div className="row">{actions}</div>}</div>{children}</div>;
}

export function MoneyInput({ value, onChange, id, placeholder }: { value: number | null | undefined; onChange: (c: number | null) => void; id?: string; placeholder?: string }) {
  const [txt, setTxt] = useState(centsToDollars(value));
  useEffect(() => { setTxt(centsToDollars(value)); }, [value]);
  return <input id={id} inputMode="decimal" placeholder={placeholder ?? '$0'} value={txt} onChange={e => { setTxt(e.target.value); onChange(e.target.value.trim() === '' ? null : dollarsToCents(e.target.value)); }} />;
}

export const FREQS: [string, string][] = [['weekly', 'Weekly'], ['fortnightly', 'Fortnightly'], ['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['annually', 'Annually']];
export const ROLE_LABEL: Record<string, string> = { owner: 'Platform owner', employer_admin: 'Employer administrator', employee: 'Employee', adviser: 'Financial adviser', educator: 'Content administrator' };
