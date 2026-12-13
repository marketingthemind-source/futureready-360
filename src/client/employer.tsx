import React, { useState } from 'react';
import { api, raw, getToken, setToken } from './api';
import { useApp } from './App';
import { $, Field, Stat, Seg, Bar, Page, useApi, useToast, fmtDate, DemoPill } from './ui';
import { subscriptionPrice } from '../shared/finance';
import { ID } from '../shared/demo-ids';

const hidden = (v: number | null | undefined) => v == null ? <span className="muted" title="Hidden to protect privacy">Fewer than 5</span> : v;

export function Overview() {
  const { data, error } = useApi<any>('/api/employer/overview');
  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;
  const { employer: e, engagement: g, plan } = data;
  const used = g.active + g.invited;
  return <Page title="Workforce Financial Wellbeing" intro={`${e.name} · ${plan?.name ?? ''} plan${e.status === 'trial' ? ` · trial ends ${fmtDate(e.trial_ends)}` : ''}`}>
    <div className="grid g4">
      <Stat label="Subscription seats" value={e.seats} sub={`${used} in use · ${Math.max(0, e.seats - used)} available`} />
      <Stat label="Activated accounts" value={g.active} sub={`${e.seats ? Math.round(g.active / e.seats * 100) : 0}% of seats`} tone="good" />
      <Stat label="Invitations pending" value={g.invited} />
      <Stat label="Satisfaction (1 to 5)" value={g.suppressed ? '–' : g.pulse_average ?? '–'} sub={g.suppressed ? 'Withheld' : g.pulse_average == null ? 'Shown once 5 or more people respond' : `${g.pulse_responses} responses (rounded)`} tone="gold" />
    </div>
    {g.suppressed ? <div className="card" style={{ marginTop: 16 }}>
      <h3>Engagement reporting is withheld</h3>
      <p>{g.reason} Reporting starts automatically when at least {g.min_cohort} employees have activated their accounts.</p>
      <p className="small muted">This protects people in small teams from being identifiable through totals.</p>
    </div> : <div className="grid g2" style={{ marginTop: 16 }}>
      <div className="card">
        <h3>Program adoption</h3>
        <p className="small muted">Whole-company totals, rounded to the nearest {g.round_to}. Counts below {g.min_cell} are hidden.</p>
        {[['Completed their private profile', g.profiles_completed], ['Using budgeting tools', g.using_budget], ['Set at least one goal', g.with_goals], ['Took part in the Academy', g.learners]].map(([l, v]) =>
          <div key={l as string} style={{ marginBottom: 12 }}><div className="row between small"><span>{l}</span><strong>{hidden(v as number)}</strong></div><Bar pct={v ? (v as number) / Math.max(g.active, 1) * 100 : 0} /></div>)}
        <div className="small muted">Lessons completed across the company: <strong>{hidden(g.lessons_completed)}</strong></div>
      </div>
      <div className="card">
        <h3>Learning participation by course</h3>
        <p className="small muted">Only courses with 5 or more learners are listed. You can't see who took which course.</p>
        {g.course_popularity.length ? g.course_popularity.map((c: any) => <div key={c.title} style={{ marginBottom: 10 }}><div className="row between small"><span>{c.title}</span><strong>{c.learners}</strong></div><Bar pct={c.learners / Math.max(g.active, 1) * 100} gold /></div>) : <p className="muted">No course has reached 5 learners yet.</p>}
      </div>
    </div>}
    <div className="card tint" style={{ marginTop: 16 }}>
      <h3>What this dashboard will never show</h3>
      <p className="small" style={{ margin: 0 }}>Any individual's salary, savings, debts, super, insurance, goals, wellbeing progress, financial difficulties, health information, adviser requests or retirement intentions. No predictions about who might retire, resign, take leave or be under financial stress. No filters by team, age, location or date that could single people out. <a href="#privacy-proof">See the privacy proof</a>.</p>
    </div>
  </Page>;
}

export function People() {
  const { go, refresh } = useApp();
  const toast = useToast();
  const { data: list, reload } = useApi<any[]>('/api/employer/invitations');
  const { data: sub } = useApi<any>('/api/employer/subscription');
  const [emails, setEmails] = useState(''); const [err, setErr] = useState('');
  const [created, setCreated] = useState<{ email: string; token: string }[]>([]);
  const invite = async () => { setErr(''); try { const r = await api('/api/employer/invitations', { body: { emails } }); setCreated(r.invited); setEmails(''); reload(); toast(`${r.invited.length} invitation${r.invited.length === 1 ? '' : 's'} created`); } catch (e: any) { setErr(e.message); } };
  return <Page title="Invitations and seats" intro={sub ? `${sub.used} of ${sub.employer.seats} seats in use` : undefined}>
    <div className="grid g2">
      <div className="card">
        <h3>Invite employees</h3>
        <Field label="Work email addresses" hint="Separate with commas, spaces or new lines"><textarea value={emails} onChange={e => setEmails(e.target.value)} placeholder="sam@yourcompany.com.au" /></Field>
        {err && <div className="error">{err}</div>}
        <button className="btn" onClick={invite}>Create invitations</button>
        <div className="notice small">Prototype: no email is sent. Copy each invitation code below and share it, or open it here to join as that employee.</div>
      </div>
      <div className="card">
        <h3>New invitation codes</h3>
        {created.length ? created.map(c => <div key={c.token} className="card flat" style={{ marginBottom: 10 }}>
          <strong>{c.email}</strong>
          <div className="small" style={{ margin: '6px 0' }}><code>{c.token}</code></div>
          <div className="row">
            <button className="btn secondary sm" onClick={async () => { try { await navigator.clipboard.writeText(c.token); toast('Code copied'); } catch { toast('Copy blocked. Select the code instead.'); } }}>Copy code</button>
            <button className="btn sm" onClick={async () => { await api('/api/auth/logout', { method: 'POST' }).catch(() => {}); setToken(null); await refresh(); go('join', { invite: c.token }); }}>Sign out and join as this employee</button>
          </div>
        </div>) : <p className="muted">Codes appear here once, right after you create them. Only a secure hash is stored.</p>}
      </div>
    </div>
    <div className="card" style={{ marginTop: 16 }}><h3>Seats</h3>
      <table className="stack"><thead><tr><th>Email</th><th>Status</th><th>Invited</th><th>Activated</th><th></th></tr></thead><tbody>
        {list?.map(r => <tr key={r.id}><td data-l="Email">{r.invite_email}</td><td data-l="Status"><span className={'pill ' + (r.status === 'active' ? 'good' : '')}>{r.status}</span></td><td data-l="Invited">{fmtDate(r.invited_at)}</td><td data-l="Activated">{fmtDate(r.activated_at)}</td>
          <td>{r.status !== 'ended' && <button className="btn ghost sm" onClick={async () => { await api(`/api/employer/invitations/${r.id}/revoke`, { method: 'POST' }); reload(); toast('Seat released'); }}>{r.status === 'invited' ? 'Cancel invitation' : 'End employer funding'}</button>}</td></tr>)}
      </tbody></table>
      <p className="small muted">Ending funding releases the seat. It never deletes or locks the employee's own records: they keep the right to export their information.</p>
    </div>
  </Page>;
}

export function Programs() {
  const toast = useToast();
  const { data: list, reload } = useApi<any[]>('/api/employer/announcements');
  const [f, setF] = useState({ title: '', body: '', kind: 'workshop', event_date: '' }); const [err, setErr] = useState('');
  const PROGRAMS = ['Preparing financially for retirement', 'Understanding superannuation', 'Managing the cost of living', 'Preparing for reduced working hours', 'Understanding personal insurance', 'Financial education for apprentices and young workers', 'Financial wellbeing for working families', 'Preparing for a career transition'];
  const post = async () => { setErr(''); try { await api('/api/employer/announcements', { body: { ...f, event_date: f.event_date || null } }); setF({ title: '', body: '', kind: 'workshop', event_date: '' }); reload(); toast('Posted to your employee portal'); } catch (e: any) { setErr(e.message); } };
  return <Page title="Programs and announcements" intro="Promote workshops, campaigns and benefit information to all your employees.">
    <div className="grid g2">
      <div className="card">
        <h3>Post to your employee portal</h3>
        <Field label="Type"><Seg label="Type" value={f.kind} onChange={v => setF({ ...f, kind: v })} options={[['workshop', 'Workshop'], ['campaign', 'Campaign'], ['announcement', 'Announcement']]} /></Field>
        <Field label="Title"><input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} list="programs" /><datalist id="programs">{PROGRAMS.map(p => <option key={p} value={p} />)}</datalist></Field>
        <Field label="Message"><textarea value={f.body} onChange={e => setF({ ...f, body: e.target.value })} /></Field>
        {f.kind === 'workshop' && <Field label="Date"><input type="date" value={f.event_date} onChange={e => setF({ ...f, event_date: e.target.value })} /></Field>}
        {err && <div className="error">{err}</div>}
        <button className="btn" onClick={post}>Post</button>
        <p className="small muted" style={{ marginTop: 8 }}>Workshop booking with educators, recordings and webinar limits arrive in Phase 2. <DemoPill>Demo</DemoPill></p>
      </div>
      <div className="card"><h3>Available workplace programs</h3><ul style={{ paddingLeft: 18 }}>{PROGRAMS.map(p => <li key={p}>{p}</li>)}</ul></div>
    </div>
    <div className="card" style={{ marginTop: 16 }}><h3>Posted</h3>
      {list?.map(a => <div key={a.id} className="row between" style={{ borderBottom: '1px solid var(--line)', padding: '10px 0' }}><div><strong>{a.title}</strong> <span className="pill">{a.kind}</span>{a.event_date && <span className="pill" style={{ marginLeft: 6 }}>{fmtDate(a.event_date)}</span>}<div className="small muted">{a.body}</div></div>
        <button className="btn ghost sm" onClick={async () => { await api('/api/employer/announcements/' + a.id, { method: 'DELETE' }); reload(); }}>Remove</button></div>)}
    </div>
  </Page>;
}

export function Branding() {
  const { me, refresh } = useApp();
  const toast = useToast();
  const e = me!.employer;
  const [f, setF] = useState({ brand_color: e.brand_color || '#1F4D3A', logo_text: e.logo_text || '', welcome_message: e.welcome_message || '', benefit_info: e.benefit_info || '' });
  const [err, setErr] = useState('');
  return <Page title="Portal branding" intro="Customise what your employees see when they sign in.">
    <div className="grid g2">
      <div className="card">
        <Field label="Company name as shown" hint="Logo upload is planned. The prototype shows your name as a wordmark."><input value={f.logo_text} onChange={x => setF({ ...f, logo_text: x.target.value })} /></Field>
        <Field label="Brand colour"><div className="row"><input type="color" value={f.brand_color} onChange={x => setF({ ...f, brand_color: x.target.value })} style={{ width: 60, padding: 4 }} /><input value={f.brand_color} onChange={x => setF({ ...f, brand_color: x.target.value })} style={{ maxWidth: 140 }} /></div></Field>
        <Field label="Welcome message"><textarea value={f.welcome_message} onChange={x => setF({ ...f, welcome_message: x.target.value })} /></Field>
        <Field label="Employee benefit information"><textarea value={f.benefit_info} onChange={x => setF({ ...f, benefit_info: x.target.value })} /></Field>
        {err && <div className="error">{err}</div>}
        <button className="btn" onClick={async () => { setErr(''); try { await api('/api/employer/branding', { method: 'PUT', body: f }); await refresh(); toast('Branding saved'); } catch (x: any) { setErr(x.message); } }}>Save</button>
      </div>
      <div><h4>Preview</h4>
        <div className="card" style={{ borderTop: `6px solid ${f.brand_color}` }}>
          <div className="row"><span style={{ width: 34, height: 34, borderRadius: 9, background: f.brand_color, display: 'inline-block' }} /><strong style={{ fontSize: 18 }}>{f.logo_text}</strong><span className="small muted">· FutureReady 360</span></div>
          <div className="notice" style={{ borderColor: f.brand_color }}>{f.welcome_message}</div>
          <div className="small">{f.benefit_info}</div>
          <p className="small muted" style={{ marginTop: 12 }}>Technology provided by FutureReady 360, powered by Choose Wealth Financial Group.</p>
        </div>
      </div>
    </div>
  </Page>;
}

export function Subscription() {
  const toast = useToast();
  const { data, reload } = useApi<any>('/api/employer/subscription');
  const [f, setF] = useState<any>(null); const [err, setErr] = useState('');
  if (!data) return <p className="muted">Loading…</p>;
  const cur = f ?? { plan_id: data.employer.plan_id, seats: data.employer.seats, billing: data.employer.billing };
  const plan = data.plans.find((p: any) => p.id === cur.plan_id);
  const price = plan && !plan.custom_pricing ? subscriptionPrice({ ...plan, annual_discount_pct: +plan.annual_discount_pct }, +cur.seats || 0, cur.billing) : null;
  return <Page title="Subscription and billing" intro={`Status: ${data.employer.status}${data.employer.status === 'trial' ? `, trial ends ${fmtDate(data.employer.trial_ends)}` : ''}`}>
    <div className="notice">Prototype: prices and invoices are calculated and recorded, but Stripe is not connected and no card is charged.</div>
    <div className="grid g2">
      <div className="card">
        <h3>Plan and seats</h3>
        <Field label="Plan"><select value={cur.plan_id} onChange={e => setF({ ...cur, plan_id: e.target.value })}>{data.plans.map((p: any) => <option key={p.id} value={p.id} disabled={p.custom_pricing}>{p.name}{p.custom_pricing ? ' (contact us)' : ` · ${$(p.price_per_seat_cents)}/employee/month`}</option>)}</select></Field>
        <Field label="Eligible employees (seats)" hint={`${data.used} currently in use`}><input inputMode="numeric" value={cur.seats} onChange={e => setF({ ...cur, seats: e.target.value })} /></Field>
        <Field label="Billing"><Seg label="Billing" value={cur.billing} onChange={v => setF({ ...cur, billing: v })} options={[['monthly', 'Monthly'], ['annual', `Annual (save ${plan ? +plan.annual_discount_pct : 10}%)`]]} /></Field>
        {err && <div className="error">{err}</div>}
        <button className="btn" disabled={!f} onClick={async () => { setErr(''); try { await api('/api/employer/subscription', { method: 'PUT', body: { ...cur, seats: +cur.seats } }); setF(null); reload(); toast('Subscription updated'); } catch (e: any) { setErr(e.message); } }}>Save changes</button>
      </div>
      <div className="card">
        <h3>Cost</h3>
        {price ? <div className="grid g2">
          <div className="stat"><div className="l">Per month</div><div className="v">{$(price.effectiveMonthly)}</div>{price.minimumApplied && <div className="s">{$(plan.min_monthly_cents)} monthly minimum applies</div>}</div>
          <div className="stat"><div className="l">Per year</div><div className="v">{$(price.annual)}</div></div>
          <div className="stat"><div className="l">Per employee per month</div><div className="v">{$(price.perSeatEffective, true)}</div></div>
        </div> : <p>Enterprise pricing is arranged with our partnerships team.</p>}
        <p className="small muted">Excludes GST. Personal financial advice is separate unless your organisation arranges an approved employer-funded advice program.</p>
        <h4>Included</h4><ul style={{ paddingLeft: 18, fontSize: 14.5 }}>{plan?.features.map((x: string) => <li key={x}>{x}</li>)}</ul>
      </div>
    </div>
    <div className="card" style={{ marginTop: 16 }}><h3>Invoices</h3>
      {data.invoices.length ? <table className="stack"><thead><tr><th>Period</th><th>Plan</th><th className="num">Seats</th><th className="num">Amount</th><th>Status</th></tr></thead><tbody>
        {data.invoices.map((i: any) => <tr key={i.id}><td data-l="Period">{i.period}</td><td data-l="Plan">{i.plan_id}</td><td data-l="Seats" className="num">{i.seats}</td><td data-l="Amount" className="num">{$(i.amount_cents)}</td><td data-l="Status"><span className="pill demo">{i.status}</span></td></tr>)}
      </tbody></table> : <p className="muted">No invoices during the trial.</p>}
    </div>
  </Page>;
}

type Attempt = { label: string; method: string; path: string; body?: unknown; why: string };
const ATTEMPTS: Attempt[] = [
  { label: 'Read an employee\'s dashboard summary', method: 'GET', path: '/api/me/summary', why: 'Employee-only endpoint' },
  { label: 'List employee goals', method: 'GET', path: '/api/me/goals', why: 'Employee-only endpoint' },
  { label: 'Read a specific employee goal by its ID', method: 'GET', path: `/api/me/goals/${ID.miaGoal}`, why: 'Uses a real record ID from Mia Tran, an Ironbark employee' },
  { label: 'Change that employee\'s goal', method: 'PUT', path: `/api/me/goals/${ID.miaGoal}`, body: { current_cents: 0 }, why: 'Write attempt' },
  { label: 'Read that employee\'s debt', method: 'GET', path: `/api/me/debts/${ID.miaDebt}`, why: 'Uses a real record ID' },
  { label: 'Read that employee\'s super account', method: 'GET', path: `/api/me/super-accounts/${ID.miaSuper}`, why: 'Uses a real record ID' },
  { label: 'Read their onboarding profile, passing their user ID', method: 'GET', path: `/api/me/profile?user_id=${ID.mia}`, why: 'Parameter tampering' },
  { label: 'Export their data', method: 'GET', path: '/api/me/export', why: 'Employee-only endpoint' },
  { label: 'See adviser appointment requests', method: 'GET', path: '/api/adviser/requests', why: 'Adviser-only endpoint' },
  { label: 'Open the platform owner\'s metrics', method: 'GET', path: '/api/owner/metrics', why: 'Owner-only endpoint' },
];

export function PrivacyProof() {
  const { me } = useApp();
  const [results, setResults] = useState<any[] | null>(null);
  const [db, setDb] = useState<any>(null);
  const [running, setRunning] = useState(false);
  const run = async () => {
    setRunning(true); setResults(null); setDb(null);
    const out = [];
    for (const a of ATTEMPTS) { const r = await raw(a.method, a.path, a.body, getToken()); out.push({ ...a, status: r.status, data: r.data }); }
    setResults(out);
    setDb(await api('/api/employer/rls-selftest'));
    setRunning(false);
  };
  const blocked = results?.filter(r => r.status === 401 || r.status === 403 || r.status === 404).length;
  return <Page title="Privacy proof" intro={`Run real requests with your own ${me?.employer?.name ?? ''} administrator session and see what comes back.`} actions={<button className="btn" onClick={run} disabled={running}>{running ? 'Running…' : 'Run the tests'}</button>}>
    <div className="notice privacy">These are the same requests someone could send directly to the API with your session token, for example from a script, bypassing the screens. Several use genuine record IDs belonging to an employee in your company. A second test then queries every private table at the database level as your account's database identity.</div>
    {results && <>
      <div className="card" style={{ marginTop: 12 }}>
        <div className="row between"><h3>Direct API requests</h3><span className={'pill ' + (blocked === results.length ? 'good' : 'bad')}>{blocked} of {results.length} blocked</span></div>
        <table className="stack"><thead><tr><th>Attempt</th><th>Request</th><th>Result</th></tr></thead><tbody>
          {results.map(r => <tr key={r.label}><td data-l="Attempt"><strong>{r.label}</strong><div className="small muted">{r.why}</div></td><td data-l="Request"><code>{r.method} {r.path}</code></td>
            <td data-l="Result"><span className={'pill ' + (r.status >= 400 ? 'good' : 'bad')}>{r.status >= 400 ? `Blocked · ${r.status}` : `RETURNED DATA · ${r.status}`}</span><div className="small muted">{r.data?.error}</div></td></tr>)}
        </tbody></table>
      </div>
      {db && <div className="card" style={{ marginTop: 16 }}>
        <div className="row between"><h3>Database-level check (row-level security)</h3><span className={'pill ' + (db.results.every((x: any) => x.visible_rows === 0) ? 'good' : 'bad')}>{db.results.every((x: any) => x.visible_rows === 0) ? 'No private rows visible' : 'PRIVATE ROWS VISIBLE'}</span></div>
        <p className="small muted">Queried as database role <code>{db.db_role}</code> with your identity, without any API permission checks. Row-level security alone decides what is visible.</p>
        <table className="stack"><thead><tr><th>Private table</th><th className="num">Rows visible to you</th></tr></thead><tbody>
          {db.results.map((x: any) => <tr key={x.table}><td data-l="Table"><code>{x.table}</code></td><td data-l="Visible" className="num"><strong>{x.visible_rows}</strong></td></tr>)}
          <tr><td data-l="Table">User accounts other than your own</td><td data-l="Visible" className="num"><strong>{db.users_visible - 1}</strong></td></tr>
          <tr><td data-l="Table">Another employer's aggregate report</td><td data-l="Visible" className="num"><strong>{db.other_employer_report}</strong></td></tr>
          <tr><td data-l="Table">Bulk update of all goals</td><td data-l="Visible" className="num"><strong>{db.bulk_update_goals}</strong></td></tr>
        </tbody></table>
      </div>}
    </>}
    <p className="small muted" style={{ marginTop: 14 }}>The same checks run in the automated test suite (<code>tests/isolation.test.ts</code>) against the HTTP server on every build.</p>
  </Page>;
}
