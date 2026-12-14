import React, { useState } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar as RBar } from 'recharts';
import { api } from './api';
import { useApp } from './App';
import { $, Field, Stat, Page, Modal, useApi, useToast, fmtDate, MoneyInput, DemoPill } from './ui';
import { revenueForecast, subscriptionPrice } from '../shared/finance';

const kFmt = (v: number) => Math.abs(v) >= 1e8 ? `$${(v / 1e8).toFixed(1)}m` : Math.abs(v) >= 1e5 ? `$${Math.round(v / 1e5)}k` : `$${Math.round(v / 100)}`;
const tip = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, color: 'var(--ink)' }, formatter: (v: any) => $(v) };
const TOPIC: Record<string, string> = { financial_planning: 'Financial planning', superannuation: 'Superannuation', retirement_planning: 'Retirement planning', transition_to_retirement: 'Transition to retirement', personal_insurance: 'Personal insurance', wealth_accumulation: 'Wealth accumulation', centrelink: 'Centrelink planning', retirement_income: 'Retirement income', business_protection: 'Business protection' };

export function Commercial() {
  const { data, error } = useApi<any>('/api/owner/metrics');
  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;
  const m = data.metrics;
  const pipeline = data.employers.filter((e: any) => e.status === 'trial').reduce((s: number, e: any) => s + e.potential_mrr, 0);
  const byPlan = data.plans.filter((p: any) => !p.custom_pricing).map((p: any) => ({ name: p.name, mrr: data.employers.filter((e: any) => e.plan_id === p.id).reduce((s: number, e: any) => s + e.mrr, 0) }));
  return <Page title="Commercial dashboard" intro="Choose Wealth Financial Group · subscription performance across all employers" actions={<DemoPill>Fictional data</DemoPill>}>
    <div className="grid g4">
      <Stat label="Monthly recurring revenue" value={$(data.mrr)} tone="gold" sub="Paying employers, annual plans shown monthly" />
      <Stat label="Annual recurring revenue" value={$(data.arr)} />
      <Stat label="Average revenue per employer" value={$(data.arpe)} sub="per month" />
      <Stat label="Trial pipeline" value={$(pipeline)} sub={`${m.trials} employer${m.trials === 1 ? '' : 's'} in trial`} />
      <Stat label="Subscribing employers" value={m.paying} sub={`${m.employers} total including trials`} />
      <Stat label="Eligible employee seats" value={m.seats.toLocaleString()} />
      <Stat label="Active employee accounts" value={m.active_accounts} sub={`${m.seats ? Math.round(m.active_accounts / m.seats * 100) : 0}% of seats · ${m.invited_accounts} invited`} />
      <Stat label="Adviser appointment requests" value={m.adviser_requests_total ?? 'Fewer than 5'} sub="Aggregated only, rounded to 5" />
    </div>
    <div className="grid g2" style={{ marginTop: 16 }}>
      <div className="card"><h3>MRR by plan</h3>
        <div style={{ height: 220 }}><ResponsiveContainer><BarChart data={byPlan}><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--muted)' }} /><YAxis tickFormatter={kFmt} width={60} tick={{ fontSize: 12, fill: 'var(--muted)' }} /><Tooltip {...tip} /><RBar dataKey="mrr" name="MRR" fill="#5D6B8C" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
      </div>
      <div className="card"><h3>Engagement (aggregated)</h3>
        <table><tbody>
          <tr><td>Completed private profiles</td><td className="num">{m.profiles_completed ?? 'Fewer than 5'}</td></tr>
          <tr><td>Academy learners</td><td className="num">{m.learners ?? 'Fewer than 5'}</td></tr>
          <tr><td>Demo requests received</td><td className="num">{m.demo_requests}</td></tr>
          {Object.entries(m.adviser_requests_by_topic || {}).map(([k, v]) => <tr key={k}><td>Adviser requests: {TOPIC[k] || k}</td><td className="num">{v as number}</td></tr>)}
        </tbody></table>
        <p className="small muted">Platform owners see counts only. No individual's financial information, and no list of who requested advice.</p>
      </div>
    </div>
    <div className="card" style={{ marginTop: 16 }}><h3>Employers</h3>
      <table className="stack"><thead><tr><th>Employer</th><th>Plan</th><th className="num">Seats</th><th className="num">Active</th><th>Status</th><th className="num">MRR</th></tr></thead><tbody>
        {data.employers.map((e: any) => <tr key={e.id}><td data-l="Employer"><strong>{e.name}</strong><div className="small muted">{e.industry} · {e.state}</div></td><td data-l="Plan">{data.plans.find((p: any) => p.id === e.plan_id)?.name}{e.billing === 'annual' ? ' (annual)' : ''}</td><td data-l="Seats" className="num">{e.seats}</td><td data-l="Active" className="num">{e.active}</td><td data-l="Status"><span className={'pill ' + (e.status === 'active' ? 'good' : 'demo')}>{e.status}</span></td><td data-l="MRR" className="num">{e.mrr ? $(e.mrr) : <span className="muted">{$(e.potential_mrr)} potential</span>}</td></tr>)}
      </tbody></table>
    </div>
    <div className="notice" style={{ marginTop: 16 }}>Trial-to-subscription conversion, renewal and cancellation rates need billing history from Stripe (planned). Hosting, AI, support and acquisition costs are modelled as assumptions on the forecasting page.</div>
  </Page>;
}

export function Forecast() {
  const { data: plans } = useApi<any[]>('/api/plans');
  const [p, setP] = useState({ plan: 'plus', start: 4, newPer: 6, churn: 1, seats: 85, months: 36, hosting: 150000, aiPerSeat: 15, supportPerEmployer: 4000, cac: 250000, workshops: 3, workshopFee: 180000 });
  if (!plans) return <p className="muted">Loading…</p>;
  const plan = plans.find(x => x.id === p.plan)!;
  const pricing = { ...plan, annual_discount_pct: +plan.annual_discount_pct };
  const rows = revenueForecast({ startEmployers: p.start, newPerMonth: p.newPer, churnPctMonthly: p.churn, avgSeats: p.seats, plan: pricing, months: p.months });
  const data = rows.map(r => {
    const workshops = p.workshops * p.workshopFee;
    const costs = p.hosting + r.employers * p.seats * p.aiPerSeat + r.employers * p.supportPerEmployer + p.newPer * p.cac;
    return { m: r.month, mrr: r.mrr, revenue: r.mrr + workshops, costs: Math.round(costs), profit: Math.round(r.mrr + workshops - costs) };
  });
  const last = data[data.length - 1];
  const per = subscriptionPrice(pricing, p.seats);
  const n = (k: keyof typeof p, label: string, min: number, max: number, step = 1, fmt: (v: number) => string = v => String(v)) =>
    <Field label={`${label}: ${fmt(p[k] as number)}`}><input type="range" min={min} max={max} step={step} value={p[k] as number} onChange={e => setP({ ...p, [k]: +e.target.value })} /></Field>;
  return <Page title="Revenue forecasting" intro="Model employer growth, pricing and costs. Deterministic calculations; all inputs are assumptions.">
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,340px),1fr))' }}>
      <div className="card">
        <Field label="Plan"><select value={p.plan} onChange={e => setP({ ...p, plan: e.target.value })}>{plans.filter(x => !x.custom_pricing).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
        {n('start', 'Employers today', 0, 100)}
        {n('newPer', 'New employers per month', 0, 50)}
        {n('churn', 'Monthly cancellation rate', 0, 10, 0.5, v => v + '%')}
        {n('seats', 'Average seats per employer', 5, 1000, 5)}
        {n('months', 'Months to forecast', 12, 60, 6)}
        <h4>Costs and other revenue (assumptions)</h4>
        {n('hosting', 'Hosting per month', 0, 2000000, 25000, v => $(v))}
        {n('aiPerSeat', 'AI cost per seat per month', 0, 100, 1, v => $(v, true))}
        {n('supportPerEmployer', 'Support per employer per month', 0, 20000, 500, v => $(v))}
        {n('cac', 'Acquisition cost per new employer', 0, 1000000, 10000, v => $(v))}
        {n('workshops', 'Paid workshops per month', 0, 40)}
        {n('workshopFee', 'Workshop fee', 0, 500000, 10000, v => $(v))}
      </div>
      <div>
        <div className="grid g3">
          <Stat label={`MRR in month ${p.months}`} value={$(last.mrr)} tone="gold" sub={`${rows[rows.length - 1].employers.toFixed(0)} employers`} />
          <Stat label="ARR run-rate" value={$(last.mrr * 12)} />
          <Stat label="Monthly operating result" value={$(last.profit)} tone={last.profit >= 0 ? 'good' : 'bad'} />
        </div>
        <div className="card" style={{ marginTop: 16 }}>
          <h3>Revenue and costs</h3>
          <div style={{ height: 300 }}><ResponsiveContainer><AreaChart data={data}><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey="m" tick={{ fontSize: 12, fill: 'var(--muted)' }} /><YAxis tickFormatter={kFmt} width={64} tick={{ fontSize: 12, fill: 'var(--muted)' }} /><Tooltip {...tip} />
            <Area dataKey="revenue" name="Revenue" stroke="#5EBFB4" fill="#5EBFB4" fillOpacity={.15} strokeWidth={2} /><Area dataKey="costs" name="Costs" stroke="#FA8E4D" fill="#FA8E4D" fillOpacity={.1} strokeWidth={2} /></AreaChart></ResponsiveContainer></div>
          <p className="small muted">Each employer pays {$(per.monthly)} per month at {p.seats} seats ({per.minimumApplied ? 'monthly minimum applies' : `${$(plan.price_per_seat_cents)} per seat`}). Forecasts are estimates, not predictions.</p>
        </div>
      </div>
    </div>
  </Page>;
}

export function Plans() {
  const toast = useToast();
  const { data: plans, reload } = useApi<any[]>('/api/plans');
  const [edit, setEdit] = useState<any>(null);
  return <Page title="Plans and pricing" intro="Prices, minimums, discounts and inclusions apply immediately to new calculations and invoices.">
    <div className="grid g2">{plans?.map(p => <div className="card" key={p.id}>
      <div className="row between"><h3 style={{ margin: 0 }}>{p.name}</h3><button className="btn ghost sm" onClick={() => setEdit({ ...p, features: p.features.join('\n') })}>Edit</button></div>
      {p.custom_pricing ? <p>Custom pricing</p> : <p><strong>{$(p.price_per_seat_cents)}</strong> per employee per month · {$(p.min_monthly_cents)} minimum · {+p.annual_discount_pct}% annual discount</p>}
      <ul style={{ paddingLeft: 18, fontSize: 14.5 }}>{p.features.map((f: string) => <li key={f}>{f}</li>)}</ul>
    </div>)}</div>
    {edit && <Modal title={`Edit ${edit.name}`} onClose={() => setEdit(null)}>
      <div className="grid g3">
        <Field label="Price per employee / month"><MoneyInput value={edit.price_per_seat_cents} onChange={v => setEdit({ ...edit, price_per_seat_cents: v ?? 0 })} /></Field>
        <Field label="Monthly minimum"><MoneyInput value={edit.min_monthly_cents} onChange={v => setEdit({ ...edit, min_monthly_cents: v ?? 0 })} /></Field>
        <Field label="Annual discount %"><input inputMode="decimal" value={edit.annual_discount_pct} onChange={e => setEdit({ ...edit, annual_discount_pct: e.target.value })} /></Field>
      </div>
      <Field label="Inclusions" hint="One per line"><textarea rows={8} value={edit.features} onChange={e => setEdit({ ...edit, features: e.target.value })} /></Field>
      <button className="btn" onClick={async () => { await api('/api/owner/plans/' + edit.id, { method: 'PUT', body: { price_per_seat_cents: edit.price_per_seat_cents, min_monthly_cents: edit.min_monthly_cents, annual_discount_pct: +edit.annual_discount_pct, features: edit.features.split('\n').map((s: string) => s.trim()).filter(Boolean) } }); setEdit(null); reload(); toast('Plan updated'); }}>Save</button>
    </Modal>}
  </Page>;
}

export function Leads() {
  const { data } = useApi<any[]>('/api/owner/demo-requests');
  return <Page title="Demo requests" intro="From the public Request a demonstration form.">
    <div className="card"><table className="stack"><thead><tr><th>Received</th><th>Contact</th><th>Organisation</th><th className="num">Employees</th><th>Message</th></tr></thead><tbody>
      {data?.map(d => <tr key={d.id}><td data-l="Received">{fmtDate(d.created_at)}</td><td data-l="Contact">{d.name}<div className="small muted">{d.email}</div></td><td data-l="Organisation">{d.company}</td><td data-l="Employees" className="num">{d.employees ?? '–'}</td><td data-l="Message" className="small">{d.message}</td></tr>)}
    </tbody></table></div>
  </Page>;
}

export function RegParams() {
  const { me } = useApp();
  const toast = useToast();
  const { data, reload } = useApi<any[]>('/api/reg-params');
  const [f, setF] = useState<any>(null); const [err, setErr] = useState('');
  const owner = me?.user?.role === 'owner';
  return <Page title="Regulatory parameters" intro="Version-controlled values with effective dates and sources. Educators propose; compliance (platform owner) approves." actions={<button className="btn" onClick={() => setF({ key: '', label: '', value: '', unit: '', effective_from: '', source_name: '', source_url: '' })}>Propose a new version</button>}>
    <div className="card"><table className="stack"><thead><tr><th>Parameter</th><th>Value</th><th>Effective from</th><th>Version</th><th>Status</th><th></th></tr></thead><tbody>
      {data?.map(p => <tr key={p.id}><td data-l="Parameter"><strong>{p.label}</strong><div className="small muted"><code>{p.key}</code>{p.source_url && <> · <a href={p.source_url} target="_blank" rel="noreferrer">{p.source_name || 'source'}</a></>}</div></td><td data-l="Value">{p.value} {p.unit}</td><td data-l="Effective">{fmtDate(p.effective_from)}</td><td data-l="Version">v{p.version}</td>
        <td data-l="Status"><span className={'pill ' + (p.status === 'approved' ? 'good' : p.status === 'superseded' ? '' : 'warn')}>{p.status.replace('_', ' ')}</span></td>
        <td>{owner && p.status !== 'approved' && p.status !== 'superseded' && <button className="btn sm" onClick={async () => { await api(`/api/reg-params/${p.id}/approve`, { method: 'POST' }); reload(); toast('Approved and recorded in the audit log'); }}>Approve</button>}
          <button className="btn ghost sm" onClick={() => setF({ key: p.key, label: p.label, value: p.value, unit: p.unit, effective_from: '', source_name: p.source_name, source_url: p.source_url })}>New version</button></td></tr>)}
    </tbody></table>
      <p className="small muted">Seeded values are marked pending verification. They must be checked against the cited ATO source before approval.</p>
    </div>
    {f && <Modal title="Propose a parameter version" onClose={() => setF(null)}>
      <div className="grid g2">
        <Field label="Key"><input value={f.key} onChange={e => setF({ ...f, key: e.target.value })} /></Field>
        <Field label="Label"><input value={f.label} onChange={e => setF({ ...f, label: e.target.value })} /></Field>
        <Field label="Value"><input value={f.value} onChange={e => setF({ ...f, value: e.target.value })} /></Field>
        <Field label="Unit"><input value={f.unit || ''} onChange={e => setF({ ...f, unit: e.target.value })} /></Field>
        <Field label="Effective from"><input type="date" value={f.effective_from} onChange={e => setF({ ...f, effective_from: e.target.value })} /></Field>
        <Field label="Source name"><input value={f.source_name || ''} onChange={e => setF({ ...f, source_name: e.target.value })} /></Field>
      </div>
      <Field label="Source URL"><input value={f.source_url || ''} onChange={e => setF({ ...f, source_url: e.target.value })} /></Field>
      {err && <div className="error">{err}</div>}
      <button className="btn" onClick={async () => { setErr(''); try { await api('/api/reg-params', { body: f }); setF(null); reload(); toast('Proposed for approval'); } catch (e: any) { setErr(e.message); } }}>Submit for approval</button>
    </Modal>}
  </Page>;
}

export function Audit() {
  const { data } = useApi<any[]>('/api/owner/audit');
  return <Page title="Audit log" intro="Administrative actions across the platform, most recent first.">
    <div className="card"><table className="stack"><thead><tr><th>When</th><th>Role</th><th>Action</th><th>Detail</th></tr></thead><tbody>
      {data?.map(a => <tr key={a.id}><td data-l="When" className="small">{fmtDate(a.at, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td><td data-l="Role">{a.actor_role}</td><td data-l="Action"><code>{a.action}</code></td><td data-l="Detail" className="small muted">{a.detail ? JSON.stringify(a.detail) : ''}</td></tr>)}
      {!data?.length && <tr><td colSpan={4} className="muted">No actions yet. Sign-ins and administrative changes appear here.</td></tr>}
    </tbody></table></div>
  </Page>;
}

export function AdviserRequests() {
  const { me } = useApp();
  const toast = useToast();
  const { data, reload } = useApi<any[]>('/api/adviser/requests');
  const [edit, setEdit] = useState<any>(null);
  return <Page title="Appointment requests" intro={`${me?.adviser?.name ?? ''} · requests employees chose to send you`}>
    <div className="notice privacy">You see only what each employee chose to share, as a snapshot taken when they sent the request. If they withdraw access, the request disappears from this list. Employers are never told about requests. Do not treat requests as marketing leads.</div>
    {data?.map(r => <div className="card" key={r.id} style={{ marginBottom: 16 }}>
      <div className="row between"><h3 style={{ margin: 0 }}>{r.shared.contact?.name || 'Employee'}</h3><span className="pill good">{r.status}{r.appointment_at ? ' · ' + fmtDate(r.appointment_at, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''}</span></div>
      <p className="small muted">Received {fmtDate(r.created_at)} · prefers {r.preferred_contact}{r.preferred_times ? `, ${r.preferred_times}` : ''}</p>
      <p><strong>Topics:</strong> {r.topics.map((t: string) => TOPIC[t] || t).join(', ')}</p>
      {r.message && <p><strong>Message:</strong> {r.message}</p>}
      <table className="stack"><tbody>
        {r.shared.contact?.email && <tr><td data-l="Item" className="muted">Contact</td><td data-l="Value">{r.shared.contact.email}{r.shared.contact.phone ? ' · ' + r.shared.contact.phone : ''}</td></tr>}
        {r.shared.about && <tr><td data-l="Item" className="muted">About</td><td data-l="Value">Age {r.shared.about.age}, {r.shared.about.relationship}, {r.shared.about.dependants ?? 0} dependants, hopes to retire at {r.shared.about.retirement_age}</td></tr>}
        {r.shared.super && <tr><td data-l="Item" className="muted">Super</td><td data-l="Value">{r.shared.super.map((s: any) => `${s.fund_name}: ${$(s.balance_cents)} (${s.investment_option || '–'}, beneficiary ${s.beneficiary_status})`).join('; ')}</td></tr>}
        {r.shared.goals && <tr><td data-l="Item" className="muted">Goals</td><td data-l="Value">{r.shared.goals.map((g: any) => `${g.name}: ${$(g.current_cents)} of ${$(g.target_cents)}`).join('; ')}</td></tr>}
        {r.shared.debts && <tr><td data-l="Item" className="muted">Debts</td><td data-l="Value">{r.shared.debts.map((d: any) => `${d.name}: ${$(d.balance_cents)} at ${d.rate_pct}%`).join('; ')}</td></tr>}
        {r.shared.cashflow && <tr><td data-l="Item" className="muted">Cash flow</td><td data-l="Value">Income {$(r.shared.cashflow.income)}/mo, spending {$(r.shared.cashflow.expenses)}/mo</td></tr>}
        {r.shared.questions && <tr><td data-l="Item" className="muted">Questions</td><td data-l="Value">{r.shared.questions}</td></tr>}
      </tbody></table>
      <button className="btn secondary sm" style={{ marginTop: 10 }} onClick={() => setEdit({ id: r.id, status: r.status === 'requested' ? 'scheduled' : r.status, appointment_at: r.appointment_at?.slice(0, 16) || '', adviser_note: r.adviser_note || '' })}>Update appointment</button>
    </div>)}
    {data && !data.length && <div className="card"><p className="muted">No requests.</p></div>}
    {edit && <Modal title="Update appointment" onClose={() => setEdit(null)}>
      <Field label="Status"><select value={edit.status} onChange={e => setEdit({ ...edit, status: e.target.value })}><option value="requested">Requested</option><option value="scheduled">Scheduled</option><option value="completed">Completed</option><option value="declined">Declined</option></select></Field>
      <Field label="Appointment time"><input type="datetime-local" value={edit.appointment_at} onChange={e => setEdit({ ...edit, appointment_at: e.target.value })} /></Field>
      <Field label="Note to employee"><textarea value={edit.adviser_note} onChange={e => setEdit({ ...edit, adviser_note: e.target.value })} /></Field>
      <button className="btn" onClick={async () => { await api('/api/adviser/requests/' + edit.id, { method: 'PUT', body: { ...edit, appointment_at: edit.appointment_at ? new Date(edit.appointment_at).toISOString() : null } }); setEdit(null); reload(); toast('Updated'); }}>Save</button>
      <p className="small muted" style={{ marginTop: 8 }}>Calendar, video and secure messaging integrations are planned. <DemoPill>Demo</DemoPill></p>
    </Modal>}
  </Page>;
}

export function ContentAdmin() {
  const toast = useToast();
  const { data: courses, reload } = useApi<any[]>('/api/courses');
  const [nc, setNc] = useState<any>(null); const [lesson, setLesson] = useState<any>(null); const [err, setErr] = useState('');
  return <Page title="Academy content" intro="Maintain courses and lessons. Content is general information and should cite approved Australian sources." actions={<button className="btn" onClick={() => setNc({ title: '', summary: '', minutes: 10, stages: [], published: false })}>New course</button>}>
    <div className="card"><table className="stack"><thead><tr><th>Course</th><th className="num">Lessons</th><th>Status</th><th></th></tr></thead><tbody>
      {courses?.map(c => <tr key={c.id}><td data-l="Course"><strong>{c.title}</strong><div className="small muted">{c.summary}</div></td><td data-l="Lessons" className="num">{c.lesson_count}</td><td data-l="Status"><span className={'pill ' + (c.published ? 'good' : '')}>{c.published ? 'Published' : 'Draft'}</span></td>
        <td><div className="row"><button className="btn ghost sm" onClick={() => setLesson({ course: c.id, title: '', body: '' })}>Add lesson</button><button className="btn ghost sm" onClick={async () => { await api('/api/courses/' + c.id, { method: 'PUT', body: { published: !c.published } }); reload(); }}>{c.published ? 'Unpublish' : 'Publish'}</button></div></td></tr>)}
    </tbody></table></div>
    {nc && <Modal title="New course" onClose={() => setNc(null)}>
      <Field label="Title"><input value={nc.title} onChange={e => setNc({ ...nc, title: e.target.value })} /></Field>
      <Field label="Summary"><input value={nc.summary} onChange={e => setNc({ ...nc, summary: e.target.value })} /></Field>
      <Field label="Minutes"><input inputMode="numeric" value={nc.minutes} onChange={e => setNc({ ...nc, minutes: +e.target.value })} /></Field>
      {err && <div className="error">{err}</div>}
      <button className="btn" onClick={async () => { setErr(''); try { await api('/api/courses', { body: nc }); setNc(null); reload(); toast('Course created as a draft'); } catch (e: any) { setErr(e.message); } }}>Create</button>
    </Modal>}
    {lesson && <Modal title="Add lesson" onClose={() => setLesson(null)} wide>
      <Field label="Title"><input value={lesson.title} onChange={e => setLesson({ ...lesson, title: e.target.value })} /></Field>
      <Field label="Content" hint="Separate paragraphs with a blank line"><textarea rows={10} value={lesson.body} onChange={e => setLesson({ ...lesson, body: e.target.value })} /></Field>
      {err && <div className="error">{err}</div>}
      <button className="btn" onClick={async () => { setErr(''); try { await api(`/api/courses/${lesson.course}/lessons`, { body: lesson }); setLesson(null); reload(); toast('Lesson added'); } catch (e: any) { setErr(e.message); } }}>Add</button>
    </Modal>}
  </Page>;
}
