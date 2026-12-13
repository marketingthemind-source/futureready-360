import React, { useEffect, useState } from 'react';
import { api, setToken, isPreview } from './api';
import { useApp } from './App';
import { $, Field, useApi, useToast, Logo, Seg, Page, DemoPill } from './ui';
import { subscriptionPrice } from '../shared/finance';
import { CHECKLIST, STATUS_LABEL, Status } from '../shared/checklist';

const I = {
  shield: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M9 12l2 2 4-4" /></svg>,
  chart: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 19V5M4 19h16M8 15l3-4 3 2 5-6" /></svg>,
  book: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 5v16" /></svg>,
  people: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3 3-5 6-5s6 2 6 5M17 11a3 3 0 100-6M21 20c0-2-1.5-4-4-4.5" /></svg>,
  sun: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>,
  target: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></svg>,
};

function HeroMock() {
  const pts = [38, 42, 41, 47, 52, 51, 58, 63, 66, 70, 76, 82];
  const w = 300, h = 90;
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${(i / (pts.length - 1)) * w},${h - (p - 30) * 1.4}`).join(' ');
  return <div className="mock" aria-label="Illustration of the My Financial Life dashboard">
    <div className="row between"><strong>My Financial Life</strong><span className="pill demo">Sample</span></div>
    <div className="grid" style={{ marginTop: 12, gap: 10, gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
      {[['Net worth', '$184,200'], ['Monthly surplus', '+$640'], ['Emergency fund', '2.4 months']].map(([l, v]) =>
        <div key={l} style={{ background: '#fff', borderRadius: 12, padding: 10, border: '1px solid #E4DCCB' }}><div style={{ fontSize: 12, color: '#5E625F', fontWeight: 600 }}>{l}</div><div style={{ fontWeight: 800, fontSize: 'clamp(14px,2.2vw,19px)' }}>{v}</div></div>)}
    </div>
    <svg viewBox={`0 0 ${w} ${h + 6}`} style={{ width: '100%', marginTop: 12 }} aria-hidden="true">
      <path d={path + ` L${w},${h + 6} L0,${h + 6} Z`} fill="#1F4D3A" opacity=".12" /><path d={path} fill="none" stroke="#1F4D3A" strokeWidth="3" strokeLinecap="round" />
    </svg>
    <div style={{ marginTop: 8, fontSize: 13 }}>
      <div className="row between"><span>Emergency fund</span><span>62%</span></div>
      <div style={{ height: 8, background: '#F2ECDF', borderRadius: 9 }}><div style={{ width: '62%', height: '100%', background: '#C2A26A', borderRadius: 9 }} /></div>
    </div>
  </div>;
}

export function Home() {
  return <>
    <section className="hero"><div className="in">
      <div>
        <div className="slogan">Your money. Your future. Your choice.</div>
        <h1>Help your employees build a better financial future.</h1>
        <p className="lead">FutureReady 360 gives your workforce the tools, education and professional support to take control of their finances, prepare for retirement and navigate life's financial milestones with greater confidence.</p>
        <div className="row" style={{ marginTop: 22 }}>
          <a className="btn" href="#start-trial">Start an employer trial</a>
          <a className="btn secondary" href="#request-demo">Request a demonstration</a>
        </div>
        <p className="small" style={{ marginTop: 16, color: '#C9C4B8' }}>Employers fund access. Employees keep control. Employers only ever see de-identified, aggregated participation.</p>
      </div>
      <HeroMock />
    </div></section>

    <section className="band"><div className="in">
      <h2>A financial wellbeing benefit people actually use</h2>
      <p className="muted" style={{ maxWidth: 640 }}>Like an Employee Assistance Program for money: private, practical and pressure-free.</p>
      <div className="grid g3" style={{ marginTop: 20 }}>
        {[[I.chart, 'My Financial Life', 'A private dashboard of income, spending, savings, debts and super, with progress shown against clear criteria instead of a judgemental score.'],
          [I.target, 'Goals and debt plans', 'Emergency funds, home deposits and debt-free dates, with snowball and avalanche comparisons.'],
          [I.book, 'FutureReady Academy', 'Short courses from understanding your payslip to preparing for retirement, organised by life stage.'],
          [I.sun, 'Retirement preparation', 'Super tracking now. Retirement and transition modelling follow once regulatory review is complete.'],
          [I.people, 'Optional adviser access', 'Employees can request help from qualified advisers on their terms, sharing only what they choose.'],
          [I.shield, 'Privacy by design', 'Database-level separation means employer accounts cannot read individual financial records.']].map(([ic, t, d]) =>
          <div className="feature" key={t as string}><div className="ic">{ic}</div><h3>{t}</h3><p className="muted" style={{ margin: 0 }}>{d}</p></div>)}
      </div>
    </div></section>

    <section className="band alt"><div className="in grid g2" style={{ alignItems: 'center' }}>
      <div>
        <h2>For employers</h2>
        <ul style={{ paddingLeft: 18 }}>
          <li>Invite employees in minutes and manage seats.</li>
          <li>See adoption and learning participation as de-identified, aggregated figures.</li>
          <li>Promote workshops and benefit information under your own brand.</li>
          <li>Predictable per-employee pricing with a clear monthly minimum.</li>
        </ul>
        <div className="notice">We don't claim productivity, absenteeism or retention improvements. We'll share measured pilot results and independent evidence once they exist.</div>
      </div>
      <div>
        <h2>For employees</h2>
        <ul style={{ paddingLeft: 18 }}>
          <li>Your own private financial dashboard, budget and goals.</li>
          <li>Plain-English education with no sales pressure.</li>
          <li>Your data goes with you if you change jobs.</li>
          <li>Advice only if and when you ask for it, from the adviser you choose.</li>
        </ul>
        <a className="btn secondary" href="#employees">See the employee experience</a>
      </div>
    </div></section>

    <section className="band dark"><div className="in grid g2" style={{ alignItems: 'center' }}>
      <div>
        <h2 style={{ color: 'var(--ivory)' }}>Your employer pays. You stay in control.</h2>
        <p className="muted">An employer administrator account cannot see an employee's financial position, goals, debts, super, insurance, health information, financial difficulties, adviser requests or intended retirement date. This is enforced inside the database, not just hidden in the interface.</p>
        <a className="btn gold" href="#privacy">How we protect privacy</a>
      </div>
      <div className="card" style={{ background: '#1E2224', borderColor: '#3A3F42', color: 'var(--ivory)' }}>
        <div className="small" style={{ color: '#C2A26A', fontWeight: 700, marginBottom: 8 }}>What an employer sees</div>
        <table><tbody>
          {[['Active employees', '15'], ['Completed private profile', '10'], ['Learners this year', '15'], ['Any individual\'s finances', 'Never'], ['Who asked for advice', 'Never']].map(([a, b]) =>
            <tr key={a}><td style={{ borderColor: '#3A3F42' }}>{a}</td><td className="num" style={{ borderColor: '#3A3F42', fontWeight: 700 }}>{b}</td></tr>)}
        </tbody></table>
        <p className="small" style={{ color: '#B9B5AC', marginTop: 8 }}>Sample figures. Counts under 5 are hidden and others rounded to the nearest 5.</p>
      </div>
    </div></section>

    <section className="band"><div className="in">
      <div className="row between"><h2>Simple subscription packages</h2><a className="btn secondary" href="#pricing">Compare plans and calculate cost</a></div>
      <PlanCards compact />
    </div></section>

    <section className="band alt"><div className="in">
      <h2>See it for yourself</h2>
      <p className="muted">Explore the working prototype with fictional employers and employees.</p>
      <div className="row"><a className="btn" href="#demo-accounts">Open the demo accounts</a><a className="btn ghost" href="#request-demo">Contact the corporate partnerships team</a></div>
    </div></section>
  </>;
}

export function ForEmployees() {
  return <div className="wrap fade">
    <div className="grid g2" style={{ alignItems: 'center' }}>
      <div>
        <p className="gold" style={{ fontWeight: 700 }}>For employees</p>
        <h1>Understand your money. Plan your future. On your terms.</h1>
        <p className="muted" style={{ fontSize: 18 }}>If your employer offers FutureReady 360, you get a private space to organise your finances, learn at your own pace and get professional help only when you want it.</p>
        <a className="btn" href="#join">I have an invitation</a>
      </div>
      <HeroMock />
    </div>
    <div className="grid g3" style={{ marginTop: 40 }}>
      {[['Private by design', 'Your employer funds access but cannot see your information. Not your balances, not your goals, not whether you asked for advice.'],
        ['Track everything in one place', 'Income, expenses, savings, debts and super, shown weekly, fortnightly, monthly or annually.'],
        ['Plan with confidence', 'Model savings goals and debt repayments. See how changes to your spending or hours could affect your cash flow.'],
        ['Learn as you go', 'Short courses on payslips, budgeting, super, insurance, scams and retirement.'],
        ['Help when you want it', 'Request an adviser appointment, see exactly what would be shared and withdraw access later.'],
        ['Take it with you', 'Export your data any time. If you change jobs, your information stays yours.']].map(([t, d]) =>
        <div className="feature" key={t}><h3>{t}</h3><p className="muted" style={{ margin: 0 }}>{d}</p></div>)}
    </div>
    <div className="notice" style={{ marginTop: 24 }}>Experiencing financial hardship? The National Debt Helpline offers free, confidential financial counselling: 1800 007 007 or <a href="https://ndh.org.au" target="_blank" rel="noreferrer">ndh.org.au</a>.</div>
  </div>;
}

function PlanCards({ compact }: { compact?: boolean }) {
  const { data: plans } = useApi<any[]>('/api/plans');
  if (!plans) return <p className="muted">Loading plans…</p>;
  return <div className="grid g4" style={{ marginTop: 20 }}>
    {plans.map(p => <div key={p.id} className={'price' + (p.id === 'plus' ? ' featured' : '')}>
      {p.id === 'plus' && <span className="pill demo" style={{ alignSelf: 'flex-start' }}>Most popular</span>}
      <h3 style={{ margin: 0 }}>{p.name}</h3>
      <div className="muted small">{p.tagline}</div>
      {p.custom_pricing ? <div className="amt">Custom</div> : <div><span className="amt">{$(p.price_per_seat_cents)}</span> <span className="muted">per employee / month</span><div className="small muted">{$(p.min_monthly_cents)} minimum per month</div></div>}
      {!compact && <ul>{(p.features as string[]).map(f => <li key={f}>{f}</li>)}</ul>}
    </div>)}
  </div>;
}

export function Pricing() {
  const { data: plans } = useApi<any[]>('/api/plans');
  const [planId, setPlanId] = useState('plus');
  const [seats, setSeats] = useState(80);
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');
  const plan = plans?.find(p => p.id === planId);
  const price = plan && !plan.custom_pricing ? subscriptionPrice({ ...plan, annual_discount_pct: +plan.annual_discount_pct }, seats, billing) : null;
  return <div className="wrap fade">
    <h1>Subscription packages</h1>
    <p className="muted" style={{ maxWidth: 680 }}>Proposed starting prices in Australian dollars, excluding GST. Professional personal advice is separately scoped and priced unless explicitly included in an approved employer-funded arrangement.</p>
    <PlanCards />
    <div className="card" style={{ marginTop: 28 }}>
      <h2>Calculate your subscription</h2>
      <div className="grid g3">
        <Field label="Plan"><select value={planId} onChange={e => setPlanId(e.target.value)}>{plans?.filter(p => !p.custom_pricing).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <Field label={`Eligible employees: ${seats}`}><input type="range" min={1} max={1000} value={seats} onChange={e => setSeats(+e.target.value)} /></Field>
        <Field label="Billing"><Seg label="Billing" value={billing} onChange={setBilling} options={[['monthly', 'Monthly'], ['annual', `Annual (save ${plan ? +plan.annual_discount_pct : 10}%)`]]} /></Field>
      </div>
      {price && <div className="grid g4">
        <div className="stat"><div className="l">Monthly</div><div className="v">{$(price.effectiveMonthly)}</div>{price.minimumApplied && <div className="s">Monthly minimum applies</div>}</div>
        <div className="stat"><div className="l">Per year</div><div className="v">{$(price.annual)}</div></div>
        <div className="stat"><div className="l">Effective per employee</div><div className="v">{$(price.perSeatEffective, true)}</div><div className="s">per month</div></div>
      </div>}
      <p className="small muted" style={{ marginTop: 12 }}>Calculated with the same deterministic pricing engine used for employer billing. Prices are configurable by the platform owner.</p>
    </div>
  </div>;
}

export function Privacy() {
  return <div className="wrap fade" style={{ maxWidth: 900 }}>
    <h1>Privacy and security commitments</h1>
    <p className="muted" style={{ fontSize: 18 }}>FutureReady 360 is designed around one rule: the employer pays for access, but the employee owns and controls their personal financial information.</p>
    <h3>What employers can and cannot see</h3>
    <div className="grid g2">
      <div className="card flat"><h4 className="ok">Employers can see</h4><ul style={{ paddingLeft: 18, margin: 0 }}><li>Seats, invitations and activation counts</li><li>Aggregated participation, for example how many people completed a course</li><li>Aggregated satisfaction feedback</li><li>Their subscription, invoices and branding</li></ul></div>
      <div className="card flat"><h4 style={{ color: 'var(--bad)' }}>Employers can never see</h4><ul style={{ paddingLeft: 18, margin: 0 }}><li>Any individual's income, savings, debts, super, insurance, goals or net worth</li><li>Financial difficulties, health information or retirement intentions</li><li>Whether anyone requested or received financial advice</li><li>Who completed which course</li></ul></div>
    </div>
    <h3 style={{ marginTop: 24 }}>How it is enforced</h3>
    <ul style={{ paddingLeft: 18 }}>
      <li><strong>Database row-level security.</strong> Every request runs as an unprivileged database role. Employee-private tables only return rows belonging to the signed-in employee. There is no employer, owner or educator policy on those tables at all.</li>
      <li><strong>Aggregation with suppression.</strong> Employer reports only exist when at least 10 employees are active. Any count below 5 is hidden and every count is rounded to the nearest 5. Reports have no department, date-range or demographic filters, so they can't be combined to single anyone out.</li>
      <li><strong>No predictive profiling.</strong> The platform does not produce reports on who might retire, resign, experience financial stress or take leave, and is not designed to support employment decisions.</li>
      <li><strong>Separate consents.</strong> Account creation, the collection notice, adviser information sharing, marketing and third-party integrations are recorded separately and can be withdrawn.</li>
      <li><strong>Your data travels with you.</strong> Export everything at any time. Request correction or deletion, subject to legal retention obligations.</li>
      <li><strong>No banking passwords, ever.</strong> Future bank data connections will use the Consumer Data Right through accredited providers.</li>
      <li><strong>Secure sign-in.</strong> Salted, slow password hashing, hashed session tokens, optional authenticator-app multi-factor authentication and audited administrative actions.</li>
    </ul>
    <div className="notice warn">This is a prototype. Before production it requires independent legal, privacy (Australian Privacy Principles and Notifiable Data Breaches scheme), security and AFSL review, plus Australian-region hosting with encryption at rest, backups and monitoring. We do not assume the employee records exemption applies to an external wellbeing provider.</div>
  </div>;
}

export function Faq() {
  const qs: [string, string][] = [
    ['Can my employer see my finances?', 'No. Employer accounts are blocked at the database level from reading any individual employee\'s financial information. They see only de-identified totals, and only when enough people participate.'],
    ['Is this financial advice?', 'No. FutureReady 360 provides general information, education and tools. If you want personal advice, you can choose to request an appointment with a qualified adviser.'],
    ['Do I have to use Choose Wealth as my adviser?', 'No. Choose Wealth Financial Group owns FutureReady 360 and is one available provider, with its relationship disclosed. You are free to use any adviser, your super fund or a free service.'],
    ['Will you recommend I change super funds or cancel insurance?', 'No. The platform never automatically recommends consolidating super, changing investment options, cancelling insurance or switching providers.'],
    ['Do you connect to my bank?', 'Not yet. You enter figures yourself or import a CSV. Future connections will use the Consumer Data Right through accredited providers, and we will never ask for your banking password.'],
    ['What happens if I leave my employer?', 'You can export your information at any time. Planned features include a read-only transition period, an affordable individual subscription and moving to another participating employer without exposing your history.'],
    ['How is pricing calculated for employers?', 'Per eligible employee per month, with a monthly minimum per plan and an optional annual billing discount.'],
    ['Are the retirement calculators available?', 'Retirement projection tools are planned for Phase 2 and will only be released after assessment against ASIC calculator and superannuation forecast relief conditions.'],
  ];
  return <div className="wrap fade" style={{ maxWidth: 860 }}><h1>Frequently asked questions</h1>{qs.map(([q, a]) => <details key={q}><summary>{q}</summary><p className="muted">{a}</p></details>)}</div>;
}

export function RequestDemo() {
  const [f, setF] = useState({ name: '', company: '', email: '', employees: '', message: '' });
  const [err, setErr] = useState(''); const [done, setDone] = useState(false);
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setErr(''); try { await api('/api/demo-requests', { body: { ...f, employees: +f.employees || null } }); setDone(true); } catch (x: any) { setErr(x.message); } };
  return <div className="wrap fade" style={{ maxWidth: 680 }}>
    <h1>Request a demonstration</h1>
    <p className="muted">Talk to the corporate partnerships team about FutureReady 360 for your organisation.</p>
    {done ? <div className="card"><h3 className="ok">Thanks, we've received your request.</h3><p>In this prototype requests are stored and visible to the platform owner. No email is sent.</p></div> :
      <form className="card" onSubmit={submit}>
        <div className="grid g2"><Field label="Your name"><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} required /></Field>
          <Field label="Organisation"><input value={f.company} onChange={e => setF({ ...f, company: e.target.value })} required /></Field></div>
        <div className="grid g2"><Field label="Work email"><input type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} required /></Field>
          <Field label="Number of employees"><input inputMode="numeric" value={f.employees} onChange={e => setF({ ...f, employees: e.target.value })} /></Field></div>
        <Field label="What would you like to see?"><textarea value={f.message} onChange={e => setF({ ...f, message: e.target.value })} /></Field>
        {err && <div className="error">{err}</div>}
        <button className="btn">Send request</button>
      </form>}
  </div>;
}

export function RegisterEmployer() {
  const { refresh, go } = useApp();
  const { data: plans } = useApi<any[]>('/api/plans');
  const [f, setF] = useState<any>({ company: '', industry: 'Manufacturing', abn: '', state: 'VIC', plan_id: 'plus', seats: 25, name: '', email: '', password: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { const r = await api('/api/register/employer', { body: { ...f, seats: +f.seats } }); setToken(r.token); await refresh(); go('workforce'); } catch (x: any) { setErr(x.message); }
    setBusy(false);
  };
  return <div className="wrap fade" style={{ maxWidth: 760 }}>
    <h1>Start an employer trial</h1>
    <p className="muted">30 days free, no card needed in this prototype. You can invite employees as soon as you're set up.</p>
    <form className="card" onSubmit={submit}>
      <h3>Your organisation</h3>
      <div className="grid g2">
        <Field label="Organisation name"><input value={f.company} onChange={set('company')} required /></Field>
        <Field label="Industry"><select value={f.industry} onChange={set('industry')}>{['Manufacturing', 'Transport and logistics', 'Healthcare', 'Construction', 'Professional services', 'Retail', 'Education', 'Government', 'Other'].map(x => <option key={x}>{x}</option>)}</select></Field>
        <Field label="ABN" hint="Optional in the prototype"><input value={f.abn} onChange={set('abn')} /></Field>
        <Field label="State or territory"><select value={f.state} onChange={set('state')}>{['ACT', 'NSW', 'NT', 'QLD', 'SA', 'TAS', 'VIC', 'WA'].map(x => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Plan"><select value={f.plan_id} onChange={set('plan_id')}>{plans?.filter(p => !p.custom_pricing).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <Field label="Eligible employees (seats)"><input inputMode="numeric" value={f.seats} onChange={set('seats')} /></Field>
      </div>
      <h3 style={{ marginTop: 8 }}>Your administrator account</h3>
      <div className="grid g2">
        <Field label="Your name"><input value={f.name} onChange={set('name')} required /></Field>
        <Field label="Work email"><input type="email" value={f.email} onChange={set('email')} required /></Field>
        <Field label="Password" hint="At least 10 characters"><input type="password" value={f.password} onChange={set('password')} required minLength={10} autoComplete="new-password" /></Field>
      </div>
      <div className="notice privacy">As an administrator you'll manage seats, branding and programs. You will not have access to any employee's personal financial information.</div>
      {err && <div className="error">{err}</div>}
      <button className="btn" disabled={busy}>{busy ? 'Creating…' : 'Create employer account'}</button>
    </form>
  </div>;
}

export function Login() {
  const { refresh, go, state } = useApp();
  const [email, setEmail] = useState(state.email || ''); const [password, setPassword] = useState(state.password || '');
  const [code, setCode] = useState(''); const [mfa, setMfa] = useState(false);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (state.email) { setEmail(state.email); setPassword(state.password || ''); } }, [state.email]);
  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault(); setErr(''); setBusy(true);
    try {
      const r = await api('/api/auth/login', { body: { email, password, code: mfa ? code : undefined } });
      if (r.mfa_required) { setMfa(true); setBusy(false); return; }
      setToken(r.token); await refresh(); go('');
    } catch (x: any) { setErr(x.message); }
    setBusy(false);
  };
  return <div className="wrap fade" style={{ maxWidth: 460 }}>
    <h1>Sign in</h1>
    <form className="card" onSubmit={submit}>
      <Field label="Email"><input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" required /></Field>
      <Field label="Password"><input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required /></Field>
      {mfa && <Field label="Verification code" hint="From your authenticator app"><input inputMode="numeric" value={code} onChange={e => setCode(e.target.value)} autoFocus /></Field>}
      {err && <div className="error">{err}</div>}
      <button className="btn" disabled={busy} style={{ width: '100%' }}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
    <p className="small muted" style={{ marginTop: 12 }}>Exploring the prototype? <a href="#demo-accounts">Use a demo account</a>. Have an invitation? <a href="#join">Join here</a>.</p>
  </div>;
}

export const DEMO_ACCOUNTS: { group: string; rows: [string, string, string][] }[] = [
  { group: 'Employees', rows: [
    ['mia@ironbark.example', 'Mia Tran, 26', 'Apprentice welder, renting, credit card and car loan, building an emergency fund'],
    ['raj@southerncross.example', 'Raj Patel, 41', 'Logistics planner, two children, mortgage, saving for school costs'],
    ['helen@wattlegrove.example', 'Helen Barker, 58', 'Registered nurse, wants to work three days a week from 62, has an adviser appointment'],
    ['tom@bluestone.example', 'Tom Reilly, 34', 'Site supervisor, saving a home deposit in Perth'],
    ['grace@meridian.example', 'Grace Whitfield, 63', 'Senior consultant planning to retire at 65, no debts'],
  ]},
  { group: 'Employer administrators', rows: [
    ['hr@ironbark.example', 'Ironbark Fabrication', 'Manufacturing · Retirement Partner · 14 active employees'],
    ['hr@southerncross.example', 'Southern Cross Freight', 'Transport and logistics · Plus · 12 active'],
    ['hr@wattlegrove.example', 'Wattle Grove Health', 'Healthcare · Plus · 11 active'],
    ['hr@bluestone.example', 'Bluestone Build Group', 'Construction · Foundation trial · 4 active (reports suppressed)'],
    ['hr@meridian.example', 'Meridian Advisory Partners', 'Professional services · Retirement Partner · 6 active (reports suppressed)'],
  ]},
  { group: 'Choose Wealth Financial Group', rows: [
    ['owner@choosewealth.example', 'Platform owner', 'Commercial dashboard, pricing, forecasting, approvals'],
    ['adviser@choosewealth.example', 'Financial adviser', 'Sees only requests employees chose to send, and only what they chose to share'],
    ['educator@choosewealth.example', 'Content administrator', 'Academy courses and regulatory parameter proposals'],
  ]},
];

export function DemoAccounts() {
  const { refresh, go, preview } = useApp();
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const signIn = async (email: string) => {
    setBusy(email);
    try { const r = await api('/api/auth/login', { body: { email, password: 'Demo-Password-2026' } });
      if (r.mfa_required) { go('login', { email, password: 'Demo-Password-2026' }); return; }
      setToken(r.token); await refresh(); go(''); } catch (e: any) { toast(e.message); }
    setBusy('');
  };
  return <div className="wrap fade">
    <h1>Demo accounts</h1>
    <p className="muted" style={{ maxWidth: 760 }}>Every person, employer, fund and figure here is fictional. All demo accounts use the password <code>Demo-Password-2026</code>. Choose an account to sign in instantly.</p>
    {isPreview() && <div className="notice">Browser preview. The real API and Postgres database run inside this page. {preview.store}. Changes you make persist when you refresh or come back.</div>}
    {DEMO_ACCOUNTS.map(g => <div key={g.group} style={{ marginTop: 22 }}>
      <h3>{g.group}</h3>
      <div className="grid g3">{g.rows.map(([email, name, desc]) => <div className="card" key={email}>
        <div className="row between"><strong>{name}</strong><DemoPill>Fictional</DemoPill></div>
        <p className="small muted" style={{ margin: '6px 0 10px' }}>{desc}</p>
        <div className="small" style={{ marginBottom: 10 }}><code>{email}</code></div>
        <button className="btn sm" onClick={() => signIn(email)} disabled={!!busy}>{busy === email ? 'Signing in…' : 'Sign in as ' + name.split(',')[0]}</button>
      </div>)}</div>
    </div>)}
    <div className="card tint" style={{ marginTop: 28 }}>
      <h3>Suggested walkthrough</h3>
      <ol style={{ paddingLeft: 18, margin: 0 }}>
        <li><a href="#start-trial">Register an employer</a>, then invite an employee from Invitations and seats.</li>
        <li>Use the invitation to join as that employee and complete the private financial profile.</li>
        <li>Record income and expenses, set a savings goal, record super, compare debt strategies and explore the Academy.</li>
        <li>Request an adviser appointment and review exactly what is shared.</li>
        <li>Sign in as an employer to see permitted aggregate metrics, then open Privacy proof to try reading employee records directly.</li>
        <li>Sign in as the platform owner to see subscription revenue and forecasting.</li>
      </ol>
    </div>
    {isPreview() && preview.reset && <div style={{ marginTop: 20 }}><button className="btn danger sm" onClick={async () => { await preview.reset!(); location.hash = 'demo-accounts'; location.reload(); }}>Reset the demo to its starting data</button></div>}
  </div>;
}

export function Join() {
  const { refresh, go, state } = useApp();
  const [code, setCode] = useState(state.invite || '');
  const [inv, setInv] = useState<any>(null);
  const [name, setName] = useState(''); const [pw, setPw] = useState(''); const [accept, setAccept] = useState(false);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const lookup = async (c = code) => { setErr(''); try { setInv(await api('/api/invitations/' + encodeURIComponent(c.trim()))); } catch (e: any) { setErr(e.message); setInv(null); } };
  useEffect(() => { if (state.invite) { setCode(state.invite); lookup(state.invite); } }, [state.invite]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { const r = await api('/api/register/employee', { body: { token: code.trim(), name, password: pw, accept } }); setToken(r.token); await refresh(); go('profile'); } catch (x: any) { setErr(x.message); }
    setBusy(false);
  };
  return <div className="wrap fade" style={{ maxWidth: 720 }}>
    <h1>Join FutureReady 360</h1>
    {!inv ? <div className="card">
      <Field label="Invitation code" hint="Your employer's administrator shares this with you. In the prototype, no email is sent."><input value={code} onChange={e => setCode(e.target.value)} /></Field>
      {err && <div className="error">{err}</div>}
      <button className="btn" onClick={() => lookup()}>Continue</button>
    </div> : <form className="card" onSubmit={submit}>
      <div className="row" style={{ marginBottom: 10 }}><span className="pill" style={{ background: inv.brand_color, color: '#fff', borderColor: inv.brand_color }}>{inv.logo_text}</span><span className="muted small">invited {inv.invite_email}</span></div>
      <p>{inv.welcome_message}</p>
      <div className="notice privacy">
        <strong>Before you share anything: how your information is handled</strong>
        <ul style={{ paddingLeft: 18, margin: '8px 0 0' }}>
          <li><strong>What we collect:</strong> only what you choose to enter. Most questions are optional.</li>
          <li><strong>Why:</strong> to show you your own dashboard, budgets, goals and educational content.</li>
          <li><strong>Who sees it:</strong> you. {inv.employer} cannot see your individual information. They only see de-identified totals when enough people take part.</li>
          <li><strong>Advisers:</strong> only if you request an appointment, and only the items you tick, after you've seen exactly what will be sent.</li>
          <li><strong>Storage and protection:</strong> in a database where access rules are enforced per person. Production hosting will be in Australia where practical; any overseas processing will be disclosed.</li>
          <li><strong>Your rights:</strong> view, export, correct or ask us to delete your information at any time.</li>
        </ul>
      </div>
      <Field label="Your name"><input value={name} onChange={e => setName(e.target.value)} required /></Field>
      <Field label="Create a password" hint="At least 10 characters. If you already have a FutureReady 360 account, enter your existing password to link this employer."><input type="password" value={pw} onChange={e => setPw(e.target.value)} required minLength={10} autoComplete="new-password" /></Field>
      <label className="row" style={{ fontWeight: 500, alignItems: 'flex-start' }}><input type="checkbox" checked={accept} onChange={e => setAccept(e.target.checked)} /> <span>I've read how my information will be used, stored and protected.</span></label>
      {err && <div className="error">{err}</div>}
      <button className="btn" disabled={busy || !accept} style={{ marginTop: 10 }}>{busy ? 'Creating…' : 'Create my private account'}</button>
    </form>}
  </div>;
}

export function Roadmap() {
  const counts = CHECKLIST.flatMap(a => a.items).reduce((m, i) => ({ ...m, [i[0]]: (m[i[0]] || 0) + 1 }), {} as Record<string, number>);
  const pill = (s: Status) => <span className={'pill ' + (s === 'done' ? 'good' : s === 'demo' ? 'demo' : s === 'regulatory' ? 'reg' : '')}>{STATUS_LABEL[s]}</span>;
  return <div className="wrap fade">
    <h1>Development checklist</h1>
    <p className="muted">What works today, what is demonstration-only, what is planned and what needs regulatory approval before release.</p>
    <div className="grid g4" style={{ margin: '18px 0' }}>{(['done', 'demo', 'planned', 'regulatory'] as Status[]).map(s => <div key={s} className="card stat"><div className="l">{STATUS_LABEL[s]}</div><div className="v">{counts[s] || 0}</div></div>)}</div>
    {CHECKLIST.map(a => <div key={a.area} className="card" style={{ marginBottom: 16 }}>
      <h3>{a.area}</h3>
      <table className="stack"><thead><tr><th>Item</th><th>Status</th></tr></thead><tbody>
        {a.items.map(([s, t, d]) => <tr key={t}><td data-l="Item"><strong>{t}</strong>{d && <div className="small muted">{d}</div>}</td><td data-l="Status">{pill(s)}</td></tr>)}
      </tbody></table>
    </div>)}
  </div>;
}

export function Security() {
  const { me, refresh } = useApp();
  const toast = useToast();
  const [setup, setSetup] = useState<any>(null); const [code, setCode] = useState(''); const [err, setErr] = useState('');
  return <Page title="Sign-in security" intro="Protect your account with an authenticator app.">
    <div className="card" style={{ maxWidth: 640 }}>
      {me?.user?.mfa_enabled ? <p className="ok">Multi-factor authentication is on. You'll be asked for a code each time you sign in.</p> : !setup ?
        <><p>Multi-factor authentication is off. Turn it on to require a 6-digit code from an authenticator app (such as Google Authenticator or Microsoft Authenticator) when you sign in.</p>
          {me?.user?.is_demo && <div className="notice warn">This is a shared demo account. If you turn this on, other people won't be able to use it without your code. Try it on an account you register instead.</div>}
          <button className="btn" onClick={async () => setSetup(await api('/api/account/mfa/setup', { method: 'POST' }))}>Set up authenticator</button></> :
        <><p>Add this key to your authenticator app (choose "enter a setup key", time-based):</p>
          <p><code style={{ fontSize: 17, letterSpacing: 1 }}>{setup.secret.match(/.{1,4}/g).join(' ')}</code></p>
          <Field label="Enter the 6-digit code it shows"><input inputMode="numeric" value={code} onChange={e => setCode(e.target.value)} /></Field>
          {err && <div className="error">{err}</div>}
          <button className="btn" onClick={async () => { setErr(''); try { await api('/api/account/mfa/enable', { body: { secret: setup.secret, code } }); toast('Multi-factor authentication is on'); await refresh(); } catch (e: any) { setErr(e.message); } }}>Turn on</button></>}
    </div>
  </Page>;
}
