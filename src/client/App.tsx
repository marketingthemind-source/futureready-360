import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, setToken, isPreview } from './api';
import { Logo, ToastHost, ROLE_LABEL } from './ui';
import * as Pub from './public';
import * as Emp from './employee';
import * as Er from './employer';
import * as Own from './owner';

export interface Me { user: any; employer: any; onboarded: boolean; adviser: any }
interface AppCtx { me: Me | null; refresh: () => Promise<void>; go: (r: string, s?: Record<string, any>) => void; logout: () => Promise<void>; route: string; state: Record<string, any>; preview: { store?: string; reset?: () => Promise<void> } }
const Ctx = createContext<AppCtx>(null as any);
export const useApp = () => useContext(Ctx);

const PUBLIC: Record<string, React.FC> = {
  home: Pub.Home, employees: Pub.ForEmployees, pricing: Pub.Pricing, privacy: Pub.Privacy, faq: Pub.Faq, 'request-demo': Pub.RequestDemo,
  'start-trial': Pub.RegisterEmployer, login: Pub.Login, join: Pub.Join, roadmap: Pub.Roadmap, 'demo-accounts': Pub.DemoAccounts,
};
type NavItem = [string, string, React.FC];
const NAV: Record<string, { group?: string; items: NavItem[] }[]> = {
  employee: [
    { items: [['my-financial-life', 'My Financial Life', Emp.Dashboard], ['budget', 'Budget and cash flow', Emp.Budget], ['goals', 'My Future Goals', Emp.Goals], ['debts', 'Debt reduction', Emp.Debts], ['super', 'My Super Future', Emp.Super]] },
    { group: 'Learn and get help', items: [['academy', 'FutureReady Academy', Emp.Academy], ['adviser', 'Speak to an Adviser', Emp.Adviser], ['coming-soon', 'Retirement tools (Phase 2)', Emp.ComingSoon]] },
    { group: 'Your account', items: [['profile', 'My financial profile', Emp.Onboarding], ['my-data', 'Privacy and my data', Emp.MyData], ['security', 'Sign-in security', Pub.Security]] },
  ],
  employer_admin: [
    { items: [['workforce', 'Workforce Financial Wellbeing', Er.Overview], ['people', 'Invitations and seats', Er.People], ['programs', 'Programs and announcements', Er.Programs], ['branding', 'Portal branding', Er.Branding], ['subscription', 'Subscription and billing', Er.Subscription]] },
    { group: 'Trust', items: [['privacy-proof', 'Privacy proof', Er.PrivacyProof], ['security', 'Sign-in security', Pub.Security]] },
  ],
  owner: [
    { items: [['commercial', 'Commercial dashboard', Own.Commercial], ['forecast', 'Revenue forecasting', Own.Forecast], ['plans', 'Plans and pricing', Own.Plans], ['leads', 'Demo requests', Own.Leads]] },
    { group: 'Governance', items: [['reg-params', 'Regulatory parameters', Own.RegParams], ['audit', 'Audit log', Own.Audit], ['security', 'Sign-in security', Pub.Security]] },
  ],
  adviser: [{ items: [['requests', 'Appointment requests', Own.AdviserRequests], ['security', 'Sign-in security', Pub.Security]] }],
  educator: [{ items: [['content', 'Academy content', Own.ContentAdmin], ['reg-params', 'Regulatory parameters', Own.RegParams], ['security', 'Sign-in security', Pub.Security]] }],
};
const HOME: Record<string, string> = { employee: 'my-financial-life', employer_admin: 'workforce', owner: 'commercial', adviser: 'requests', educator: 'content' };

export function App({ preview }: { preview: AppCtx['preview'] }) {
  const [route, setRoute] = useState(() => location.hash.replace(/^#/, '') || 'home');
  const [state, setState] = useState<Record<string, any>>({});
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = async () => { try { const r = await api<Me>('/api/auth/me'); setMe(r.user ? r : null); } catch { setMe(null); } setReady(true); };
  useEffect(() => { refresh(); }, []);
  useEffect(() => { const h = () => setRoute(location.hash.replace(/^#/, '') || 'home'); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h); }, []);
  useEffect(() => { scrollTo({ top: 0 }); }, [route]);

  const go = (r: string, s?: Record<string, any>) => { if (s) setState(s); if (location.hash.slice(1) === r) setRoute(r); else location.hash = r; };
  const logout = async () => { try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ } setToken(null); setMe(null); go('home'); };

  const role = me?.user?.role as string | undefined;
  const ctx: AppCtx = { me, refresh, go, logout, route, state, preview };

  let body: React.ReactNode;
  if (!ready) body = <div className="wrap muted">Loading…</div>;
  else if (role && NAV[role]) {
    const items = NAV[role].flatMap(g => g.items);
    let r = route;
    if (role === 'employee' && !me!.onboarded && r !== 'profile' && r !== 'my-data' && r !== 'security') r = 'profile';
    const found = items.find(i => i[0] === r);
    const Comp = found ? found[2] : PUBLIC[r] ?? null;
    const okPublic = ['roadmap', 'privacy', 'faq', 'pricing', 'demo-accounts'].includes(r);
    if (!found && !okPublic) { setTimeout(() => go(HOME[role]), 0); }
    const isApp = !!found;
    body = isApp ? <div className="app">
      <nav className="side" aria-label="Sections">{NAV[role].map((g, i) => <div key={i}>{g.group && <div className="grp">{g.group}</div>}{g.items.map(([k, l]) => <a key={k} href={'#' + k} aria-current={k === r ? 'page' : undefined}>{l}</a>)}</div>)}</nav>
      <div>
        <nav className="mobnav" aria-label="Sections">{items.map(([k, l]) => <a key={k} href={'#' + k} aria-current={k === r ? 'page' : undefined}>{l}</a>)}</nav>
        <main className="main">{Comp && <Comp />}</main>
      </div>
    </div> : <main>{Comp && <Comp />}</main>;
  } else {
    const Comp = PUBLIC[route] ?? Pub.Home;
    body = <main>{<Comp />}</main>;
  }

  const brand = role === 'employee' && me?.employer?.brand_color ? { ['--brand' as any]: me.employer.brand_color } : undefined;
  return <Ctx.Provider value={ctx}><ToastHost>
    <div style={brand}>
      <div className="demo-strip">Demonstration prototype · all people, employers and figures are fictional · not financial advice{isPreview() ? ' · browser preview' : ''}</div>
      <header className="topbar"><div className="in">
        <a className="logo" href={role ? '#' + HOME[role] : '#home'} aria-label="FutureReady 360 home">{role === 'employee' && me?.employer?.brand_color ? <span aria-hidden="true" style={{ width: 30, height: 30, borderRadius: 9, background: me.employer.brand_color, display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 800 }}>{String(me.employer.logo_text || '?').charAt(0)}</span> : <Logo />}
          <span>{role === 'employee' && me?.employer ? <>{me.employer.logo_text} <span className="muted small" style={{ fontWeight: 600 }}>· FutureReady 360</span></> : <>FutureReady <b>360</b></>}</span>
        </a>
        <nav className="nav" aria-label="Main">
          {!role && <>
            <a className="hide-m" href="#home" aria-current={route === 'home' ? 'page' : undefined}>Employers</a>
            <a className="hide-m" href="#employees" aria-current={route === 'employees' ? 'page' : undefined}>Employees</a>
            <a className="hide-m" href="#pricing" aria-current={route === 'pricing' ? 'page' : undefined}>Pricing</a>
            <a className="hide-m" href="#privacy" aria-current={route === 'privacy' ? 'page' : undefined}>Privacy</a>
            <a href="#demo-accounts" aria-current={route === 'demo-accounts' ? 'page' : undefined}>Demo accounts</a>
            <a className="btn sm" href="#login" style={{ color: 'var(--accent-ink)' }}>Sign in</a>
          </>}
          {role && <>
            <span className="pill hide-m">{ROLE_LABEL[role]}</span>
            <span className="small hide-m" style={{ fontWeight: 600 }}>{me!.user.name}</span>
            <button className="btn ghost sm" onClick={logout}>Sign out</button>
          </>}
        </nav>
      </div></header>
      {body}
      <footer className="footer"><div className="in">
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div style={{ maxWidth: 520 }}>
            <div className="row" style={{ marginBottom: 10 }}><Logo size={26} /><strong style={{ color: '#fff' }}>FutureReady 360</strong></div>
            <p style={{ color: '#FA8E4D', fontWeight: 700 }}>Your money. Your future. Your choice.</p>
            <p>Technology provided by FutureReady 360, powered by Choose Wealth Financial Group. It's your life. Choose to live it well. This prototype provides general information only and does not take into account your objectives, financial situation or needs.</p>
          </div>
          <div className="row" style={{ gap: 18 }}>
            <a href="#privacy">Privacy and security</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a><a href="#roadmap">Development checklist</a><a href="#demo-accounts">Demo accounts</a>
          </div>
        </div>
        <p style={{ marginTop: 16, fontSize: 13 }}>Need help with debt now? National Debt Helpline: 1800 007 007 · <a href="https://ndh.org.au" target="_blank" rel="noreferrer">ndh.org.au</a> (free, independent and confidential).</p>
      </div></footer>
    </div>
  </ToastHost></Ctx.Provider>;
}
