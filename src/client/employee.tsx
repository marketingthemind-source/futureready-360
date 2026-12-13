import React, { useMemo, useState } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar as RBar, LineChart, Line, Legend } from 'recharts';
import { api, isPreview } from './api';
import { useApp } from './App';
import { $, Field, Stat, Seg, Bar, Modal, Page, MoneyInput, SourcePill, Unapproved, DemoPill, FREQS, useApi, useToast, fmtDate, todayIso } from './ui';
import { convert, Frequency, debtPlan, projectGoal, simulateCashflow, superIllustration, PER_YEAR, monthlyTotals } from '../shared/finance';

const C = { forest: '#2C6A51', gold: '#C2A26A', charcoal: '#5E625F', teal: '#4E8FA0', rose: '#B5654F' };
const axisFmt = (v: number) => Math.abs(v) >= 100_000_00 ? `$${Math.round(v / 100_000_00) / 10}m`.replace('/10', '') : Math.abs(v) >= 100000 ? `$${Math.round(v / 100000)}k` : `$${Math.round(v / 100)}`;
const kFmt = (v: number) => Math.abs(v) >= 1e8 ? `$${(v / 1e8).toFixed(1)}m` : Math.abs(v) >= 1e5 ? `$${Math.round(v / 1e5)}k` : `$${Math.round(v / 100)}`;
const tip = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, color: 'var(--ink)' }, formatter: (v: any) => $(v) };

// ================= Onboarding / profile =================
const GOAL_OPTS: [string, string][] = [['emergency', 'Build an emergency fund'], ['home', 'Save for a home deposit'], ['cards', 'Pay off credit cards'], ['mortgage', 'Reduce my mortgage'], ['vehicle', 'Buy a vehicle'], ['holiday', 'Fund a holiday'], ['education', "Children's education"], ['super', 'Increase my super'], ['fewer_hours', 'Reduce my working hours'], ['business', 'Start a business'], ['early_retire', 'Retire early'], ['retire', 'Prepare for retirement']];
const TOPIC_OPTS: [string, string][] = [['payslip', 'Understanding my payslip'], ['budgeting', 'Budgeting'], ['debt', 'Managing debt'], ['first-home', 'Buying a first home'], ['super', 'Superannuation'], ['investing', 'Investing basics'], ['insurance', 'Insurance'], ['retirement', 'Retirement'], ['centrelink', 'Centrelink'], ['estate', 'Estate planning'], ['scams', 'Avoiding scams']];

export function Onboarding() {
  const { me, refresh, go } = useApp();
  const toast = useToast();
  const { data: existing, loading } = useApi<any>('/api/me/profile');
  const [step, setStep] = useState(0);
  const [p, setP] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  if (loading) return <p className="muted">Loading…</p>;
  const d = p ?? existing?.data ?? { pay_frequency: 'fortnightly', income_type: 'gross', employer_super_pct: 12, goals: [], topics: [] };
  const set = (k: string, v: any) => setP({ ...d, [k]: v });
  const toggle = (k: string, v: string) => set(k, (d[k] || []).includes(v) ? d[k].filter((x: string) => x !== v) : [...(d[k] || []), v]);
  const first = !me?.onboarded;
  const steps = ['About you', 'Income', 'Home', 'Savings and debts', 'Super', 'Your future'];
  const save = async () => {
    setBusy(true);
    try { await api('/api/me/profile', { method: 'PUT', body: { data: d, complete: true, seed_records: first } }); toast(first ? 'Your private profile is ready' : 'Profile updated'); await refresh(); go('my-financial-life'); }
    catch (e: any) { toast(e.message); }
    setBusy(false);
  };
  const num = (k: string, label: string, hint?: string) => <Field label={label} hint={hint}><input inputMode="numeric" value={d[k] ?? ''} onChange={e => set(k, e.target.value === '' ? null : +e.target.value)} /></Field>;
  const money = (k: string, label: string, hint?: string) => <Field label={label} hint={hint}><MoneyInput value={d[k]} onChange={v => set(k, v)} /></Field>;
  const sel = (k: string, label: string, opts: [string, string][]) => <Field label={label}><select value={d[k] ?? ''} onChange={e => set(k, e.target.value || null)}><option value="">Prefer not to say</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>;
  return <Page title={first ? 'Set up your private financial profile' : 'My financial profile'} intro={first ? 'About five minutes. Skip anything you like and come back any time.' : 'Update your details whenever things change. Your employer is never involved or notified.'}>
    {first && step === 0 && <div className="notice privacy" style={{ maxWidth: 820 }}>
      <strong>How this information is used.</strong> Your answers set up your dashboard and suggest relevant learning. They are stored in your private record, which only you can read. {me?.employer?.name || 'Your employer'} can't see them, and nothing is shared with an adviser unless you ask for an appointment and approve exactly what is sent. Every question is optional.
    </div>}
    <div className="row" style={{ margin: '12px 0 18px' }}>{steps.map((s, i) => <button key={s} className={'btn sm ' + (i === step ? '' : 'ghost')} onClick={() => setStep(i)}>{i + 1}. {s}</button>)}</div>
    <div className="card" style={{ maxWidth: 820 }}>
      {step === 0 && <div className="grid g2">
        {num('age', 'Age')}
        {sel('relationship', 'Relationship status', [['single', 'Single'], ['partnered', 'Partnered or married'], ['separated', 'Separated or divorced'], ['widowed', 'Widowed']])}
        {sel('employment', 'Employment status', [['full_time', 'Full-time'], ['part_time', 'Part-time'], ['casual', 'Casual'], ['contract', 'Contract']])}
        {num('dependants', 'Dependants', 'Children or others who rely on you financially')}
      </div>}
      {step === 1 && <div className="grid g2">
        {sel('pay_frequency', 'How often are you paid?', [['weekly', 'Weekly'], ['fortnightly', 'Fortnightly'], ['monthly', 'Monthly']])}
        {money('gross_income_cents', 'Gross salary per year', 'Before tax')}
        {money('net_income_cents', 'Take-home pay each pay', 'After tax. This becomes your budget income.')}
        {money('partner_income_cents', 'Other household take-home income each pay', 'For example a partner\'s income, if you manage money together')}
        {money('household_income_cents', 'Total household income per year', 'Optional')}
      </div>}
      {step === 2 && <div className="grid g2">
        {sel('housing', 'Housing', [['renting', 'Renting'], ['mortgage', 'Own with a mortgage'], ['own', 'Own outright'], ['family', 'Living with family'], ['other', 'Other']])}
        {money('housing_cost_cents', 'Rent or mortgage repayment each pay')}
        {money('home_value_cents', 'Estimated home value', 'If you own your home')}
        {money('mortgage_balance_cents', 'Mortgage balance')}
      </div>}
      {step === 3 && <div className="grid g2">
        {money('savings_cents', 'Cash savings', 'Bank accounts and offset accounts')}
        {money('investments_cents', 'Investments', 'Shares, managed funds, investment property equity')}
        {money('other_assets_cents', 'Other assets', 'Vehicles and other valuables, if you want them counted')}
        {money('personal_debt_cents', 'Other personal debts', 'Credit cards, personal loans, buy now pay later. You can add details later.')}
      </div>}
      {step === 4 && <div className="grid g2">
        <Field label="Main super fund name"><input value={d.super_fund ?? ''} onChange={e => set('super_fund', e.target.value)} /></Field>
        {money('super_balance_cents', 'Super balance')}
        {num('employer_super_pct', 'Employer contribution rate (%)')}
        {money('extra_super_annual_cents', 'Extra contributions per year', 'Salary sacrifice or personal contributions')}
        <div className="notice" style={{ gridColumn: '1/-1' }}>Have more than one fund or insurance through super? Add them in My Super Future. We'll never recommend consolidating, switching or cancelling insurance.</div>
      </div>}
      {step === 5 && <div>
        <div className="grid g2">{num('retirement_age', 'When would you like to retire?', 'Age. Private to you.')}
          <Field label={`Financial confidence: ${d.confidence ?? '–'} of 5`} hint="How confident do you feel about money in general?"><input type="range" min={1} max={5} value={d.confidence ?? 3} onChange={e => set('confidence', +e.target.value)} /></Field></div>
        <Field label="Goals you're working towards"><div className="row">{GOAL_OPTS.map(([v, l]) => <label key={v} className="row" style={{ fontWeight: 500, gap: 6, marginRight: 8 }}><input type="checkbox" checked={(d.goals || []).includes(v)} onChange={() => toggle('goals', v)} />{l}</label>)}</div></Field>
        <Field label="Topics you'd like to learn about"><div className="row">{TOPIC_OPTS.map(([v, l]) => <label key={v} className="row" style={{ fontWeight: 500, gap: 6, marginRight: 8 }}><input type="checkbox" checked={(d.topics || []).includes(v)} onChange={() => toggle('topics', v)} />{l}</label>)}</div></Field>
      </div>}
      <div className="row between" style={{ marginTop: 10 }}>
        <button className="btn ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>Back</button>
        <div className="row">
          {step < steps.length - 1 && <button className="btn ghost" onClick={() => setStep(step + 1)}>Skip</button>}
          {step < steps.length - 1 ? <button className="btn" onClick={() => setStep(step + 1)}>Next</button> : <button className="btn" onClick={save} disabled={busy}>{busy ? 'Saving…' : first ? 'Create my dashboard' : 'Save changes'}</button>}
        </div>
      </div>
    </div>
    {!first && <p className="small muted" style={{ marginTop: 12 }}>Changing your profile doesn't overwrite budget lines, debts or super accounts you've already recorded. Update those on their own pages.</p>}
  </Page>;
}

// ================= Dashboard =================
export function Dashboard() {
  const { me } = useApp();
  const { data: s, error } = useApi<any>('/api/me/summary');
  const { data: ann } = useApi<any[]>('/api/me/announcements');
  const [period, setPeriod] = useState<Frequency>('monthly');
  const [chart, setChart] = useState<'networth' | 'savings' | 'debts' | 'super' | 'spending'>('networth');
  if (error) return <p className="error">{error}</p>;
  if (!s) return <p className="muted">Loading your dashboard…</p>;
  const per = (c: number) => convert(c, 'monthly', period);
  const pLabel = { weekly: 'week', fortnightly: 'fortnight', monthly: 'month', quarterly: 'quarter', annually: 'year' }[period];
  const met = s.criteria.filter((c: any) => c.met).length;
  const hist = s.history.map((h: any) => ({ m: fmtDate(h.month, { month: 'short', year: '2-digit' }), networth: +h.assets_cents - +h.liabilities_cents, savings: +h.savings_cents, debts: +h.debt_cents, super: +h.super_cents, spending: +h.spending_cents }));
  const chartColor = { networth: C.forest, savings: C.gold, debts: C.rose, super: C.teal, spending: C.charcoal }[chart];
  const milestones = [
    ...s.goals.filter((g: any) => g.target_date).map((g: any) => ({ d: g.target_date, t: `Goal: ${g.name}` })),
    ...s.items.filter((i: any) => i.next_due && i.kind === 'expense').map((i: any) => ({ d: i.next_due, t: `Due: ${i.label} (${$(i.amount_cents)})` })),
  ].filter(m => m.d >= todayIso()).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 5);
  return <Page title={`Hi ${me?.user?.name?.split(' ')[0]}, here's My Financial Life`}
    intro={<>Last updated {s.lastUpdated ? fmtDate(s.lastUpdated, { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'never'} · all figures are <SourcePill source="manual" /> unless marked otherwise · no accounts are connected</>}
    actions={<Seg label="Show figures per" value={period} onChange={setPeriod} options={[['weekly', 'Weekly'], ['fortnightly', 'Fortnightly'], ['monthly', 'Monthly'], ['annually', 'Annually']]} />}>
    {me?.employer?.welcome_message && <div className="notice" style={{ borderColor: me.employer.brand_color }}>{me.employer.welcome_message}</div>}
    <div className="grid g4">
      <Stat label="Estimated net worth" value={$(s.netWorth)} sub={`${$(s.assets)} assets · ${$(s.liabilities)} liabilities`} tone="gold" />
      <Stat label={`Income per ${pLabel}`} value={$(per(s.monthlyIncome))} sub="Take-home, from your budget" />
      <Stat label={`Planned spending per ${pLabel}`} value={$(per(s.monthlyExpenses))} />
      <Stat label={s.surplus >= 0 ? `Surplus per ${pLabel}` : `Shortfall per ${pLabel}`} value={(s.surplus >= 0 ? '+' : '') + $(per(s.surplus))} tone={s.surplus >= 0 ? 'good' : 'bad'} />
      <Stat label="Emergency savings" value={$(s.emergencyCents)} sub={s.monthlyExpenses ? `About ${s.emergencyMonths} months of planned spending` : undefined} />
      <Stat label="Superannuation" value={$(s.superTotal)} sub={`${s.supers.length} account${s.supers.length === 1 ? '' : 's'}`} />
      <Stat label="Debts" value={$(s.debtTotal)} sub={`${s.debts.length} recorded`} />
      <Stat label="Retirement" value={s.retirementAge ? `Age ${s.retirementAge}` : 'Not set'} sub={s.age && s.retirementAge ? `${Math.max(0, s.retirementAge - s.age)} years away · projections in Phase 2` : 'Projections arrive in Phase 2'} />
    </div>
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', marginTop: 16 }}>
      <div className="card">
        <div className="row between"><h3>Over time</h3><Seg label="Chart" value={chart} onChange={setChart} options={[['networth', 'Net worth'], ['savings', 'Savings'], ['spending', 'Spending'], ['debts', 'Debts'], ['super', 'Super']]} /></div>
        {hist.length > 1 ? <div style={{ height: 260 }}><ResponsiveContainer><AreaChart data={hist} margin={{ left: 0, right: 8, top: 10 }}>
          <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={chartColor} stopOpacity={.35} /><stop offset="1" stopColor={chartColor} stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey="m" tick={{ fontSize: 12, fill: 'var(--muted)' }} /><YAxis tickFormatter={kFmt} tick={{ fontSize: 12, fill: 'var(--muted)' }} width={60} />
          <Tooltip {...tip} /><Area type="monotone" dataKey={chart} stroke={chartColor} strokeWidth={2.5} fill="url(#g1)" animationDuration={700} />
        </AreaChart></ResponsiveContainer></div> : <p className="muted">Your trend builds month by month as you keep your figures up to date.</p>}
        <p className="small muted">History records the figures you entered each month. Estimates only.</p>
      </div>
      <div className="card">
        <div className="row between"><h3>Financial wellbeing progress</h3><span className="pill good">{met} of {s.criteria.length} steps</span></div>
        <p className="small muted">Not a score or a judgement. Each step is a simple, visible check you can see and change.</p>
        {s.criteria.map((c: any) => <div className="check" key={c.key}><span className={'dot ' + (c.met ? 'y' : 'n')}>{c.met ? '✓' : ''}</span><div><strong style={{ fontSize: 15 }}>{c.label}</strong><div className="small muted">{c.how}</div></div></div>)}
      </div>
    </div>
    <div className="grid g3" style={{ marginTop: 16 }}>
      <div className="card"><h3>Savings goals</h3>{s.goals.length ? s.goals.slice(0, 4).map((g: any) => { const pct = g.target_cents ? (g.current_cents / g.target_cents) * 100 : 0; return <div key={g.id} style={{ marginBottom: 12 }}><div className="row between small"><strong>{g.name}</strong><span>{Math.round(pct)}%</span></div><Bar pct={pct} gold /></div>; }) : <p className="muted">No goals yet.</p>}<a href="#goals">Manage goals</a></div>
      <div className="card"><h3>Debts</h3>{s.debts.length ? <table><tbody>{s.debts.map((d: any) => <tr key={d.id}><td>{d.name}</td><td className="num">{$(d.balance_cents)}</td><td className="num muted">{(+d.rate_pct).toFixed(2)}%</td></tr>)}</tbody></table> : <p className="muted">No debts recorded.</p>}<a href="#debts">Compare repayment plans</a></div>
      <div className="card"><h3>Upcoming milestones</h3>{milestones.length ? milestones.map((m, i) => <div key={i} className="row between small" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}><span>{m.t}</span><span className="muted">{fmtDate(m.d, { day: 'numeric', month: 'short' })}</span></div>) : <p className="muted">Nothing coming up.</p>}<a href="#budget">Open budget calendar</a></div>
    </div>
    <div className="grid g2" style={{ marginTop: 16 }}>
      <div className="card"><h3>Where your assets are</h3>
        {[['Cash savings', s.breakdown.cash], ['Investments', s.breakdown.invest], ['Home', s.breakdown.home], ['Super', s.breakdown.super], ['Other', s.breakdown.other]].filter(([, v]) => v > 0).map(([l, v]) =>
          <div key={l as string} style={{ marginBottom: 10 }}><div className="row between small"><span>{l}</span><strong>{$(v as number)}</strong></div><Bar pct={(v as number) / Math.max(1, s.assets) * 100} /></div>)}
        <a href="#profile">Update my profile</a>
      </div>
      <div className="card"><h3>From your employer</h3>
        {ann?.length ? ann.slice(0, 3).map(a => <div key={a.id} style={{ marginBottom: 10 }}><strong>{a.title}</strong>{a.event_date && <span className="pill" style={{ marginLeft: 8 }}>{fmtDate(a.event_date)}</span>}<div className="small muted">{a.body}</div></div>) : <p className="muted">No announcements.</p>}
        {me?.employer?.benefit_info && <div className="notice small">{me.employer.benefit_info}</div>}
      </div>
    </div>
  </Page>;
}

// ================= Budget =================
const EXPENSE_CATS = ['Mortgage or rent', 'Groceries', 'Utilities', 'Transport', 'Vehicle repayments', 'Credit card repayments', 'Insurance premiums', 'Childcare', 'Education expenses', 'Medical expenses', 'Subscriptions', 'Entertainment', 'Holidays', 'Savings contributions', 'Investment contributions', 'Other'];
const INCOME_CATS = ['Salary and wages', 'Additional household income', 'Government payments', 'Other income'];

function ItemModal({ item, onClose, onSaved }: { item: any; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<any>(item);
  const [err, setErr] = useState('');
  const save = async () => { setErr(''); try { await api('/api/me/budget-items' + (f.id ? '/' + f.id : ''), { method: f.id ? 'PUT' : 'POST', body: f }); onSaved(); } catch (e: any) { setErr(e.message); } };
  return <Modal title={f.id ? 'Edit budget line' : f.kind === 'income' ? 'Add income' : 'Add expense'} onClose={onClose}>
    <div className="grid g2">
      <Field label="Description"><input value={f.label || ''} onChange={e => setF({ ...f, label: e.target.value })} /></Field>
      <Field label="Category"><select value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{(f.kind === 'income' ? INCOME_CATS : EXPENSE_CATS).map(c => <option key={c}>{c}</option>)}</select></Field>
      <Field label="Amount"><MoneyInput value={f.amount_cents} onChange={v => setF({ ...f, amount_cents: v ?? 0 })} /></Field>
      <Field label="How often"><select value={f.frequency} onChange={e => setF({ ...f, frequency: e.target.value })}>{FREQS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      <Field label="Next due or paid" hint="Shows on your budget calendar"><input type="date" value={f.next_due?.slice(0, 10) || ''} onChange={e => setF({ ...f, next_due: e.target.value || null })} /></Field>
    </div>
    {err && <div className="error">{err}</div>}
    <div className="row"><button className="btn" onClick={save}>Save</button>{f.id && <button className="btn danger" onClick={async () => { await api('/api/me/budget-items/' + f.id, { method: 'DELETE' }); onSaved(); }}>Delete</button>}</div>
  </Modal>;
}

export function Budget() {
  const toast = useToast();
  const { data: items, reload } = useApi<any[]>('/api/me/budget-items');
  const { data: tx, reload: reloadTx } = useApi<any[]>('/api/me/transactions');
  const [tab, setTab] = useState<'plan' | 'calendar' | 'actual' | 'transactions' | 'simulator'>('plan');
  const [period, setPeriod] = useState<Frequency>('monthly');
  const [edit, setEdit] = useState<any>(null);
  if (!items || !tx) return <p className="muted">Loading…</p>;
  const t = monthlyTotals(items);
  const per = (c: number) => convert(c, 'monthly', period);
  return <Page title="Budget and cash flow" intro="Plan what comes in and goes out, see bills on a calendar and test changes before you make them."
    actions={<><button className="btn secondary" onClick={() => setEdit({ kind: 'income', category: INCOME_CATS[0], frequency: 'fortnightly', amount_cents: 0 })}>Add income</button><button className="btn" onClick={() => setEdit({ kind: 'expense', category: 'Groceries', frequency: 'weekly', amount_cents: 0 })}>Add expense</button></>}>
    <div className="grid g3" style={{ marginBottom: 16 }}>
      <Stat label={`Income per ${period.replace('ly', '').replace('annual', 'year').replace('fortnight', 'fortnight')}`} value={$(per(t.income))} />
      <Stat label="Planned spending" value={$(per(t.expenses))} />
      <Stat label={t.surplus >= 0 ? 'Surplus' : 'Shortfall'} value={(t.surplus >= 0 ? '+' : '') + $(per(t.surplus))} tone={t.surplus >= 0 ? 'good' : 'bad'} />
    </div>
    <div className="tabs"><Seg label="Budget view" value={tab} onChange={setTab} options={[['plan', 'Spending plan'], ['calendar', 'Calendar'], ['actual', 'Budget vs actual'], ['transactions', 'Transactions'], ['simulator', 'Cash flow simulator']]} /></div>
    {tab === 'plan' && <div className="card">
      <div className="row between"><h3>Your spending plan</h3><Seg label="Period" value={period} onChange={setPeriod} options={[['weekly', 'Weekly'], ['fortnightly', 'Fortnightly'], ['monthly', 'Monthly'], ['annually', 'Annually']]} /></div>
      {(['income', 'expense'] as const).map(k => <div key={k} style={{ marginTop: 10 }}>
        <h4>{k === 'income' ? 'Income' : 'Expenses'}</h4>
        <table className="stack"><thead><tr><th>Item</th><th>Category</th><th className="num">Amount</th><th>Frequency</th><th className="num">Per {period.replace('ly', '').replace('annual', 'year')}</th><th></th></tr></thead><tbody>
          {items.filter(i => i.kind === k).map(i => <tr key={i.id}><td data-l="Item">{i.label}</td><td data-l="Category" className="muted">{i.category}</td><td data-l="Amount" className="num">{$(i.amount_cents)}</td><td data-l="Frequency">{i.frequency}</td><td data-l="Converted" className="num"><strong>{$(convert(i.amount_cents, i.frequency, period))}</strong></td><td><button className="btn ghost sm" onClick={() => setEdit(i)}>Edit</button></td></tr>)}
        </tbody></table>
      </div>)}
      <p className="small muted">Irregular bills such as annual insurance or quarterly utilities are spread across each period so you can set money aside ahead of time.</p>
    </div>}
    {tab === 'calendar' && <BudgetCalendar items={items} />}
    {tab === 'actual' && <BudgetVsActual items={items} tx={tx} />}
    {tab === 'transactions' && <Transactions tx={tx} reload={reloadTx} toast={toast} />}
    {tab === 'simulator' && <Simulator income={t.income} expenses={t.expenses} />}
    {edit && <ItemModal item={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); toast('Budget updated'); }} />}
  </Page>;
}

function BudgetCalendar({ items }: { items: any[] }) {
  const [offset, setOffset] = useState(0);
  const now = new Date(); const base = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const days = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const lead = (base.getDay() + 6) % 7;
  const step: Record<string, number> = { weekly: 7, fortnightly: 14 };
  const events: Record<number, { t: string; c: string }[]> = {};
  for (const i of items) {
    if (!i.next_due) continue;
    const start = new Date(i.next_due.slice(0, 10) + 'T00:00:00');
    const add = (d: Date) => { if (d.getFullYear() === base.getFullYear() && d.getMonth() === base.getMonth()) (events[d.getDate()] ||= []).push({ t: `${i.label} ${$(i.amount_cents)}`, c: i.kind === 'income' ? 'in' : /Savings|Investment/.test(i.category) ? 'save' : 'out' }); };
    if (step[i.frequency]) { const d = new Date(start); while (d > base) d.setDate(d.getDate() - step[i.frequency]); for (let k = 0; k < 10; k++) { add(new Date(d)); d.setDate(d.getDate() + step[i.frequency]); } }
    else { const months = { monthly: 1, quarterly: 3, annually: 12 }[i.frequency as 'monthly'] || 1; for (let k = -12; k <= 24; k += months) add(new Date(start.getFullYear(), start.getMonth() + k, start.getDate())); }
  }
  return <div className="card">
    <div className="row between"><h3>{base.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' })}</h3><div className="row"><button className="btn ghost sm" onClick={() => setOffset(offset - 1)}>Previous</button><button className="btn ghost sm" onClick={() => setOffset(0)}>Today</button><button className="btn ghost sm" onClick={() => setOffset(offset + 1)}>Next</button></div></div>
    <div className="row small" style={{ margin: '6px 0 10px' }}><span className="cal"><span className="ev in" style={{ display: 'inline' }}>Paydays</span></span><span className="cal"><span className="ev out" style={{ display: 'inline' }}>Bills</span></span><span className="cal"><span className="ev save" style={{ display: 'inline' }}>Savings</span></span></div>
    <div className="cal">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d} className="small muted" style={{ textAlign: 'center', fontWeight: 700 }}>{d}</div>)}
      {Array.from({ length: lead }, (_, i) => <div key={'l' + i} />)}
      {Array.from({ length: days }, (_, i) => i + 1).map(d => <div key={d} className={'d' + (offset === 0 && d === now.getDate() ? ' today' : '')}><div className="n">{d}</div>{(events[d] || []).slice(0, 3).map((e, k) => <span key={k} className={'ev ' + e.c} title={e.t}>{e.t}</span>)}{(events[d]?.length || 0) > 3 && <span className="muted">+{events[d].length - 3}</span>}</div>)}
    </div>
    <p className="small muted">Add a "next due" date to a budget line to place it on the calendar. Recurring items repeat automatically.</p>
  </div>;
}

function BudgetVsActual({ items, tx }: { items: any[]; tx: any[] }) {
  const now = new Date(); const ms = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const cats = Array.from(new Set(items.filter(i => i.kind === 'expense').map(i => i.category)));
  const rows = cats.map(c => ({ c, budget: items.filter(i => i.kind === 'expense' && i.category === c).reduce((s, i) => s + convert(i.amount_cents, i.frequency, 'monthly'), 0), actual: tx.filter(t => t.category === c && t.amount_cents < 0 && String(t.date).slice(0, 7) === ms).reduce((s, t) => s - t.amount_cents, 0) }));
  const dayFrac = now.getDate() / new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return <div className="card">
    <h3>This month: budget vs actual</h3>
    <p className="small muted">Actual spending comes from transactions you've entered or imported. {Math.round(dayFrac * 100)}% of the month has passed.</p>
    <div style={{ height: Math.max(220, rows.length * 34) }}><ResponsiveContainer><BarChart data={rows} layout="vertical" margin={{ left: 10, right: 16 }}>
      <CartesianGrid stroke="var(--line)" horizontal={false} /><XAxis type="number" tickFormatter={kFmt} tick={{ fontSize: 12, fill: 'var(--muted)' }} /><YAxis type="category" dataKey="c" width={150} tick={{ fontSize: 12, fill: 'var(--ink)' }} />
      <Tooltip {...tip} /><Legend /><RBar dataKey="budget" name="Monthly budget" fill={C.gold} radius={[0, 4, 4, 0]} /><RBar dataKey="actual" name="Spent so far" fill={C.forest} radius={[0, 4, 4, 0]} />
    </BarChart></ResponsiveContainer></div>
  </div>;
}

function Transactions({ tx, reload, toast }: { tx: any[]; reload: () => void; toast: (m: string) => void }) {
  const [f, setF] = useState<any>({ date: todayIso(), description: '', category: 'Groceries', amount: '', dir: 'out' });
  const [csv, setCsv] = useState<string | null>(null); const [err, setErr] = useState('');
  const add = async () => { setErr(''); try { const cents = Math.round(parseFloat(f.amount) * 100); if (!cents) throw new Error('Enter an amount'); await api('/api/me/transactions', { body: { date: f.date, description: f.description || f.category, category: f.category, amount_cents: f.dir === 'out' ? -Math.abs(cents) : Math.abs(cents) } }); setF({ ...f, description: '', amount: '' }); reload(); toast('Transaction added'); } catch (e: any) { setErr(e.message); } };
  const importCsv = async () => { setErr(''); try { const r = await api('/api/me/transactions/import', { body: { csv } }); setCsv(null); reload(); toast(`Imported ${r.imported} transactions`); } catch (e: any) { setErr(e.message); } };
  return <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,360px),1fr))' }}>
    <div className="card">
      <h3>Add a transaction</h3>
      <div className="grid g2">
        <Field label="Date"><input type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Type"><Seg label="Type" value={f.dir} onChange={v => setF({ ...f, dir: v, category: v === 'in' ? INCOME_CATS[0] : 'Groceries' })} options={[['out', 'Money out'], ['in', 'Money in']]} /></Field>
        <Field label="Description"><input value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Category"><select value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{(f.dir === 'in' ? INCOME_CATS : EXPENSE_CATS).map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Amount ($)"><input inputMode="decimal" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></Field>
      </div>
      <button className="btn" onClick={add}>Add</button>
      <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '20px 0' }} />
      <h3>Import a CSV</h3>
      <p className="small muted">Export transactions from your bank's website and import them here. Columns: date, description, amount (negative for spending), and optionally category. Dates as DD/MM/YYYY or YYYY-MM-DD. We never ask for your banking password.</p>
      <input type="file" accept=".csv,text/csv" onChange={async e => { const file = e.target.files?.[0]; if (file) setCsv(await file.text()); }} />
      {csv !== null && <div style={{ marginTop: 8 }}><p className="small">{csv.split('\n').filter(Boolean).length} lines ready to import.</p><button className="btn" onClick={importCsv}>Import</button></div>}
      {err && <div className="error">{err}</div>}
    </div>
    <div className="card"><h3>Recent transactions</h3>
      <div style={{ maxHeight: 520, overflow: 'auto' }}><table className="stack"><thead><tr><th>Date</th><th>Description</th><th className="num">Amount</th><th></th></tr></thead><tbody>
        {tx.slice(0, 150).map(t => <tr key={t.id}><td data-l="Date">{fmtDate(t.date, { day: 'numeric', month: 'short' })}</td><td data-l="Description">{t.description}<div className="small muted">{t.category}{t.source === 'csv' ? ' · imported' : ''}</div></td><td data-l="Amount" className="num" style={{ color: t.amount_cents > 0 ? 'var(--good)' : undefined }}>{$(t.amount_cents, true)}</td>
          <td><button className="btn ghost sm" aria-label="Delete transaction" onClick={async () => { await api('/api/me/transactions/' + t.id, { method: 'DELETE' }); reload(); }}>Delete</button></td></tr>)}
      </tbody></table></div>
    </div>
  </div>;
}

function Simulator({ income, expenses }: { income: number; expenses: number }) {
  const [days, setDays] = useState(5); const [inc, setInc] = useState(0); const [exp, setExp] = useState(0);
  const r = simulateCashflow({ income, expenses }, { hoursRatio: days / 5, incomeChangePct: inc, expenseChangePct: exp });
  const data = [{ n: 'Today', income, expenses, surplus: income - expenses }, { n: 'Scenario', ...r }];
  return <div className="card">
    <h3>Cash flow simulator</h3>
    <p className="small muted">See how changes to your working days, income or spending could affect your monthly cash flow. Simple illustration: working-day changes scale your take-home pay proportionally. Tax, super and leave effects are not modelled.</p>
    <div className="grid g3">
      <Field label={`Working days per week: ${days}`}><input type="range" min={1} max={5} value={days} onChange={e => setDays(+e.target.value)} /></Field>
      <Field label={`Income change: ${inc > 0 ? '+' : ''}${inc}%`}><input type="range" min={-50} max={50} value={inc} onChange={e => setInc(+e.target.value)} /></Field>
      <Field label={`Spending change: ${exp > 0 ? '+' : ''}${exp}%`}><input type="range" min={-50} max={50} value={exp} onChange={e => setExp(+e.target.value)} /></Field>
    </div>
    <div className="grid g3"><Stat label="Scenario income / month" value={$(r.income)} /><Stat label="Scenario spending / month" value={$(r.expenses)} /><Stat label={r.surplus >= 0 ? 'Surplus / month' : 'Shortfall / month'} value={(r.surplus >= 0 ? '+' : '') + $(r.surplus)} tone={r.surplus >= 0 ? 'good' : 'bad'} sub={`${r.surplus - (income - expenses) >= 0 ? '+' : ''}${$(r.surplus - (income - expenses))} vs today`} /></div>
    <div style={{ height: 240, marginTop: 12 }}><ResponsiveContainer><BarChart data={data}><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey="n" tick={{ fill: 'var(--muted)' }} /><YAxis tickFormatter={kFmt} tick={{ fontSize: 12, fill: 'var(--muted)' }} width={60} /><Tooltip {...tip} /><Legend />
      <RBar dataKey="income" name="Income" fill={C.forest} radius={[4, 4, 0, 0]} /><RBar dataKey="expenses" name="Spending" fill={C.gold} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
    {days < 5 && <div className="notice">Being able to afford fewer days is a separate question from whether your employer approves a flexible working arrangement. Your scenarios are never shared with your employer.</div>}
  </div>;
}

// ================= Goals =================
const GOAL_KINDS = GOAL_OPTS;
function GoalModal({ goal, onClose, onSaved }: { goal: any; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<any>(goal); const [err, setErr] = useState('');
  const save = async () => { setErr(''); try { await api('/api/me/goals' + (f.id ? '/' + f.id : ''), { method: f.id ? 'PUT' : 'POST', body: { ...f, target_date: f.target_date?.slice?.(0, 10) || null } }); onSaved(); } catch (e: any) { setErr(e.message); } };
  return <Modal title={f.id ? 'Edit goal' : 'New goal'} onClose={onClose}>
    <div className="grid g2">
      <Field label="Type of goal"><select value={f.kind} onChange={e => setF({ ...f, kind: e.target.value, name: f.name || GOAL_KINDS.find(g => g[0] === e.target.value)?.[1] })}>{GOAL_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}<option value="other">Something else</option></select></Field>
      <Field label="Name"><input value={f.name || ''} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Target amount"><MoneyInput value={f.target_cents} onChange={v => setF({ ...f, target_cents: v ?? 0 })} /></Field>
      <Field label="Saved so far"><MoneyInput value={f.current_cents} onChange={v => setF({ ...f, current_cents: v ?? 0 })} /></Field>
      <Field label="Target date"><input type="date" value={f.target_date?.slice?.(0, 10) || ''} onChange={e => setF({ ...f, target_date: e.target.value })} /></Field>
      <Field label="Regular contribution"><MoneyInput value={f.contribution_cents} onChange={v => setF({ ...f, contribution_cents: v ?? 0 })} /></Field>
      <Field label="Contribution frequency"><select value={f.contribution_frequency} onChange={e => setF({ ...f, contribution_frequency: e.target.value })}>{FREQS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      <Field label="Priority"><select value={f.priority} onChange={e => setF({ ...f, priority: +e.target.value })}><option value={1}>High</option><option value={2}>Medium</option><option value={3}>Low</option></select></Field>
    </div>
    {err && <div className="error">{err}</div>}
    <div className="row"><button className="btn" onClick={save}>Save goal</button>{f.id && <button className="btn danger" onClick={async () => { await api('/api/me/goals/' + f.id, { method: 'DELETE' }); onSaved(); }}>Delete</button>}</div>
  </Modal>;
}

export function Goals() {
  const toast = useToast();
  const { data: goals, reload } = useApi<any[]>('/api/me/goals');
  const { data: s } = useApi<any>('/api/me/summary');
  const [edit, setEdit] = useState<any>(null);
  const [model, setModel] = useState<string | null>(null);
  if (!goals) return <p className="muted">Loading…</p>;
  return <Page title="My Future Goals" intro="Set goals, see when you'll get there and explore what changes would help." actions={<button className="btn" onClick={() => setEdit({ kind: 'emergency', name: 'Emergency fund', target_cents: 500000, current_cents: 0, contribution_cents: 5000, contribution_frequency: 'fortnightly', priority: 2 })}>New goal</button>}>
    {s && s.surplus < 0 && <div className="notice warn">Your planned spending is higher than your income right now. Cover essentials first. It's fine for goals to wait or go slower.</div>}
    <div className="grid g2">{goals.map(g => {
      const pr = projectGoal(g.target_cents, g.current_cents, g.contribution_cents, g.contribution_frequency, g.target_date?.slice(0, 10) || null);
      const late = g.target_date && pr.completionDate && pr.completionDate > g.target_date.slice(0, 10);
      const milestone = pr.progressPct >= 100 ? 'Goal reached. Well done.' : pr.progressPct >= 75 ? 'Three quarters of the way there.' : pr.progressPct >= 50 ? 'Halfway there.' : pr.progressPct >= 25 ? 'A quarter of the way.' : null;
      return <div className="card" key={g.id}>
        <div className="row between"><h3 style={{ margin: 0 }}>{g.name}</h3><span className="pill">{['', 'High', 'Medium', 'Low'][g.priority]} priority</span></div>
        <div className="row between" style={{ margin: '10px 0 6px' }}><strong style={{ fontSize: 22 }}>{$(g.current_cents)}</strong><span className="muted">of {$(g.target_cents)}</span></div>
        <Bar pct={pr.progressPct} gold />
        {milestone && <p className="small gold" style={{ fontWeight: 700, marginTop: 8 }}>{milestone}</p>}
        <table style={{ marginTop: 8 }}><tbody>
          <tr><td className="muted">Contribution</td><td className="num">{$(g.contribution_cents)} {g.contribution_frequency}</td></tr>
          <tr><td className="muted">Target date</td><td className="num">{fmtDate(g.target_date)}</td></tr>
          <tr><td className="muted">Estimated completion</td><td className="num" style={{ color: late ? 'var(--warn)' : undefined }}>{pr.monthsToGoal === 0 ? 'Reached' : pr.completionDate ? fmtDate(pr.completionDate, { month: 'long', year: 'numeric' }) : 'Add a contribution'}</td></tr>
          {pr.requiredMonthlyForDate != null && pr.monthsToGoal !== 0 && <tr><td className="muted">Needed to hit target date</td><td className="num">{$(pr.requiredMonthlyForDate)} / month</td></tr>}
        </tbody></table>
        <div className="row" style={{ marginTop: 10 }}><button className="btn ghost sm" onClick={() => setEdit(g)}>Edit</button><button className="btn secondary sm" onClick={() => setModel(model === g.id ? null : g.id)}>{model === g.id ? 'Hide modelling' : 'Explore scenarios'}</button></div>
        {model === g.id && <GoalModel g={g} />}
      </div>;
    })}</div>
    {!goals.length && <div className="card"><p>No goals yet. Start with something small, like a starter emergency fund.</p></div>}
    <p className="small muted" style={{ marginTop: 12 }}>Projections assume regular contributions and no interest or investment returns. They are estimates, not guarantees.</p>
    {edit && <GoalModal goal={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); toast('Goal saved'); }} />}
  </Page>;
}

function GoalModel({ g }: { g: any }) {
  const baseMonthly = convert(g.contribution_cents, g.contribution_frequency, 'monthly');
  const [monthly, setMonthly] = useState(Math.max(1000, baseMonthly));
  const maxM = Math.max(50000, baseMonthly * 3);
  const options = [0.5, 1, 1.5, 2].map(m => Math.round(monthly * m));
  const data = Array.from({ length: 37 }, (_, i) => { const row: any = { m: i }; options.forEach((o, k) => row['o' + k] = Math.min(g.target_cents, g.current_cents + o * i)); return row; });
  const pr = projectGoal(g.target_cents, g.current_cents, monthly, 'monthly', null);
  return <div style={{ marginTop: 14, borderTop: '1px solid var(--line)', paddingTop: 14 }}>
    <Field label={`If I save ${$(monthly)} a month`}><input type="range" min={1000} max={maxM} step={1000} value={monthly} onChange={e => setMonthly(+e.target.value)} /></Field>
    <p>I'd reach {$(g.target_cents)} {pr.monthsToGoal === 0 ? 'already' : pr.completionDate ? <>by <strong>{fmtDate(pr.completionDate, { month: 'long', year: 'numeric' })}</strong> ({pr.monthsToGoal} months)</> : 'never'}.</p>
    <div style={{ height: 200 }}><ResponsiveContainer><LineChart data={data}><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey="m" tick={{ fontSize: 11, fill: 'var(--muted)' }} label={{ value: 'months', position: 'insideBottomRight', offset: -2, fontSize: 11, fill: 'var(--muted)' }} /><YAxis tickFormatter={kFmt} width={56} tick={{ fontSize: 11, fill: 'var(--muted)' }} /><Tooltip {...tip} />
      {options.map((o, k) => <Line key={k} dataKey={'o' + k} name={`${$(o)}/mo`} stroke={[C.charcoal, C.forest, C.gold, C.teal][k]} strokeWidth={k === 1 ? 3 : 1.5} dot={false} />)}<Legend /></LineChart></ResponsiveContainer></div>
  </div>;
}

// ================= Debts =================
const DEBT_KINDS: [string, string][] = [['mortgage', 'Mortgage'], ['car_loan', 'Car loan'], ['personal_loan', 'Personal loan'], ['credit_card', 'Credit card'], ['bnpl', 'Buy now, pay later'], ['other', 'Other']];
function DebtModal({ debt, onClose, onSaved }: { debt: any; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<any>(debt); const [err, setErr] = useState('');
  const save = async () => { setErr(''); try { await api('/api/me/debts' + (f.id ? '/' + f.id : ''), { method: f.id ? 'PUT' : 'POST', body: { ...f, rate_pct: +f.rate_pct } }); onSaved(); } catch (e: any) { setErr(e.message); } };
  return <Modal title={f.id ? 'Edit debt' : 'Add a debt'} onClose={onClose}>
    <div className="grid g2">
      <Field label="Type"><select value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })}>{DEBT_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      <Field label="Name"><input value={f.name || ''} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Balance owing"><MoneyInput value={f.balance_cents} onChange={v => setF({ ...f, balance_cents: v ?? 0 })} /></Field>
      <Field label="Interest rate (% per year)"><input inputMode="decimal" value={f.rate_pct} onChange={e => setF({ ...f, rate_pct: e.target.value })} /></Field>
      <Field label="Minimum monthly repayment"><MoneyInput value={f.min_repayment_cents} onChange={v => setF({ ...f, min_repayment_cents: v ?? 0 })} /></Field>
    </div>
    {err && <div className="error">{err}</div>}
    <div className="row"><button className="btn" onClick={save}>Save</button>{f.id && <button className="btn danger" onClick={async () => { await api('/api/me/debts/' + f.id, { method: 'DELETE' }); onSaved(); }}>Delete</button>}</div>
  </Modal>;
}

export function Debts() {
  const toast = useToast();
  const { data: debts, reload } = useApi<any[]>('/api/me/debts');
  const [edit, setEdit] = useState<any>(null);
  const [extra, setExtra] = useState(20000);
  const [includeMortgage, setIncludeMortgage] = useState(false);
  const input = useMemo(() => (debts || []).filter(d => includeMortgage || d.kind !== 'mortgage').map(d => ({ id: d.id, name: d.name, balance: d.balance_cents, ratePct: +d.rate_pct, minMonthly: d.min_repayment_cents })), [debts, includeMortgage]);
  if (!debts) return <p className="muted">Loading…</p>;
  const plans = { minimum: debtPlan(input, extra, 'minimum'), snowball: debtPlan(input, extra, 'snowball'), avalanche: debtPlan(input, extra, 'avalanche') };
  const len = Math.max(plans.snowball.timeline.length, plans.avalanche.timeline.length, Math.min(plans.minimum.timeline.length, 360));
  const series = Array.from({ length: len }, (_, i) => ({ m: i, minimum: plans.minimum.timeline[i]?.balance ?? 0, snowball: plans.snowball.timeline[i]?.balance ?? 0, avalanche: plans.avalanche.timeline[i]?.balance ?? 0 })).filter((_, i) => i % Math.ceil(len / 120) === 0);
  const freeDate = (m: number) => { const d = new Date(); d.setMonth(d.getMonth() + m); return d.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' }); };
  const hasHid = debts.some(d => +d.rate_pct >= 15);
  return <Page title="Debt reduction centre" intro="See every debt in one place and compare ways to pay them down." actions={<button className="btn" onClick={() => setEdit({ kind: 'credit_card', name: '', balance_cents: 0, rate_pct: 0, min_repayment_cents: 0 })}>Add a debt</button>}>
    <div className="card">
      <table className="stack"><thead><tr><th>Debt</th><th className="num">Balance</th><th className="num">Rate</th><th className="num">Min. monthly</th><th className="num">Interest this month (est.)</th><th></th></tr></thead><tbody>
        {debts.map(d => <tr key={d.id}><td data-l="Debt"><strong>{d.name}</strong><div className="small muted">{DEBT_KINDS.find(k => k[0] === d.kind)?.[1]} · <SourcePill source={d.source} /></div></td><td data-l="Balance" className="num">{$(d.balance_cents)}</td><td data-l="Rate" className="num">{(+d.rate_pct).toFixed(2)}%</td><td data-l="Minimum" className="num">{$(d.min_repayment_cents)}</td><td data-l="Interest" className="num">{$(Math.round(d.balance_cents * d.rate_pct / 100 / 12))}</td><td><button className="btn ghost sm" onClick={() => setEdit(d)}>Edit</button></td></tr>)}
        {!debts.length && <tr><td colSpan={6} className="muted">No debts recorded. That's great, or add any you have to compare plans.</td></tr>}
      </tbody></table>
    </div>
    {debts.length > 0 && <div className="card" style={{ marginTop: 16 }}>
      <div className="row between"><h3>Compare repayment strategies</h3><span className="pill">Estimates</span></div>
      <div className="grid g2">
        <Field label={`Extra repayment each month: ${$(extra)}`} hint="On top of your minimum repayments"><input type="range" min={0} max={200000} step={2500} value={extra} onChange={e => setExtra(+e.target.value)} /></Field>
        {debts.some(d => d.kind === 'mortgage') && <label className="row" style={{ fontWeight: 500 }}><input type="checkbox" checked={includeMortgage} onChange={e => setIncludeMortgage(e.target.checked)} /> Include my mortgage</label>}
      </div>
      <div className="grid g3">
        {(['minimum', 'snowball', 'avalanche'] as const).map(k => { const p = plans[k]; return <div key={k} className={'card flat' + (k === 'avalanche' ? ' tint' : '')}>
          <h4>{k === 'minimum' ? 'Minimum repayments only' : k === 'snowball' ? 'Snowball: smallest balance first' : 'Avalanche: highest rate first'}</h4>
          {p.feasible ? <><div className="stat"><div className="l">Debt-free</div><div className="v" style={{ fontSize: 22 }}>{freeDate(p.months)}</div></div>
            <div className="small">Total interest: <strong>{$(p.totalInterest)}</strong></div>
            {k !== 'minimum' && plans.minimum.feasible && <div className="small ok">Saves {$(plans.minimum.totalInterest - p.totalInterest)} and {plans.minimum.months - p.months} months vs minimums</div>}
            {k !== 'minimum' && <div className="small muted" style={{ marginTop: 6 }}>Order: {p.payoffOrder.map(o => o.name).join(' → ')}</div>}</>
            : <p className="error small">At these repayments the balance does not clear within 50 years. Minimum repayments may not cover interest.</p>}
        </div>; })}
      </div>
      <div style={{ height: 260, marginTop: 12 }}><ResponsiveContainer><LineChart data={series}><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey="m" tick={{ fontSize: 12, fill: 'var(--muted)' }} label={{ value: 'months', position: 'insideBottomRight', offset: -2, fontSize: 11, fill: 'var(--muted)' }} /><YAxis tickFormatter={kFmt} width={60} tick={{ fontSize: 12, fill: 'var(--muted)' }} /><Tooltip {...tip} /><Legend />
        <Line dataKey="minimum" name="Minimums" stroke={C.charcoal} dot={false} strokeDasharray="4 4" /><Line dataKey="snowball" name="Snowball" stroke={C.gold} dot={false} strokeWidth={2} /><Line dataKey="avalanche" name="Avalanche" stroke={C.forest} dot={false} strokeWidth={2.5} /></LineChart></ResponsiveContainer></div>
      <p className="small muted">Results depend on the loan terms, fees and assumptions you provide. Interest is calculated monthly on the balance; fees, rate changes, promotional rates and buy now pay later late fees are not included. This is general information, not a recommendation.</p>
    </div>}
    <div className={'notice' + (hasHid ? ' warn' : '')} style={{ marginTop: 16 }}>
      <strong>Finding repayments hard?</strong> Talk to your lender early about hardship options. Free, independent and confidential financial counselling is available from the National Debt Helpline on 1800 007 007 or at <a href="https://ndh.org.au" target="_blank" rel="noreferrer">ndh.org.au</a>. Nothing you enter here is shared with your employer or used to offer you products.
    </div>
    {edit && <DebtModal debt={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); toast('Debt saved'); }} />}
  </Page>;
}

// ================= Super =================
const SUPER_TOPICS: [string, string][] = [
  ['Superannuation Guarantee', 'Employers must pay a minimum percentage of ordinary time earnings into super for most employees. See the current rate and its effective date in the reference table.'],
  ['Concessional and non-concessional contributions', 'Concessional contributions are made before tax (employer, salary sacrifice, personal contributions you claim a deduction for) and are generally taxed at 15% in the fund. Non-concessional contributions come from after-tax money. Each has an annual cap.'],
  ['Salary sacrifice', 'An arrangement with your employer to pay part of your pre-tax salary into super. It counts towards your concessional cap.'],
  ['Contribution caps', 'Limits on how much you can contribute each year before extra tax applies. Caps are indexed and change over time.'],
  ['Carry-forward contributions', 'If your total super balance is below a threshold, you may be able to use unused concessional cap amounts from up to five previous years.'],
  ['Bring-forward arrangements', 'Eligible people may bring forward up to two future years of non-concessional caps, subject to total super balance limits.'],
  ['Downsizer contributions', 'People over a minimum age who sell a qualifying home may be able to contribute part of the proceeds to super outside the usual caps.'],
  ['Contribution splitting', 'Some funds let you split concessional contributions with a spouse.'],
  ['Preservation age and conditions of release', 'Super is generally preserved until you reach preservation age and meet a condition of release such as retirement.'],
  ['Tax treatment', 'Contributions, investment earnings and withdrawals are taxed differently depending on the type and your age.'],
  ['Insurance inside super', 'Many funds include default life, TPD and income protection cover, paid from your balance. Check before you change funds.'],
  ['Beneficiary nominations', 'Tell your fund who should receive your super if you die. Some nominations are binding, others are not. Your will does not automatically cover super.'],
];
function SuperModal({ acc, onClose, onSaved }: { acc: any; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<any>(acc); const [err, setErr] = useState('');
  const save = async () => { setErr(''); try { await api('/api/me/super-accounts' + (f.id ? '/' + f.id : ''), { method: f.id ? 'PUT' : 'POST', body: { ...f, employer_contrib_pct: +f.employer_contrib_pct, investment_fee_pct: +f.investment_fee_pct } }); onSaved(); } catch (e: any) { setErr(e.message); } };
  const m = (k: string, l: string, h?: string) => <Field label={l} hint={h}><MoneyInput value={f[k]} onChange={v => setF({ ...f, [k]: v ?? 0 })} /></Field>;
  return <Modal title={f.id ? 'Edit super account' : 'Add a super account'} onClose={onClose} wide>
    <div className="grid g3">
      <Field label="Fund name"><input value={f.fund_name || ''} onChange={e => setF({ ...f, fund_name: e.target.value })} /></Field>
      {m('balance_cents', 'Current balance')}
      <Field label="Employer contribution rate (%)"><input inputMode="decimal" value={f.employer_contrib_pct} onChange={e => setF({ ...f, employer_contrib_pct: e.target.value })} /></Field>
      {m('salary_sacrifice_annual_cents', 'Salary sacrifice per year')}
      {m('personal_contrib_annual_cents', 'Personal contributions per year')}
      <Field label="Investment option"><input value={f.investment_option || ''} onChange={e => setF({ ...f, investment_option: e.target.value })} placeholder="e.g. Balanced" /></Field>
      {m('admin_fee_annual_cents', 'Administration fees per year')}
      <Field label="Investment fees (% per year)"><input inputMode="decimal" value={f.investment_fee_pct} onChange={e => setF({ ...f, investment_fee_pct: e.target.value })} /></Field>
      {m('insurance_premium_annual_cents', 'Insurance premiums per year', 'Deducted from your super')}
      <Field label="Beneficiary nomination"><select value={f.beneficiary_status} onChange={e => setF({ ...f, beneficiary_status: e.target.value })}><option value="unknown">Not sure</option><option value="none">None made</option><option value="non_binding">Non-binding</option><option value="binding">Binding</option><option value="reversionary">Reversionary (pension)</option></select></Field>
    </div>
    {err && <div className="error">{err}</div>}
    <div className="row"><button className="btn" onClick={save}>Save</button>{f.id && <button className="btn danger" onClick={async () => { await api('/api/me/super-accounts/' + f.id, { method: 'DELETE' }); onSaved(); }}>Delete</button>}</div>
  </Modal>;
}

export function Super() {
  const toast = useToast();
  const { data: accs, reload } = useApi<any[]>('/api/me/super-accounts');
  const { data: params } = useApi<any[]>('/api/reg-params');
  const { data: prof } = useApi<any>('/api/me/profile');
  const [edit, setEdit] = useState<any>(null);
  const [ss, setSs] = useState(0); const [ret, setRet] = useState(6);
  if (!accs) return <p className="muted">Loading…</p>;
  const total = accs.reduce((s, a) => s + a.balance_cents, 0);
  const fees = accs.reduce((s, a) => s + a.admin_fee_annual_cents + Math.round(a.balance_cents * a.investment_fee_pct / 100), 0);
  const ins = accs.reduce((s, a) => s + a.insurance_premium_annual_cents, 0);
  const salary = prof?.data?.gross_income_cents || 8000000;
  const age = prof?.data?.age || 40; const years = Math.max(1, Math.min(40, (prof?.data?.retirement_age || 67) - age));
  const sg = +(params?.find(p => p.key === 'sg_rate')?.value || 12);
  const base = superIllustration({ balance: total, annualSalary: salary, sgPct: sg, salarySacrificeAnnual: accs.reduce((s, a) => s + a.salary_sacrifice_annual_cents, 0), years, netReturnPct: ret, annualFees: fees });
  const more = superIllustration({ balance: total, annualSalary: salary, sgPct: sg, salarySacrificeAnnual: accs.reduce((s, a) => s + a.salary_sacrifice_annual_cents, 0) + ss, years, netReturnPct: ret, annualFees: fees });
  const data = base.map((b, i) => ({ y: age + b.year, current: b.balance, extra: more[i].balance }));
  const latest = Object.values((params || []).reduce((m: any, p: any) => { if (!m[p.key] || m[p.key].version < p.version) m[p.key] = p; return m; }, {})) as any[];
  return <Page title="My Super Future" intro="Keep track of your super, understand how it works and explore general scenarios." actions={<button className="btn" onClick={() => setEdit({ fund_name: '', balance_cents: 0, employer_contrib_pct: sg, personal_contrib_annual_cents: 0, salary_sacrifice_annual_cents: 0, investment_option: '', admin_fee_annual_cents: 0, investment_fee_pct: 0, insurance_premium_annual_cents: 0, beneficiary_status: 'unknown' })}>Add a super account</button>}>
    <div className="grid g4"><Stat label="Total super" value={$(total)} /><Stat label="Accounts" value={accs.length} /><Stat label="Estimated fees per year" value={$(fees)} /><Stat label="Insurance premiums per year" value={$(ins)} /></div>
    <div className="grid g2" style={{ marginTop: 16 }}>{accs.map(a => <div className="card" key={a.id}>
      <div className="row between"><h3 style={{ margin: 0 }}>{a.fund_name}</h3><SourcePill source={a.source} /></div>
      <div style={{ fontSize: 26, fontWeight: 800, margin: '6px 0' }}>{$(a.balance_cents)}</div>
      <table><tbody>
        <tr><td className="muted">Employer contributions</td><td className="num">{(+a.employer_contrib_pct).toFixed(1)}% of salary</td></tr>
        <tr><td className="muted">Salary sacrifice</td><td className="num">{$(a.salary_sacrifice_annual_cents)} / yr</td></tr>
        <tr><td className="muted">Personal contributions</td><td className="num">{$(a.personal_contrib_annual_cents)} / yr</td></tr>
        <tr><td className="muted">Investment option</td><td className="num">{a.investment_option || '–'}</td></tr>
        <tr><td className="muted">Fees</td><td className="num">{$(a.admin_fee_annual_cents)} + {(+a.investment_fee_pct).toFixed(2)}% p.a.</td></tr>
        <tr><td className="muted">Insurance premiums</td><td className="num">{$(a.insurance_premium_annual_cents)} / yr</td></tr>
        <tr><td className="muted">Beneficiary nomination</td><td className="num">{{ unknown: 'Not sure', none: 'None', non_binding: 'Non-binding', binding: 'Binding', reversionary: 'Reversionary' }[a.beneficiary_status as 'none']}</td></tr>
      </tbody></table>
      <button className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => setEdit(a)}>Edit</button>
    </div>)}</div>
    {accs.length > 1 && <div className="notice">You have more than one super account. Whether to combine them depends on fees, insurance cover and other factors. Check what insurance you'd lose before making any change, and consider talking to your fund or a licensed adviser. We don't recommend consolidating or switching.</div>}
    <div className="card" style={{ marginTop: 16 }}>
      <div className="row between"><h3>Explore a generic contribution scenario</h3><Unapproved /></div>
      <p className="small muted">A simple illustration of how extra concessional contributions could add up, using a flat net return you choose, 15% contributions tax and your recorded fees. It ignores caps, inflation, insurance, changes in salary and the timing of contributions. It is not a forecast of your retirement balance and must not be relied on. Approved retirement calculators arrive in Phase 2.</p>
      <div className="grid g2">
        <Field label={`Extra salary sacrifice per year: ${$(ss)}`}><input type="range" min={0} max={2000000} step={50000} value={ss} onChange={e => setSs(+e.target.value)} /></Field>
        <Field label={`Assumed net return: ${ret}% per year`}><input type="range" min={2} max={9} step={0.5} value={ret} onChange={e => setRet(+e.target.value)} /></Field>
      </div>
      <div style={{ height: 260 }}><ResponsiveContainer><AreaChart data={data}><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey="y" tick={{ fontSize: 12, fill: 'var(--muted)' }} label={{ value: 'age', position: 'insideBottomRight', offset: -2, fontSize: 11, fill: 'var(--muted)' }} /><YAxis tickFormatter={kFmt} width={64} tick={{ fontSize: 12, fill: 'var(--muted)' }} /><Tooltip {...tip} /><Legend />
        <Area dataKey="extra" name="With extra contributions" stroke={C.gold} fill={C.gold} fillOpacity={.15} strokeWidth={2} /><Area dataKey="current" name="Current contributions" stroke={C.forest} fill={C.forest} fillOpacity={.12} strokeWidth={2} /></AreaChart></ResponsiveContainer></div>
      <p className="small">Illustrative difference after {years} years: <strong>{$(more[more.length - 1].balance - base[base.length - 1].balance)}</strong> in nominal dollars (not adjusted for inflation).</p>
    </div>
    <div className="grid g2" style={{ marginTop: 16 }}>
      <div className="card"><h3>Understanding super</h3>{SUPER_TOPICS.map(([t, d]) => <details key={t}><summary>{t}</summary><p className="muted">{d}</p></details>)}</div>
      <div className="card"><h3>Reference figures</h3>
        <p className="small muted">Version-controlled, with effective dates and sources. Values marked pending are awaiting compliance approval and must be checked against the source.</p>
        <table className="stack"><thead><tr><th>Item</th><th>Value</th><th>Effective</th><th>Status</th></tr></thead><tbody>
          {latest.map(p => <tr key={p.id}><td data-l="Item">{p.label}{p.source_url && <div className="small"><a href={p.source_url} target="_blank" rel="noreferrer">{p.source_name || 'Source'}</a></div>}</td><td data-l="Value"><strong>{p.unit?.startsWith('AUD') ? $(+p.value * 100) : p.value}{p.unit && !p.unit.startsWith('AUD') ? ' ' + p.unit : ''}</strong></td><td data-l="Effective">{fmtDate(p.effective_from)}</td><td data-l="Status"><span className={'pill ' + (p.status === 'approved' ? 'good' : 'warn')}>{p.status === 'approved' ? 'Approved' : 'Pending verification'}</span></td></tr>)}
        </tbody></table>
      </div>
    </div>
    {edit && <SuperModal acc={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); toast('Super account saved'); }} />}
  </Page>;
}

// ================= Academy =================
const STAGES: [string, string][] = [['all', 'All'], ['early', 'Early career'], ['family', 'Young families'], ['mid', 'Mid-career'], ['pre', 'Pre-retirement'], ['retired', 'Retirement']];
export function Academy() {
  const { data: courses } = useApi<any[]>('/api/courses');
  const { data: progress, reload } = useApi<any[]>('/api/me/learning');
  const [stage, setStage] = useState('all');
  const [open, setOpen] = useState<string | null>(null);
  if (!courses || !progress) return <p className="muted">Loading…</p>;
  const done = new Set(progress.map(p => p.lesson_id));
  const list = courses.filter(c => stage === 'all' || c.stages.includes(stage));
  if (open) return <CourseView id={open} done={done} onBack={() => setOpen(null)} onDone={reload} />;
  return <Page title="FutureReady Academy" intro="Short, practical courses. Learn at your own pace. Your employer can't see what you study.">
    <div className="tabs"><Seg label="Life stage" value={stage} onChange={setStage} options={STAGES} /></div>
    <div className="grid g3">{list.map(c => { const n = Array.from(done).filter(l => String(l).startsWith(c.id + '-')).length; return <div className="card" key={c.id}>
      <div className="row between"><span className="pill">{c.minutes} min</span>{n > 0 && <span className="pill good">{n === c.lesson_count ? 'Completed' : `${n} of ${c.lesson_count} done`}</span>}</div>
      <h3 style={{ marginTop: 10 }}>{c.title}</h3><p className="muted small">{c.summary}</p>
      <Bar pct={c.lesson_count ? n / c.lesson_count * 100 : 0} />
      <button className="btn secondary sm" style={{ marginTop: 12 }} onClick={() => setOpen(c.id)}>{n ? 'Continue' : 'Start'}</button>
    </div>; })}</div>
    <p className="small muted" style={{ marginTop: 14 }}>General information only. Videos, downloadable resources and workshop recordings are planned for Phase 2.</p>
  </Page>;
}
function CourseView({ id, done, onBack, onDone }: { id: string; done: Set<string>; onBack: () => void; onDone: () => void }) {
  const toast = useToast();
  const { data: c } = useApi<any>('/api/courses/' + id);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  if (!c) return <p className="muted">Loading…</p>;
  return <Page title={c.title} intro={c.summary} actions={<button className="btn ghost" onClick={onBack}>All courses</button>}>
    {c.lessons.map((l: any, i: number) => <div className="card" key={l.id} style={{ marginBottom: 16, maxWidth: 820 }}>
      <div className="row between"><h3>{i + 1}. {l.title}</h3>{done.has(l.id) && <span className="pill good">Completed</span>}</div>
      {l.body.split('\n\n').map((p: string, k: number) => <p key={k}>{p}</p>)}
      {l.quiz && <div className="card tint flat" style={{ marginTop: 10 }}>
        <strong>Quick check: {l.quiz.q}</strong>
        <div style={{ marginTop: 8 }}>{l.quiz.options.map((o: string, k: number) => <label key={k} className="row" style={{ fontWeight: 500 }}><input type="radio" name={l.id} checked={answers[l.id] === k} onChange={() => setAnswers({ ...answers, [l.id]: k })} />{o}</label>)}</div>
        {answers[l.id] != null && <p className={answers[l.id] === l.quiz.answer ? 'ok' : 'error'}>{answers[l.id] === l.quiz.answer ? 'Correct. ' : 'Not quite. '}<span style={{ color: 'var(--ink)', fontWeight: 400 }}>{l.quiz.why}</span></p>}
      </div>}
      {!done.has(l.id) && <button className="btn sm" style={{ marginTop: 10 }} onClick={async () => { await api('/api/me/learning', { body: { lesson_id: l.id, quiz_score: l.quiz && answers[l.id] != null ? (answers[l.id] === l.quiz.answer ? 100 : 0) : null } }); onDone(); toast('Lesson completed'); }}>Mark as complete</button>}
    </div>)}
  </Page>;
}

// ================= Speak to an Adviser =================
const TOPICS: [string, string][] = [['financial_planning', 'Financial planning'], ['superannuation', 'Superannuation'], ['retirement_planning', 'Retirement planning'], ['transition_to_retirement', 'Transition to retirement'], ['personal_insurance', 'Personal insurance'], ['wealth_accumulation', 'Wealth accumulation'], ['centrelink', 'Centrelink planning'], ['retirement_income', 'Retirement income'], ['business_protection', 'Business protection']];
const SHARE: [string, string, string][] = [['contact', 'Contact details', 'Your name and email (and phone if you add one)'], ['about', 'About you', 'Age, relationship status, dependants, preferred retirement age'], ['goals', 'Financial goals', 'Each goal\'s name, target, saved amount and date'], ['super', 'Super details', 'Fund names, balances, contribution rates, investment options, beneficiary status'], ['debts', 'Debts', 'Each debt\'s type, balance and interest rate'], ['cashflow', 'Cash flow summary', 'Monthly income, spending and surplus totals only']];
export function Adviser() {
  const toast = useToast();
  const { data: orgs } = useApi<any[]>('/api/adviser-orgs');
  const { data: reqs, reload } = useApi<any[]>('/api/me/adviser-requests');
  const { data: s } = useApi<any>('/api/me/summary');
  const [f, setF] = useState<any>({ org_id: '', topics: [], share: ['contact'], message: '', questions: '', preferred_contact: 'email', preferred_times: '', phone: '' });
  const [preview, setPreview] = useState(false); const [err, setErr] = useState('');
  const tog = (k: string, v: string) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x: string) => x !== v) : [...f[k], v] });
  const org = orgs?.find(o => o.id === f.org_id);
  const submit = async () => { setErr(''); try { await api('/api/me/adviser-requests', { body: { ...f, confirm_share: true } }); setPreview(false); setF({ ...f, topics: [], message: '', questions: '' }); reload(); toast('Request sent'); } catch (e: any) { setErr(e.message); setPreview(false); } };
  return <Page title="Speak to an Adviser" intro="Optional. Ask a qualified financial adviser for help, on your terms.">
    <div className="notice privacy">Your employer can't see whether you request or receive advice. Advice is separate from your employer-funded benefit: if a paid engagement is proposed, fees are disclosed and agreed before anything starts. You're free to use any adviser, your super fund, or a free service such as the National Debt Helpline (1800 007 007) or Services Australia's Financial Information Service.</div>
    <div className="grid g2" style={{ marginTop: 12 }}>
      <div className="card">
        <h3>1. Choose a provider</h3>
        {orgs?.map(o => <label key={o.id} className="card flat" style={{ display: 'block', marginBottom: 10, cursor: 'pointer', borderColor: f.org_id === o.id ? 'var(--accent)' : undefined }}>
          <div className="row"><input type="radio" name="org" checked={f.org_id === o.id} onChange={() => setF({ ...f, org_id: o.id })} /><strong>{o.name}</strong>{o.is_affiliated && <span className="pill demo">Owns FutureReady 360</span>}</div>
          <div className="small muted" style={{ fontWeight: 400, marginTop: 6 }}>{o.afsl}</div>
          <div className="small" style={{ fontWeight: 400, marginTop: 6 }}><strong>Ownership:</strong> {o.ownership_disclosure}</div>
          <div className="small" style={{ fontWeight: 400, marginTop: 4 }}><strong>Fees:</strong> {o.fee_disclosure}</div>
        </label>)}
        <h3 style={{ marginTop: 16 }}>2. What would you like help with?</h3>
        <div className="row">{TOPICS.map(([v, l]) => <label key={v} className="row" style={{ fontWeight: 500, gap: 6, marginRight: 8 }}><input type="checkbox" checked={f.topics.includes(v)} onChange={() => tog('topics', v)} />{l}</label>)}</div>
        <Field label="Anything you'd like the adviser to know?"><textarea value={f.message} onChange={e => setF({ ...f, message: e.target.value })} /></Field>
        <div className="grid g2"><Field label="Preferred contact"><select value={f.preferred_contact} onChange={e => setF({ ...f, preferred_contact: e.target.value })}><option value="email">Email</option><option value="phone">Phone</option><option value="video">Video call</option></select></Field>
          <Field label="Preferred times"><input value={f.preferred_times} onChange={e => setF({ ...f, preferred_times: e.target.value })} placeholder="e.g. weekday mornings" /></Field></div>
      </div>
      <div className="card">
        <h3>3. Choose what to share</h3>
        <p className="small muted">Nothing else leaves your private record. You can withdraw access later, which removes the shared information from the adviser's view in FutureReady 360.</p>
        {SHARE.map(([v, l, d]) => <label key={v} className="check" style={{ fontWeight: 500 }}><input type="checkbox" checked={f.share.includes(v)} onChange={() => tog('share', v)} /><div><strong>{l}</strong><div className="small muted">{d}</div></div></label>)}
        {f.share.includes('contact') && <Field label="Phone (optional)"><input value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></Field>}
        <Field label="Questions for the adviser" hint="Optional. Shared with the adviser."><textarea value={f.questions} onChange={e => setF({ ...f, questions: e.target.value })} placeholder="e.g. Is salary sacrifice worth considering for me?" /></Field>
        {err && <div className="error">{err}</div>}
        <button className="btn" disabled={!f.org_id || !f.topics.length} onClick={() => setPreview(true)}>Review before sending</button>
      </div>
    </div>
    <div className="card" style={{ marginTop: 16 }}><h3>Your requests</h3>
      {reqs?.length ? <table className="stack"><thead><tr><th>Provider</th><th>Topics</th><th>Status</th><th>Shared</th><th></th></tr></thead><tbody>
        {reqs.map(r => <tr key={r.id}><td data-l="Provider">{r.org_name}<div className="small muted">{fmtDate(r.created_at)}</div></td><td data-l="Topics">{r.topics.map((t: string) => TOPICS.find(x => x[0] === t)?.[1] || t).join(', ')}</td>
          <td data-l="Status">{r.withdrawn_at ? <span className="pill">Withdrawn</span> : <span className="pill good">{r.status}{r.appointment_at ? ' · ' + fmtDate(r.appointment_at, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''}</span>}</td>
          <td data-l="Shared" className="small">{r.withdrawn_at ? 'Access removed' : Object.keys(r.shared).join(', ')}</td>
          <td>{!r.withdrawn_at && <button className="btn danger sm" onClick={async () => { await api(`/api/me/adviser-requests/${r.id}/withdraw`, { method: 'POST' }); reload(); toast('Access withdrawn'); }}>Withdraw access</button>}</td></tr>)}
      </tbody></table> : <p className="muted">No requests yet.</p>}
    </div>
    {preview && <Modal title="Review exactly what will be shared" onClose={() => setPreview(false)} wide>
      <table><tbody>
        <tr><td className="muted">With</td><td><strong>{org?.name}</strong></td></tr>
        <tr><td className="muted">Purpose</td><td>To respond to your request for a financial advice appointment about {f.topics.map((t: string) => TOPICS.find(x => x[0] === t)?.[1]).join(', ').toLowerCase()}.</td></tr>
        <tr><td className="muted">How to withdraw</td><td>Select "Withdraw access" on this page at any time. The shared copy is removed from the adviser's view. Records an adviser must keep by law may be retained by them.</td></tr>
      </tbody></table>
      <h4 style={{ marginTop: 14 }}>Information that will be sent</h4>
      <SharePreview share={f.share} s={s} f={f} />
      <div className="notice small">Not shared: anything you haven't ticked, your transactions, your learning activity, and your employer's details. Your employer is not told.</div>
      <div className="row"><button className="btn" onClick={submit}>Confirm and send</button><button className="btn ghost" onClick={() => setPreview(false)}>Go back</button></div>
    </Modal>}
  </Page>;
}
function SharePreview({ share, s, f }: { share: string[]; s: any; f: any }) {
  const { me } = useApp();
  if (!s) return null;
  const rows: [string, React.ReactNode][] = [];
  rows.push(['Contact', share.includes('contact') ? `${me?.user?.name}, ${me?.user?.email}${f.phone ? ', ' + f.phone : ''}` : `First name only (${me?.user?.name?.split(' ')[0]})`]);
  if (share.includes('about')) rows.push(['About you', `Age ${s.profile.age ?? '–'}, ${s.profile.relationship ?? 'relationship not given'}, ${s.profile.dependants ?? 0} dependants, retirement age ${s.profile.retirement_age ?? '–'}`]);
  if (share.includes('goals')) rows.push(['Goals', s.goals.map((g: any) => `${g.name}: ${$(g.current_cents)} of ${$(g.target_cents)}`).join('; ') || 'None recorded']);
  if (share.includes('super')) rows.push(['Super', s.supers.map((a: any) => `${a.fund_name}: ${$(a.balance_cents)} (${a.investment_option || 'option not given'})`).join('; ') || 'None recorded']);
  if (share.includes('debts')) rows.push(['Debts', s.debts.map((d: any) => `${d.name}: ${$(d.balance_cents)} at ${(+d.rate_pct).toFixed(2)}%`).join('; ') || 'None recorded']);
  if (share.includes('cashflow')) rows.push(['Cash flow', `Income ${$(s.monthlyIncome)}/mo, spending ${$(s.monthlyExpenses)}/mo, surplus ${$(s.surplus)}/mo`]);
  if (f.questions) rows.push(['Your questions', f.questions]);
  if (f.message) rows.push(['Your message', f.message]);
  return <table className="stack"><tbody>{rows.map(([k, v]) => <tr key={k}><td data-l="Item" className="muted" style={{ width: 140 }}>{k}</td><td data-l="Value">{v}</td></tr>)}</tbody></table>;
}

// ================= My data =================
export function MyData() {
  const toast = useToast();
  const { data: consents, reload } = useApi<any[]>('/api/me/consents');
  const { data: dreq, reload: reloadReq } = useApi<any[]>('/api/me/data-requests');
  const [exp, setExp] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const marketing = consents?.find(c => c.kind === 'marketing' && !c.withdrawn_at);
  const doExport = async () => { const d = await api('/api/me/export'); setExp(JSON.stringify(d, null, 2)); reloadReq(); };
  return <Page title="Privacy and my data" intro="See what you've agreed to, take your data with you, and ask for changes.">
    <div className="grid g2">
      <div className="card"><h3>Export my information</h3>
        <p className="small muted">A complete copy of everything in your private record, in a standard format. Available any time, including after you leave your employer.</p>
        <button className="btn" onClick={doExport}>Prepare export</button>
        {exp && <div style={{ marginTop: 10 }}>
          <div className="row">
            <button className="btn secondary sm" onClick={async () => { try { await navigator.clipboard.writeText(exp); toast('Copied'); } catch { toast('Copy was blocked. Select the text below instead.'); } }}>Copy</button>
            {!isPreview() && <a className="btn secondary sm" href={URL.createObjectURL(new Blob([exp], { type: 'application/json' }))} download="futureready360-my-data.json">Download</a>}
          </div>
          <pre style={{ maxHeight: 240, background: 'var(--surface-2)', padding: 10, borderRadius: 8, fontSize: 12, marginTop: 8 }}>{exp.slice(0, 20000)}</pre>
        </div>}
      </div>
      <div className="card"><h3>Consents</h3>
        <table className="stack"><tbody>{consents?.map(c => <tr key={c.id}><td data-l="Consent"><strong>{{ account: 'Account creation', collection_notice: 'Collection notice acknowledged', adviser_sharing: 'Adviser information sharing', marketing: 'Optional marketing', integration: 'Third-party integration' }[c.kind as 'account']}</strong>{c.detail?.recipient && <div className="small muted">{c.detail.recipient}</div>}</td><td data-l="Date" className="small">{fmtDate(c.created_at)}</td><td data-l="Status">{c.withdrawn_at ? <span className="pill">Withdrawn</span> : c.granted ? <span className="pill good">Given</span> : <span className="pill">Declined</span>}</td></tr>)}</tbody></table>
        <label className="row" style={{ marginTop: 10, fontWeight: 500 }}><input type="checkbox" checked={!!marketing?.granted} onChange={async e => { await api('/api/me/consents', { body: { kind: 'marketing', granted: e.target.checked } }); reload(); }} />Send me occasional product news (optional, off by default)</label>
      </div>
      <div className="card"><h3>Correction or deletion</h3>
        <p className="small muted">You can edit most information yourself. For anything else, or to delete your account, send a request. Deletion is subject to legal retention obligations, which we'll explain.</p>
        <div className="row"><button className="btn secondary" onClick={async () => { await api('/api/me/data-requests', { body: { kind: 'correction' } }); reloadReq(); toast('Correction request recorded'); }}>Request a correction</button>
          <button className="btn danger" onClick={async () => { await api('/api/me/data-requests', { body: { kind: 'deletion' } }); reloadReq(); toast('Deletion request recorded'); }}>Request deletion</button></div>
        {dreq?.length ? <table style={{ marginTop: 10 }}><tbody>{dreq.map(r => <tr key={r.id}><td>{r.kind}</td><td>{r.status}</td><td className="small">{fmtDate(r.created_at)}</td></tr>)}</tbody></table> : null}
        <p className="small muted" style={{ marginTop: 8 }}>Demo: requests are recorded but not processed.</p>
      </div>
      <div className="card"><h3>How is FutureReady 360 working for you?</h3>
        <p className="small muted">Anonymous feedback. Your employer only sees the average when at least five people have answered, never your answer.</p>
        <div className="row">{[1, 2, 3, 4, 5].map(n => <button key={n} className={'btn sm ' + (score === n ? '' : 'ghost')} onClick={() => setScore(n)}>{n}</button>)}</div>
        <button className="btn" style={{ marginTop: 10 }} disabled={!score} onClick={async () => { await api('/api/me/pulse', { body: { score } }); setScore(0); toast('Thanks for your feedback'); }}>Send</button>
      </div>
    </div>
  </Page>;
}

export function ComingSoon() {
  const items: [string, string][] = [
    ['RetireReady 360', 'Explore retirement age, income, Age Pension estimates and conservative, central and optimistic scenarios, in today\'s dollars or future dollars.'],
    ['Work Less, Live More', 'Compare five, four, three or two days a week, career breaks and retirement ages, including possible transition-to-retirement income streams.'],
    ['Five-year retirement preparation program', 'A year-by-year journey with private checklists, reminders and optional adviser appointments.'],
    ['Protect My Future', 'Understand existing life, TPD, trauma and income protection cover and explore what a period without income could mean.'],
    ['Annual financial health check', 'A private reflection you can compare year to year.'],
    ['FutureGuide assistant', 'Plain-English explanations with sources and dates. No personal advice.'],
  ];
  return <Page title="Retirement and protection tools" intro="Coming in Phase 2 and 3.">
    <div className="notice warn">These tools are being designed now but will only be switched on after assessment against ASIC's financial calculator and superannuation forecast relief conditions, licensing requirements and disclosure obligations. Until then we don't show personal retirement projections.</div>
    <div className="grid g2" style={{ marginTop: 12 }}>{items.map(([t, d]) => <div className="card" key={t}><div className="row between"><h3 style={{ margin: 0 }}>{t}</h3><span className="pill reg">Awaiting approval</span></div><p className="muted" style={{ marginTop: 8 }}>{d}</p></div>)}</div>
    <p className="small muted" style={{ marginTop: 12 }}>In the meantime, the Super Centre has a clearly labelled generic contribution illustration and the Budget has a cash flow simulator for fewer working days. <DemoPill>Phase 1 prototype</DemoPill></p>
  </Page>;
}
