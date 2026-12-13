// Proves that employer administrators (and other non-owners) cannot read or change individual
// employee financial records, through the HTTP API or directly at the database layer.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startServer } from './helpers';
import { ID } from '../src/shared/demo-ids';

let s: Awaited<ReturnType<typeof startServer>>;
let employer: string, otherEmployer: string, mia: string, raj: string, owner: string, adviser: string, educator: string;
beforeAll(async () => {
  s = await startServer();
  employer = await s.login('hr@ironbark.example');           // Mia's employer
  otherEmployer = await s.login('hr@southerncross.example');
  mia = await s.login('mia@ironbark.example');
  raj = await s.login('raj@southerncross.example');
  owner = await s.login('owner@choosewealth.example');
  adviser = await s.login('adviser@choosewealth.example');
  educator = await s.login('educator@choosewealth.example');
}, 60_000);
afterAll(() => s.close());

const PRIVATE_READS = ['/api/me/summary', '/api/me/profile', '/api/me/budget-items', '/api/me/transactions', '/api/me/goals', '/api/me/debts',
  '/api/me/super-accounts', '/api/me/learning', '/api/me/consents', '/api/me/adviser-requests', '/api/me/export', '/api/me/data-requests',
  `/api/me/goals/${ID.miaGoal}`, `/api/me/debts/${ID.miaDebt}`, `/api/me/super-accounts/${ID.miaSuper}`, `/api/me/profile?user_id=${ID.mia}`];

describe('employer administrator cannot access individual employee records over HTTP', () => {
  for (const path of PRIVATE_READS) it(`GET ${path} is refused`, async () => {
    const r = await s.call('GET', path, employer);
    expect(r.status).toBe(403);
    expect(JSON.stringify(r.data)).not.toMatch(/balance_cents|target_cents|amount_cents|Riverbend/);
  });
  it('cannot change an employee goal by ID', async () => {
    expect((await s.call('PUT', `/api/me/goals/${ID.miaGoal}`, employer, { current_cents: 0 })).status).toBe(403);
    expect((await s.call('DELETE', `/api/me/goals/${ID.miaGoal}`, employer)).status).toBe(403);
    const g = await s.call('GET', `/api/me/goals/${ID.miaGoal}`, mia);
    expect(g.data.current_cents).toBe(250000);
  });
  it('cannot see adviser requests or owner metrics', async () => {
    expect((await s.call('GET', '/api/adviser/requests', employer)).status).toBe(403);
    expect((await s.call('GET', '/api/owner/metrics', employer)).status).toBe(403);
  });
  it('seat list contains no financial fields', async () => {
    const r = await s.call('GET', '/api/employer/invitations', employer);
    expect(r.status).toBe(200);
    expect(Object.keys(r.data[0]).sort()).toEqual(['activated_at', 'id', 'invite_email', 'invited_at', 'status']);
  });
  it('aggregate report is suppressed and rounded', async () => {
    const r = await s.call('GET', '/api/employer/overview', employer);
    const e = r.data.engagement;
    expect(e.suppressed).toBe(false);
    for (const k of ['profiles_completed', 'using_budget', 'with_goals', 'learners', 'lessons_completed', 'pulse_responses'])
      expect(e[k] === null || e[k] % 5 === 0).toBe(true);
    for (const c of e.course_popularity) expect(c.learners).toBeGreaterThanOrEqual(5);
    expect(JSON.stringify(e)).not.toMatch(/Mia|mia@|balance|salary/i);
  });
  it('small employer cohorts get no engagement reporting at all', async () => {
    const small = await s.login('hr@bluestone.example');
    const r = await s.call('GET', '/api/employer/overview', small);
    expect(r.data.engagement.suppressed).toBe(true);
    expect(r.data.engagement.profiles_completed).toBeUndefined();
  });
  it('unauthenticated requests are refused', async () => {
    expect((await s.call('GET', '/api/me/goals', null)).status).toBe(401);
    expect((await s.call('GET', '/api/me/goals', 'forged-token')).status).toBe(401);
  });
});

describe('database row-level security (bypassing all API checks)', () => {
  const TABLES = ['fin_profiles', 'budget_items', 'transactions', 'goals', 'debts', 'super_accounts', 'snapshots', 'learning_progress', 'pulse_responses', 'consents', 'adviser_requests', 'data_requests'];
  const asRole = (role: any, uid: string | null, employerId: string | null, sql: string) => s.db.as({ role, uid, employerId }, q => q(sql));
  it('employer admin identity sees zero rows in every private table', async () => {
    const u = (await s.db.system(q => q<any>(`select user_id from employer_admins where employer_id = $1`, [ID.ironbark])))[0].user_id;
    for (const t of TABLES) expect((await asRole('employer_admin', u, ID.ironbark, `select * from ${t}`)).length, t).toBe(0);
    const upd = await asRole('employer_admin', u, ID.ironbark, `update goals set current_cents = 0 returning id`);
    expect(upd.length).toBe(0);
    await expect(asRole('employer_admin', u, ID.ironbark, `select employer_engagement('${ID.southerncross}')`)).rejects.toThrow();
    await expect(asRole('employer_admin', u, ID.ironbark, `select * from sessions`)).rejects.toThrow();
  });
  it('platform owner, educator and anonymous identities see zero private rows', async () => {
    for (const [role, uid] of [['owner', ID.owner], ['educator', ID.educator], ['anon', null]] as const)
      for (const t of TABLES) expect((await asRole(role, uid, null, `select * from ${t}`)).length, `${role}:${t}`).toBe(0);
  });
  it('an employee sees only their own rows', async () => {
    for (const t of TABLES) {
      const rows = await asRole('employee', ID.mia, null, `select user_id from ${t}`);
      expect(rows.every((r: any) => r.user_id === ID.mia), t).toBe(true);
    }
  });
  it('an employee cannot insert rows for someone else', async () => {
    await expect(asRole('employee', ID.mia, null, `insert into goals (user_id, kind, name, target_cents) values ('${ID.raj}', 'x', 'x', 1)`)).rejects.toThrow();
  });
  it('the application database role cannot bypass RLS', async () => {
    const [r] = await s.db.system(q => q<any>(`select rolbypassrls, rolsuper from pg_roles where rolname = 'app_user'`));
    expect(r).toEqual({ rolbypassrls: false, rolsuper: false });
  });
});

describe('employees are isolated from each other and from other employers', () => {
  it('cannot read another employee record by ID', async () => {
    expect((await s.call('GET', `/api/me/goals/${ID.miaGoal}`, raj)).status).toBe(404);
    expect((await s.call('PUT', `/api/me/goals/${ID.miaGoal}`, raj, { current_cents: 1 })).status).toBe(404);
  });
  it('an employer cannot see another employer\'s seats', async () => {
    const r = await s.call('GET', '/api/employer/invitations', otherEmployer);
    expect(r.data.some((x: any) => x.invite_email.endsWith('@ironbark.example'))).toBe(false);
  });
});

describe('platform owner and educator', () => {
  it('owner metrics are aggregate only', async () => {
    const r = await s.call('GET', '/api/owner/metrics', owner);
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.data)).not.toMatch(/balance_cents|target_cents|mia@/);
    expect((await s.call('GET', '/api/me/summary', owner)).status).toBe(403);
  });
  it('educator cannot approve regulatory parameters', async () => {
    const p = await s.call('GET', '/api/reg-params', educator);
    expect((await s.call('POST', `/api/reg-params/${p.data[0].id}/approve`, educator)).status).toBe(403);
  });
});

describe('adviser consent', () => {
  it('adviser sees only consented, non-withdrawn requests for their organisation, then loses access on withdrawal', async () => {
    const orgs = (await s.call('GET', '/api/adviser-orgs', mia)).data;
    const cw = orgs.find((o: any) => o.is_affiliated);
    const before = (await s.call('GET', '/api/adviser/requests', adviser)).data.length;
    const created = await s.call('POST', '/api/me/adviser-requests', mia, { org_id: cw.id, topics: ['superannuation'], share: ['goals'], confirm_share: true });
    expect(created.status).toBe(200);
    const list = (await s.call('GET', '/api/adviser/requests', adviser)).data;
    expect(list.length).toBe(before + 1);
    const mine = list.find((r: any) => r.id === created.data.id);
    expect(mine.shared.goals.length).toBeGreaterThan(0);
    expect(mine.shared.debts).toBeUndefined();
    expect(mine.shared.contact.email).toBeUndefined(); // contact not ticked: first name only
    expect(mine.user_id).toBeUndefined();
    await s.call('POST', `/api/me/adviser-requests/${created.data.id}/withdraw`, mia);
    const after = (await s.call('GET', '/api/adviser/requests', adviser)).data;
    expect(after.find((r: any) => r.id === created.data.id)).toBeUndefined();
  });
  it('requests require explicit confirmation of what is shared', async () => {
    const orgs = (await s.call('GET', '/api/adviser-orgs', mia)).data;
    expect((await s.call('POST', '/api/me/adviser-requests', mia, { org_id: orgs[0].id, topics: ['superannuation'], share: ['goals'] })).status).toBe(400);
  });
});

describe('demonstration flow (section 29)', () => {
  it('register employer → invite → employee joins → private profile → records persist', async () => {
    const reg = await s.call('POST', '/api/register/employer', null, { company: 'Test Co (demo)', name: 'Test Admin', email: 'admin@testco.example', password: 'a-long-password', plan_id: 'foundation', seats: 15 });
    expect(reg.status).toBe(200);
    const inv = await s.call('POST', '/api/employer/invitations', reg.data.token, { emails: 'newstarter@testco.example' });
    const token = inv.data.invited[0].token;
    expect((await s.call('POST', '/api/register/employee', null, { token, name: 'New Starter', password: 'another-long-pw' })).status).toBe(400); // must accept notice
    const join = await s.call('POST', '/api/register/employee', null, { token, name: 'New Starter', password: 'another-long-pw', accept: true });
    expect(join.status).toBe(200);
    const e = join.data.token;
    expect((await s.call('PUT', '/api/me/profile', e, { data: { age: 30, net_income_cents: 200000, pay_frequency: 'fortnightly', super_balance_cents: 3000000, goals: ['emergency'] }, complete: true, seed_records: true })).status).toBe(200);
    expect((await s.call('POST', '/api/me/budget-items', e, { kind: 'expense', category: 'Groceries', label: 'Food', amount_cents: 15000, frequency: 'weekly' })).status).toBe(200);
    expect((await s.call('POST', '/api/me/goals', e, { kind: 'holiday', name: 'Trip', target_cents: 300000 })).status).toBe(200);
    const sum = (await s.call('GET', '/api/me/summary', e)).data;
    expect(sum.monthlyIncome).toBe(433333);
    expect(sum.superTotal).toBe(3000000);
    expect(sum.goals.length).toBe(2);
    // the new employer still sees nothing individual
    expect((await s.call('GET', '/api/me/goals', reg.data.token)).status).toBe(403);
    const ov = (await s.call('GET', '/api/employer/overview', reg.data.token)).data.engagement;
    expect(ov.active).toBe(1);
    expect(ov.suppressed).toBe(true);
    // invitation tokens are single use
    expect((await s.call('POST', '/api/register/employee', null, { token, name: 'X', password: 'another-long-pw', accept: true })).status).toBe(404);
  });
  it('CSV import parses Australian dates', async () => {
    const r = await s.call('POST', '/api/me/transactions/import', mia, { csv: 'date,description,amount,category\n01/12/2026,Woolworths,-85.40,Groceries\n2026-12-02,"Pay, fortnightly",2050.00,Salary and wages' });
    expect(r.data.imported).toBe(2);
  });
});
