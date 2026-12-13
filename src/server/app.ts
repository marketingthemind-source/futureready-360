import { Db, Ctx, Q } from './db';
import { hashPassword, verifyPassword, sha256, randomHex, randomBase32, verifyTotp } from './auth';
import { monthlyTotals, subscriptionPrice, convert, Frequency } from '../shared/finance';

class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }
type Handler = (a: { req: Request; ctx: Ctx; params: Record<string, string>; body: any; url: URL; token: string | null }) => Promise<unknown>;
interface Route { method: string; re: RegExp; keys: string[]; roles: Ctx['role'][] | 'any'; h: Handler; }

const SESSION_HOURS = 12;
const PRIVATE_COLLECTIONS: Record<string, { table: string; fields: string[]; order: string }> = {
  'budget-items': { table: 'budget_items', order: 'kind, category, label', fields: ['kind', 'category', 'label', 'amount_cents', 'frequency', 'next_due'] },
  transactions: { table: 'transactions', order: 'date desc, created_at desc', fields: ['date', 'description', 'category', 'amount_cents'] },
  goals: { table: 'goals', order: 'priority, created_at', fields: ['kind', 'name', 'target_cents', 'current_cents', 'target_date', 'contribution_cents', 'contribution_frequency', 'priority'] },
  debts: { table: 'debts', order: 'balance_cents', fields: ['kind', 'name', 'balance_cents', 'rate_pct', 'min_repayment_cents', 'repayment_frequency'] },
  'super-accounts': { table: 'super_accounts', order: 'balance_cents desc', fields: ['fund_name', 'balance_cents', 'employer_contrib_pct', 'personal_contrib_annual_cents', 'salary_sacrifice_annual_cents', 'investment_option', 'admin_fee_annual_cents', 'investment_fee_pct', 'insurance_premium_annual_cents', 'beneficiary_status'] },
};

export function createApp(db: Db) {
  const routes: Route[] = [];
  const on = (method: string, path: string, roles: Route['roles'], h: Handler) => {
    const keys: string[] = [];
    const re = new RegExp('^' + path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    routes.push({ method, re, keys, roles, h });
  };
  const audit = (q: Q, ctx: Ctx, action: string, target?: string, detail?: unknown) =>
    q(`insert into audit_log (actor_id, actor_role, action, target, detail) values ($1,$2,$3,$4,$5)`, [ctx.uid, ctx.role, action, target ?? null, detail ? JSON.stringify(detail) : null]);
  const need = (v: unknown, msg: string) => { if (v === undefined || v === null || v === '') throw new HttpError(400, msg); };

  async function resolveSession(token: string | null): Promise<Ctx> {
    if (!token) return { uid: null, role: 'anon', employerId: null };
    const th = await sha256(token);
    return db.system(async q => {
      const [s] = await q<any>(`select u.id, u.role from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()`, [th]);
      if (!s) return { uid: null, role: 'anon', employerId: null } as Ctx;
      let employerId: string | null = null;
      if (s.role === 'employer_admin') employerId = (await q<any>(`select employer_id from employer_admins where user_id = $1 limit 1`, [s.id]))[0]?.employer_id ?? null;
      return { uid: s.id, role: s.role, employerId } as Ctx;
    });
  }
  async function newSession(q: Q, userId: string) {
    const token = randomHex(32);
    await q(`insert into sessions (token_hash, user_id, expires_at) values ($1,$2, now() + interval '${SESSION_HOURS} hours')`, [await sha256(token), userId]);
    return token;
  }

  // ================= Public =================
  on('GET', '/api/health', 'any', async () => ({ ok: true, at: new Date().toISOString() }));
  on('GET', '/api/plans', 'any', async ({ ctx }) => db.as(ctx, q => q(`select * from plans order by sort`)));
  on('GET', '/api/reg-params', 'any', async ({ ctx }) => db.as(ctx, q => q(`select * from reg_params order by key, effective_from desc, version desc`)));
  on('GET', '/api/adviser-orgs', 'any', async ({ ctx }) => db.as(ctx, q => q(`select * from adviser_orgs order by is_affiliated desc, name`)));
  on('POST', '/api/demo-requests', 'any', async ({ ctx, body }) => {
    need(body.name, 'Name is required'); need(body.company, 'Company is required'); need(body.email, 'Email is required');
    await db.as(ctx, q => q(`insert into demo_requests (name, company, email, employees, message) values ($1,$2,$3,$4,$5)`,
      [body.name, body.company, body.email, body.employees || null, body.message || null]), { write: true });
    return { ok: true };
  });

  on('POST', '/api/auth/login', 'any', async ({ body }) => {
    need(body.email, 'Email is required'); need(body.password, 'Password is required');
    return db.system(async q => {
      const [u] = await q<any>(`select * from users where lower(email) = lower($1)`, [body.email]);
      if (!u || !(await verifyPassword(body.password, u.password_hash))) throw new HttpError(401, 'Email or password is incorrect');
      if (u.mfa_secret) {
        if (!body.code) return { mfa_required: true };
        if (!(await verifyTotp(u.mfa_secret, body.code))) throw new HttpError(401, 'That verification code is not valid');
      }
      const token = await newSession(q, u.id);
      await q(`insert into audit_log (actor_id, actor_role, action) values ($1,$2,'login')`, [u.id, u.role]);
      return { token, role: u.role };
    }, { write: true });
  });
  on('POST', '/api/auth/logout', 'any', async ({ token }) => {
    if (token) await db.system(async q => q(`delete from sessions where token_hash = $1`, [await sha256(token)]), { write: true });
    return { ok: true };
  });
  on('GET', '/api/auth/me', 'any', async ({ ctx }) => {
    if (!ctx.uid) return { user: null };
    return db.as(ctx, async q => {
      const [user] = await q<any>(`select id, email, name, role, is_demo, (mfa_secret is not null) as mfa_enabled from users where id = app_uid()`);
      let employer = null;
      if (ctx.role === 'employer_admin') [employer] = await q(`select * from employers where id = app_employer()`);
      if (ctx.role === 'employee') [employer] = await q(`select e.id, e.name, e.brand_color, e.logo_text, e.welcome_message, e.benefit_info, e.plan_id from employers e join employments m on m.employer_id = e.id where m.user_id = app_uid() and m.status = 'active' limit 1`);
      let profile = null;
      if (ctx.role === 'employee') [profile] = await q(`select completed_at from fin_profiles where user_id = app_uid()`);
      let adviser = null;
      if (ctx.role === 'adviser') [adviser] = await q(`select o.* from advisers a join adviser_orgs o on o.id = a.org_id where a.user_id = app_uid()`);
      return { user, employer, onboarded: !!profile?.completed_at, adviser };
    });
  });

  on('POST', '/api/register/employer', 'any', async ({ body }) => {
    for (const [k, m] of [['company', 'Company name'], ['name', 'Your name'], ['email', 'Work email'], ['password', 'Password']]) need(body[k], `${m} is required`);
    if (String(body.password).length < 10) throw new HttpError(400, 'Use a password of at least 10 characters');
    const hash = await hashPassword(body.password);
    return db.system(async q => {
      if ((await q(`select 1 from users where lower(email) = lower($1)`, [body.email])).length) throw new HttpError(409, 'An account already exists for that email');
      const [e] = await q<any>(`insert into employers (name, industry, abn, state, plan_id, seats, status, trial_ends, logo_text, welcome_message)
        values ($1,$2,$3,$4,$5,$6,'trial', current_date + 30, $1, $7) returning id`,
        [body.company, body.industry || null, body.abn || null, body.state || null, body.plan_id || 'plus', Math.max(1, +body.seats || 25),
          `Welcome to your FutureReady 360 benefit from ${body.company}. Everything you enter here is private to you.`]);
      const [u] = await q<any>(`insert into users (email, name, role, password_hash) values ($1,$2,'employer_admin',$3) returning id`, [body.email, body.name, hash]);
      await q(`insert into employer_admins values ($1,$2)`, [u.id, e.id]);
      await q(`insert into audit_log (actor_id, actor_role, action, target) values ($1,'employer_admin','employer_registered',$2)`, [u.id, e.id]);
      return { token: await newSession(q, u.id), role: 'employer_admin' };
    }, { write: true });
  });

  on('GET', '/api/invitations/:token', 'any', async ({ params }) => db.system(async q => {
    const [r] = await q<any>(`select m.invite_email, m.status, e.name as employer, e.brand_color, e.logo_text, e.welcome_message from employments m join employers e on e.id = m.employer_id where m.invite_token_hash = $1`, [await sha256(params.token)]);
    if (!r) throw new HttpError(404, 'This invitation link is not valid or has already been used');
    return r;
  }));
  on('POST', '/api/register/employee', 'any', async ({ body }) => {
    need(body.token, 'Invitation is required'); need(body.name, 'Your name is required'); need(body.password, 'Password is required');
    if (!body.accept) throw new HttpError(400, 'Please read and accept the privacy collection notice');
    if (String(body.password).length < 10) throw new HttpError(400, 'Use a password of at least 10 characters');
    const hash = await hashPassword(body.password);
    const th = await sha256(body.token);
    return db.system(async q => {
      const [inv] = await q<any>(`select * from employments where invite_token_hash = $1 and status = 'invited'`, [th]);
      if (!inv) throw new HttpError(404, 'This invitation link is not valid or has already been used');
      let [u] = await q<any>(`select id, role from users where lower(email) = lower($1)`, [inv.invite_email]);
      if (u && u.role !== 'employee') throw new HttpError(409, 'That email belongs to a different account type');
      if (u) {
        // Portability: an existing employee joins a new employer. Their private data stays theirs; nothing is linked to the new employer except the seat.
        if (!(await verifyPassword(body.password, (await q<any>(`select password_hash from users where id=$1`, [u.id]))[0].password_hash)))
          throw new HttpError(401, 'You already have a FutureReady 360 account. Enter your existing password to link this new employer.');
        await q(`update employments set status = 'ended', ended_at = now() where user_id = $1 and status = 'active'`, [u.id]);
      } else {
        [u] = await q<any>(`insert into users (email, name, role, password_hash, is_demo) values ($1,$2,'employee',$3, false) returning id`, [inv.invite_email, body.name, hash]);
        await q(`insert into consents (user_id, kind, granted, detail) values ($1,'account',true,$2), ($1,'collection_notice',true,$3)`,
          [u.id, JSON.stringify({ version: '2026-12-demo' }), JSON.stringify({ version: '2026-12-demo', shown_before_collection: true })]);
      }
      await q(`update employments set user_id = $1, status = 'active', activated_at = now(), invite_token_hash = null where id = $2`, [u.id, inv.id]);
      return { token: await newSession(q, u.id), role: 'employee' };
    }, { write: true });
  });

  // ================= Account (any signed-in role) =================
  on('POST', '/api/account/mfa/setup', ['owner', 'employer_admin', 'employee', 'adviser', 'educator'], async () => {
    const secret = randomBase32(32);
    return { secret, otpauth: `otpauth://totp/FutureReady360?secret=${secret}&issuer=FutureReady360` };
  });
  on('POST', '/api/account/mfa/enable', ['owner', 'employer_admin', 'employee', 'adviser', 'educator'], async ({ ctx, body }) => {
    need(body.secret, 'Secret missing'); need(body.code, 'Enter the 6-digit code');
    if (!(await verifyTotp(body.secret, body.code))) throw new HttpError(400, 'That code did not match. Check your device clock and try again.');
    await db.system(q => q(`update users set mfa_secret = $1 where id = $2`, [body.secret, ctx.uid]), { write: true });
    return { ok: true };
  });

  // ================= Content (Academy) =================
  on('GET', '/api/courses', 'any', async ({ ctx }) => db.as(ctx, q => q(`select c.*, (select count(*) from lessons l where l.course_id = c.id)::int as lesson_count from courses c order by sort`)));
  on('GET', '/api/courses/:id', 'any', async ({ ctx, params }) => db.as(ctx, async q => {
    const [c] = await q(`select * from courses where id = $1`, [params.id]);
    if (!c) throw new HttpError(404, 'Course not found');
    return { ...c, lessons: await q(`select * from lessons where course_id = $1 order by sort`, [params.id]) };
  }));
  on('POST', '/api/courses', ['educator', 'owner'], async ({ ctx, body }) => db.as(ctx, async q => {
    need(body.title, 'Title is required');
    const id = String(body.title).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) + '-' + randomHex(2);
    await q(`insert into courses (id, title, summary, stages, minutes, sort, published) values ($1,$2,$3,$4,$5,100,$6)`,
      [id, body.title, body.summary || '', body.stages || [], +body.minutes || 10, !!body.published]);
    await audit(q, ctx, 'course_created', id);
    return { id };
  }, { write: true }));
  on('PUT', '/api/courses/:id', ['educator', 'owner'], async ({ ctx, params, body }) => db.as(ctx, async q => {
    const r = await q(`update courses set title = coalesce($2,title), summary = coalesce($3,summary), published = coalesce($4,published), minutes = coalesce($5,minutes) where id = $1 returning id`,
      [params.id, body.title ?? null, body.summary ?? null, body.published ?? null, body.minutes ?? null]);
    if (!r.length) throw new HttpError(404, 'Course not found');
    await audit(q, ctx, 'course_updated', params.id);
    return { ok: true };
  }, { write: true }));
  on('POST', '/api/courses/:id/lessons', ['educator', 'owner'], async ({ ctx, params, body }) => db.as(ctx, async q => {
    need(body.title, 'Lesson title is required'); need(body.body, 'Lesson content is required');
    const id = params.id + '-' + randomHex(3);
    await q(`insert into lessons (id, course_id, sort, title, body, quiz) values ($1,$2,(select coalesce(max(sort),0)+1 from lessons where course_id=$2),$3,$4,$5)`,
      [id, params.id, body.title, body.body, body.quiz ? JSON.stringify(body.quiz) : null]);
    await audit(q, ctx, 'lesson_created', id);
    return { id };
  }, { write: true }));
  on('POST', '/api/reg-params', ['educator', 'owner'], async ({ ctx, body }) => db.as(ctx, async q => {
    for (const k of ['key', 'label', 'value', 'effective_from']) need(body[k], `${k} is required`);
    const [prev] = await q<any>(`select max(version) v from reg_params where key = $1`, [body.key]);
    const [r] = await q<any>(`insert into reg_params (key,label,value,unit,effective_from,source_url,source_name,status,version,created_by) values ($1,$2,$3,$4,$5,$6,$7,'pending_verification',$8,app_uid()) returning id`,
      [body.key, body.label, body.value, body.unit || null, body.effective_from, body.source_url || null, body.source_name || null, (prev?.v || 0) + 1]);
    await audit(q, ctx, 'reg_param_proposed', body.key, { value: body.value });
    return r;
  }, { write: true }));
  on('POST', '/api/reg-params/:id/approve', ['owner'], async ({ ctx, params }) => db.as(ctx, async q => {
    const [p] = await q<any>(`select * from reg_params where id = $1`, [params.id]);
    if (!p) throw new HttpError(404, 'Parameter not found');
    await q(`update reg_params set status = 'superseded' where key = $1 and status = 'approved' and effective_from <= $2 and id <> $3`, [p.key, p.effective_from, p.id]);
    await q(`update reg_params set status = 'approved', approved_by = app_uid() where id = $1`, [params.id]);
    await audit(q, ctx, 'reg_param_approved', p.key, { value: p.value, effective_from: p.effective_from });
    return { ok: true };
  }, { write: true }));

  // ================= Employee: private data =================
  const EMP: Ctx['role'][] = ['employee'];
  on('GET', '/api/me/profile', EMP, async ({ ctx }) => db.as(ctx, async q => (await q(`select * from fin_profiles where user_id = app_uid()`))[0] ?? null));
  on('PUT', '/api/me/profile', EMP, async ({ ctx, body }) => db.as(ctx, async q => {
    const data = body.data || {};
    const [existing] = await q<any>(`select completed_at from fin_profiles where user_id = app_uid()`);
    await q(`insert into fin_profiles (user_id, data, completed_at, updated_at) values (app_uid(), $1, case when $2 then now() end, now())
      on conflict (user_id) do update set data = $1, completed_at = coalesce(fin_profiles.completed_at, case when $2 then now() end), updated_at = now()`,
      [JSON.stringify(data), !!body.complete]);
    if (body.complete && !existing?.completed_at && body.seed_records) await seedFromProfile(q, data);
    return { ok: true };
  }, { write: true }));

  on('GET', '/api/me/summary', EMP, async ({ ctx }) => db.as(ctx, async q => {
    const [profile] = await q<any>(`select * from fin_profiles where user_id = app_uid()`);
    const p = profile?.data || {};
    const items = await q<any>(`select * from budget_items where user_id = app_uid()`);
    const debts = await q<any>(`select * from debts where user_id = app_uid()`);
    const supers = await q<any>(`select * from super_accounts where user_id = app_uid()`);
    const goals = await q<any>(`select * from goals where user_id = app_uid() order by priority`);
    const lessons = (await q<any>(`select count(*)::int n from learning_progress where user_id = app_uid()`))[0].n;
    const history = await q<any>(`select * from snapshots where user_id = app_uid() order by month`);
    const spending = await q<any>(`select to_char(date_trunc('month', date), 'YYYY-MM') as month, category, sum(-amount_cents)::bigint as cents
      from transactions where user_id = app_uid() and amount_cents < 0 and date >= (date_trunc('month', current_date) - interval '5 months') group by 1,2 order by 1`);
    const actualByCat = await q<any>(`select category, sum(-amount_cents)::bigint as cents from transactions where user_id = app_uid() and amount_cents < 0
      and date >= date_trunc('month', current_date) group by 1`);
    const t = monthlyTotals(items);
    const superTotal = supers.reduce((s: number, a: any) => s + a.balance_cents, 0);
    const debtTotal = debts.reduce((s: number, d: any) => s + d.balance_cents, 0);
    const cash = +(p.savings_cents || 0), invest = +(p.investments_cents || 0), home = +(p.home_value_cents || 0), other = +(p.other_assets_cents || 0);
    const assets = cash + invest + home + other + superTotal;
    const stamps = [profile?.updated_at, ...items.map((i: any) => i.updated_at), ...debts.map((d: any) => d.updated_at), ...supers.map((s: any) => s.updated_at), ...goals.map((g: any) => g.updated_at)].filter(Boolean).map((d: any) => new Date(d).getTime());
    const highInterest = debts.filter((d: any) => +d.rate_pct >= 15 && d.balance_cents > 0);
    const emergencyMonths = t.expenses > 0 ? cash / t.expenses : 0;
    const criteria = [
      { key: 'plan', label: 'You have a spending plan', met: items.some((i: any) => i.kind === 'income') && items.filter((i: any) => i.kind === 'expense').length >= 3, how: 'At least one income and three expenses recorded in Budget.' },
      { key: 'surplus', label: 'Your income covers your planned spending', met: t.income > 0 && t.surplus >= 0, how: 'Monthly income is equal to or more than monthly planned expenses.' },
      { key: 'buffer1', label: 'One month of expenses set aside', met: emergencyMonths >= 1, how: 'Cash savings at least equal one month of planned expenses.' },
      { key: 'buffer3', label: 'Three months of expenses set aside', met: emergencyMonths >= 3, how: 'A common educational guide. Your right amount depends on your circumstances.' },
      { key: 'hid', label: 'No high-interest debt', met: highInterest.length === 0, how: 'No recorded debts at 15% p.a. or more (for example credit cards or some personal loans).' },
      { key: 'goal', label: 'A goal with regular contributions', met: goals.some((g: any) => g.contribution_cents > 0), how: 'At least one goal in My Future Goals with a regular contribution.' },
      { key: 'super', label: 'You know your super details', met: supers.length > 0 && supers.every((s: any) => s.beneficiary_status !== 'unknown'), how: 'Super recorded, including whether you have a beneficiary nomination.' },
      { key: 'learn', label: 'Learning something new', met: lessons > 0, how: 'Completed at least one FutureReady Academy lesson.' },
    ];
    // Record this month's snapshot so the trend chart builds over time.
    if (profile) {
      await q(`insert into snapshots (user_id, month, assets_cents, liabilities_cents, super_cents, savings_cents, debt_cents, spending_cents)
        values (app_uid(), date_trunc('month', current_date), $1,$2,$3,$4,$5,$6)
        on conflict (user_id, month) do update set assets_cents=$1, liabilities_cents=$2, super_cents=$3, savings_cents=$4, debt_cents=$5, spending_cents=$6`,
        [assets, debtTotal, superTotal, cash, debtTotal, t.expenses]);
    }
    return {
      profile: p, onboarded: !!profile?.completed_at,
      assets, liabilities: debtTotal, netWorth: assets - debtTotal,
      breakdown: { cash, invest, home, other, super: superTotal },
      monthlyIncome: t.income, monthlyExpenses: t.expenses, surplus: t.surplus,
      emergencyCents: cash, emergencyMonths: Math.round(emergencyMonths * 10) / 10,
      superTotal, debtTotal, debts, supers, goals, items, actualByCat,
      history: history.length ? history : [], spending,
      lastUpdated: stamps.length ? new Date(Math.max(...stamps)).toISOString() : null,
      sources: { manual: true, verified: false },
      criteria, retirementAge: p.retirement_age || null, age: p.age || null,
    };
  }, { write: true }));

  for (const [name, cfg] of Object.entries(PRIVATE_COLLECTIONS)) {
    on('GET', `/api/me/${name}`, EMP, async ({ ctx }) => db.as(ctx, q => q(`select * from ${cfg.table} where user_id = app_uid() order by ${cfg.order}`)));
    on('GET', `/api/me/${name}/:id`, EMP, async ({ ctx, params }) => db.as(ctx, async q => {
      const [r] = await q(`select * from ${cfg.table} where id = $1`, [params.id]);
      if (!r) throw new HttpError(404, 'Not found');
      return r;
    }));
    on('POST', `/api/me/${name}`, EMP, async ({ ctx, body }) => db.as(ctx, async q => {
      const cols = cfg.fields.filter(f => body[f] !== undefined);
      const [r] = await q(`insert into ${cfg.table} (user_id, ${cols.join(',')}) values (app_uid(), ${cols.map((_, i) => `$${i + 1}`).join(',')}) returning *`, cols.map(c => body[c] === '' ? null : body[c]));
      return r;
    }, { write: true }));
    on('PUT', `/api/me/${name}/:id`, EMP, async ({ ctx, params, body }) => db.as(ctx, async q => {
      const cols = cfg.fields.filter(f => body[f] !== undefined);
      if (!cols.length) throw new HttpError(400, 'Nothing to update');
      const sets = cols.map((c, i) => `${c} = $${i + 2}`).join(', ') + (cfg.table === 'transactions' ? '' : ', updated_at = now()');
      const [r] = await q(`update ${cfg.table} set ${sets} where id = $1 returning *`, [params.id, ...cols.map(c => body[c] === '' ? null : body[c])]);
      if (!r) throw new HttpError(404, 'Not found');
      return r;
    }, { write: true }));
    on('DELETE', `/api/me/${name}/:id`, EMP, async ({ ctx, params }) => db.as(ctx, async q => {
      const r = await q(`delete from ${cfg.table} where id = $1 returning id`, [params.id]);
      if (!r.length) throw new HttpError(404, 'Not found');
      return { ok: true };
    }, { write: true }));
  }

  on('POST', '/api/me/transactions/import', EMP, async ({ ctx, body }) => {
    need(body.csv, 'Choose a CSV file');
    const rows = parseCsv(String(body.csv));
    if (rows.length > 2000) throw new HttpError(400, 'Import up to 2,000 rows at a time');
    return db.as(ctx, async q => {
      let n = 0;
      for (const r of rows) {
        await q(`insert into transactions (user_id, date, description, category, amount_cents, source) values (app_uid(), $1,$2,$3,$4,'csv')`, [r.date, r.description, r.category, r.amount_cents]);
        n++;
      }
      return { imported: n, skipped: 0 };
    }, { write: true });
  });

  on('GET', '/api/me/learning', EMP, async ({ ctx }) => db.as(ctx, q => q(`select * from learning_progress where user_id = app_uid()`)));
  on('POST', '/api/me/learning', EMP, async ({ ctx, body }) => db.as(ctx, async q => {
    need(body.lesson_id, 'Lesson required');
    await q(`insert into learning_progress (user_id, lesson_id, quiz_score) values (app_uid(), $1, $2) on conflict (user_id, lesson_id) do update set quiz_score = coalesce($2, learning_progress.quiz_score), completed_at = now()`, [body.lesson_id, body.quiz_score ?? null]);
    return { ok: true };
  }, { write: true }));
  on('POST', '/api/me/pulse', EMP, async ({ ctx, body }) => db.as(ctx, async q => {
    const s = +body.score; if (!(s >= 1 && s <= 5)) throw new HttpError(400, 'Choose a score from 1 to 5');
    const [m] = await q<any>(`select employer_id from employments where user_id = app_uid() and status = 'active' limit 1`);
    if (!m) throw new HttpError(400, 'No active employer benefit');
    await q(`insert into pulse_responses (user_id, employer_id, score) values (app_uid(), $1, $2)`, [m.employer_id, s]);
    return { ok: true };
  }, { write: true }));
  on('GET', '/api/me/announcements', EMP, async ({ ctx }) => db.as(ctx, q => q(`select * from announcements order by created_at desc limit 20`)));

  on('GET', '/api/me/adviser-requests', EMP, async ({ ctx }) => db.as(ctx, q => q(`select r.*, o.name as org_name from adviser_requests r join adviser_orgs o on o.id = r.org_id where r.user_id = app_uid() order by r.created_at desc`)));
  on('POST', '/api/me/adviser-requests', EMP, async ({ ctx, body }) => db.as(ctx, async q => {
    need(body.org_id, 'Choose a provider');
    if (!Array.isArray(body.topics) || !body.topics.length) throw new HttpError(400, 'Choose at least one topic');
    if (!body.confirm_share) throw new HttpError(400, 'Please review and confirm what will be shared');
    const share: string[] = Array.isArray(body.share) ? body.share : [];
    const shared: Record<string, unknown> = {};
    const [me] = await q<any>(`select name, email from users where id = app_uid()`);
    if (share.includes('contact')) shared.contact = { name: me.name, email: me.email, phone: body.phone || null };
    else shared.contact = { name: me.name.split(' ')[0] };
    const [prof] = await q<any>(`select data from fin_profiles where user_id = app_uid()`);
    if (share.includes('goals')) shared.goals = await q(`select name, kind, target_cents, current_cents, target_date from goals where user_id = app_uid()`);
    if (share.includes('super')) shared.super = await q(`select fund_name, balance_cents, employer_contrib_pct, salary_sacrifice_annual_cents, investment_option, beneficiary_status from super_accounts where user_id = app_uid()`);
    if (share.includes('debts')) shared.debts = await q(`select kind, name, balance_cents, rate_pct from debts where user_id = app_uid()`);
    if (share.includes('cashflow')) { const t = monthlyTotals(await q(`select * from budget_items where user_id = app_uid()`)); shared.cashflow = t; }
    if (share.includes('about')) shared.about = { age: prof?.data?.age ?? null, relationship: prof?.data?.relationship ?? null, dependants: prof?.data?.dependants ?? null, retirement_age: prof?.data?.retirement_age ?? null };
    if (body.questions) shared.questions = String(body.questions).slice(0, 2000);
    const [org] = await q<any>(`select name from adviser_orgs where id = $1`, [body.org_id]);
    if (!org) throw new HttpError(404, 'Provider not found');
    const [c] = await q<any>(`insert into consents (user_id, kind, granted, detail) values (app_uid(), 'adviser_sharing', true, $1) returning id`,
      [JSON.stringify({ recipient: org.name, purpose: 'Responding to your request for a financial advice appointment', fields: share, snapshot_only: true })]);
    const [r] = await q<any>(`insert into adviser_requests (user_id, org_id, topics, preferred_contact, preferred_times, message, shared, consent_id) values (app_uid(), $1,$2,$3,$4,$5,$6,$7) returning id`,
      [body.org_id, body.topics, body.preferred_contact || 'email', body.preferred_times || null, body.message || null, JSON.stringify(shared), c.id]);
    return r;
  }, { write: true }));
  on('POST', '/api/me/adviser-requests/:id/withdraw', EMP, async ({ ctx, params }) => db.as(ctx, async q => {
    const [r] = await q<any>(`update adviser_requests set withdrawn_at = now(), shared = '{}'::jsonb where id = $1 and withdrawn_at is null returning consent_id`, [params.id]);
    if (!r) throw new HttpError(404, 'Not found');
    await q(`update consents set withdrawn_at = now() where id = $1`, [r.consent_id]);
    return { ok: true };
  }, { write: true }));
  on('GET', '/api/me/consents', EMP, async ({ ctx }) => db.as(ctx, q => q(`select * from consents where user_id = app_uid() order by created_at desc`)));
  on('POST', '/api/me/consents', EMP, async ({ ctx, body }) => db.as(ctx, async q => {
    if (!['marketing', 'integration'].includes(body.kind)) throw new HttpError(400, 'Unknown consent');
    await q(`update consents set withdrawn_at = now() where user_id = app_uid() and kind = $1 and withdrawn_at is null`, [body.kind]);
    await q(`insert into consents (user_id, kind, granted) values (app_uid(), $1, $2)`, [body.kind, !!body.granted]);
    return { ok: true };
  }, { write: true }));
  on('GET', '/api/me/export', EMP, async ({ ctx }) => db.as(ctx, async q => {
    const out: Record<string, unknown> = { exported_at: new Date().toISOString(), format: 'FutureReady 360 personal data export v1' };
    out.account = (await q(`select id, email, name, created_at from users where id = app_uid()`))[0];
    for (const t of ['fin_profiles', 'budget_items', 'transactions', 'goals', 'debts', 'super_accounts', 'snapshots', 'learning_progress', 'consents', 'adviser_requests', 'data_requests'])
      out[t] = await q(`select * from ${t} where user_id = app_uid()`);
    await q(`insert into data_requests (user_id, kind, status) values (app_uid(), 'export', 'completed')`);
    return out;
  }, { write: true }));
  on('GET', '/api/me/data-requests', EMP, async ({ ctx }) => db.as(ctx, q => q(`select * from data_requests where user_id = app_uid() order by created_at desc`)));
  on('POST', '/api/me/data-requests', EMP, async ({ ctx, body }) => db.as(ctx, async q => {
    if (!['correction', 'deletion'].includes(body.kind)) throw new HttpError(400, 'Unknown request');
    await q(`insert into data_requests (user_id, kind, detail) values (app_uid(), $1, $2)`, [body.kind, body.detail || null]);
    return { ok: true };
  }, { write: true }));

  // ================= Employer =================
  const EMPLOYER: Ctx['role'][] = ['employer_admin'];
  on('GET', '/api/employer/overview', EMPLOYER, async ({ ctx }) => db.as(ctx, async q => {
    const [employer] = await q(`select * from employers where id = app_employer()`);
    const [eng] = await q<any>(`select employer_engagement(app_employer()) as e`);
    const [plan] = await q(`select * from plans where id = (select plan_id from employers where id = app_employer())`);
    return { employer, engagement: eng.e, plan };
  }));
  // Database-layer self-test: runs fixed queries against every employee-private table using this
  // employer's own database identity, bypassing the API's role checks entirely. RLS must return zero rows.
  on('GET', '/api/employer/rls-selftest', EMPLOYER, async ({ ctx }) => db.as(ctx, async q => {
    const tables = ['fin_profiles', 'budget_items', 'transactions', 'goals', 'debts', 'super_accounts', 'snapshots', 'learning_progress', 'pulse_responses', 'consents', 'adviser_requests', 'data_requests'];
    const results = [];
    for (const t of tables) results.push({ table: t, visible_rows: (await q<any>(`select count(*)::int n from ${t}`))[0].n });
    const users = (await q<any>(`select count(*)::int n from users`))[0].n;
    let other = 'blocked';
    try { await q(`savepoint s1`); await q(`select employer_engagement('00000000-0000-4000-b000-000000000002')`); other = 'ALLOWED'; } catch { await q(`rollback to savepoint s1`); }
    let write = 'blocked';
    try { await q(`savepoint s2`); const r = await q(`update goals set current_cents = 0 returning id`); write = r.length ? 'ALLOWED' : 'blocked (0 rows affected)'; await q(`rollback to savepoint s2`); } catch { await q(`rollback to savepoint s2`); }
    return { db_role: (await q<any>(`select current_user as u`))[0].u, results, users_visible: users, other_employer_report: other, bulk_update_goals: write };
  }));
  on('GET', '/api/employer/invitations', EMPLOYER, async ({ ctx }) => db.as(ctx, q => q(`select id, invite_email, status, invited_at, activated_at from employments where employer_id = app_employer() order by invited_at desc`)));
  on('POST', '/api/employer/invitations', EMPLOYER, async ({ ctx, body }) => db.as(ctx, async q => {
    const emails: string[] = String(body.emails || '').split(/[\s,;]+/).map(s => s.trim().toLowerCase()).filter(s => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s));
    if (!emails.length) throw new HttpError(400, 'Enter at least one valid email address');
    const [{ seats }] = await q<any>(`select seats from employers where id = app_employer()`);
    const [{ used }] = await q<any>(`select count(*)::int used from employments where employer_id = app_employer() and status in ('invited','active')`);
    if (used + emails.length > seats) throw new HttpError(400, `That would use ${used + emails.length} of your ${seats} seats. Add seats under Subscription first.`);
    const out = [];
    for (const e of emails) {
      if ((await q(`select 1 from employments where employer_id = app_employer() and invite_email = $1 and status in ('invited','active')`, [e])).length) continue;
      const token = randomHex(24);
      await q(`insert into employments (employer_id, invite_email, invite_token_hash) values (app_employer(), $1, $2)`, [e, await sha256(token)]);
      out.push({ email: e, token });
    }
    await audit(q, ctx, 'employees_invited', ctx.employerId!, { count: out.length });
    return { invited: out };
  }, { write: true }));
  on('POST', '/api/employer/invitations/:id/revoke', EMPLOYER, async ({ ctx, params }) => db.as(ctx, async q => {
    const r = await q(`update employments set status = 'ended', ended_at = now(), invite_token_hash = null where id = $1 returning id`, [params.id]);
    if (!r.length) throw new HttpError(404, 'Not found');
    await audit(q, ctx, 'seat_ended', params.id);
    return { ok: true };
  }, { write: true }));
  on('PUT', '/api/employer/branding', EMPLOYER, async ({ ctx, body }) => db.as(ctx, async q => {
    if (body.brand_color && !/^#[0-9a-fA-F]{6}$/.test(body.brand_color)) throw new HttpError(400, 'Use a colour like #1F4D3A');
    await q(`update employers set brand_color = coalesce($1, brand_color), logo_text = coalesce($2, logo_text), welcome_message = coalesce($3, welcome_message), benefit_info = coalesce($4, benefit_info) where id = app_employer()`,
      [body.brand_color || null, body.logo_text ?? null, body.welcome_message ?? null, body.benefit_info ?? null]);
    await audit(q, ctx, 'branding_updated', ctx.employerId!);
    return { ok: true };
  }, { write: true }));
  on('GET', '/api/employer/announcements', EMPLOYER, async ({ ctx }) => db.as(ctx, q => q(`select * from announcements where employer_id = app_employer() order by created_at desc`)));
  on('POST', '/api/employer/announcements', EMPLOYER, async ({ ctx, body }) => db.as(ctx, async q => {
    need(body.title, 'Title is required'); need(body.body, 'Message is required');
    const [r] = await q(`insert into announcements (employer_id, title, body, kind, event_date) values (app_employer(), $1, $2, $3, $4) returning *`, [body.title, body.body, body.kind || 'announcement', body.event_date || null]);
    await audit(q, ctx, 'announcement_posted', ctx.employerId!);
    return r;
  }, { write: true }));
  on('DELETE', '/api/employer/announcements/:id', EMPLOYER, async ({ ctx, params }) => db.as(ctx, async q => {
    const r = await q(`delete from announcements where id = $1 returning id`, [params.id]);
    if (!r.length) throw new HttpError(404, 'Not found');
    return { ok: true };
  }, { write: true }));
  on('GET', '/api/employer/subscription', EMPLOYER, async ({ ctx }) => db.as(ctx, async q => {
    const [e] = await q<any>(`select * from employers where id = app_employer()`);
    const plans = await q<any>(`select * from plans order by sort`);
    const plan = plans.find((p: any) => p.id === e.plan_id);
    const invoices = await q(`select * from invoices where employer_id = app_employer() order by created_at desc`);
    const [{ used }] = await q<any>(`select count(*)::int used from employments where employer_id = app_employer() and status in ('invited','active')`);
    return { employer: e, plan, plans, invoices, used, price: plan && !plan.custom_pricing ? subscriptionPrice(plan, e.seats, e.billing) : null };
  }));
  on('PUT', '/api/employer/subscription', EMPLOYER, async ({ ctx, body }) => db.as(ctx, async q => {
    const seats = Math.max(1, Math.min(100000, +body.seats || 0));
    const [plan] = await q<any>(`select * from plans where id = $1`, [body.plan_id]);
    if (!plan) throw new HttpError(400, 'Choose a plan');
    if (plan.custom_pricing) throw new HttpError(400, 'Enterprise plans are arranged with our partnerships team');
    const [{ used }] = await q<any>(`select count(*)::int used from employments where employer_id = app_employer() and status in ('invited','active')`);
    if (seats < used) throw new HttpError(400, `You have ${used} seats in use. End some seats before reducing below that.`);
    await q(`update employers set plan_id = $1, seats = $2, billing = $3 where id = app_employer()`, [plan.id, seats, body.billing === 'annual' ? 'annual' : 'monthly']);
    await audit(q, ctx, 'subscription_changed', ctx.employerId!, { plan: plan.id, seats, billing: body.billing });
    return { ok: true, price: subscriptionPrice(plan, seats, body.billing === 'annual' ? 'annual' : 'monthly') };
  }, { write: true }));

  // ================= Platform owner =================
  const OWNER: Ctx['role'][] = ['owner'];
  on('GET', '/api/owner/metrics', OWNER, async ({ ctx }) => db.as(ctx, async q => {
    const [m] = await q<any>(`select owner_metrics() as m`);
    const plans = await q<any>(`select * from plans order by sort`);
    const employers = await q<any>(`select e.id, e.name, e.industry, e.state, e.plan_id, e.seats, e.billing, e.status, e.trial_ends, e.created_at, e.is_demo from employers e order by e.created_at`);
    const active = await q<any>(`select employer_id, count(*)::int n from employments where status = 'active' group by 1`);
    const rows = employers.map((e: any) => {
      const plan = plans.find((p: any) => p.id === e.plan_id);
      const price = plan && !plan.custom_pricing ? subscriptionPrice(plan, e.seats, e.billing) : null;
      return { ...e, active: active.find((a: any) => a.employer_id === e.id)?.n ?? 0, mrr: e.status === 'active' && price ? price.effectiveMonthly : 0, potential_mrr: price ? price.effectiveMonthly : 0 };
    });
    const mrr = rows.reduce((s: number, r: any) => s + r.mrr, 0);
    const paying = rows.filter((r: any) => r.mrr > 0).length;
    return { metrics: m.m, employers: rows, plans, mrr, arr: mrr * 12, arpe: paying ? Math.round(mrr / paying) : 0 };
  }));
  on('PUT', '/api/owner/plans/:id', OWNER, async ({ ctx, params, body }) => db.as(ctx, async q => {
    const r = await q(`update plans set price_per_seat_cents = coalesce($2, price_per_seat_cents), min_monthly_cents = coalesce($3, min_monthly_cents), annual_discount_pct = coalesce($4, annual_discount_pct), features = coalesce($5, features) where id = $1 returning *`,
      [params.id, body.price_per_seat_cents ?? null, body.min_monthly_cents ?? null, body.annual_discount_pct ?? null, body.features ? JSON.stringify(body.features) : null]);
    if (!r.length) throw new HttpError(404, 'Plan not found');
    await audit(q, ctx, 'plan_updated', params.id, body);
    return r[0];
  }, { write: true }));
  on('GET', '/api/owner/demo-requests', OWNER, async ({ ctx }) => db.as(ctx, q => q(`select * from demo_requests order by created_at desc`)));
  on('GET', '/api/owner/audit', OWNER, async ({ ctx }) => db.as(ctx, q => q(`select * from audit_log order by id desc limit 200`)));

  // ================= Adviser =================
  on('GET', '/api/adviser/requests', ['adviser'], async ({ ctx }) => db.as(ctx, async q => {
    const rows = await q(`select id, topics, preferred_contact, preferred_times, message, shared, status, appointment_at, adviser_note, created_at from adviser_requests order by created_at desc`);
    await audit(q, ctx, 'adviser_viewed_requests', undefined, { count: rows.length });
    return rows;
  }, { write: true }));
  on('PUT', '/api/adviser/requests/:id', ['adviser'], async ({ ctx, params, body }) => db.as(ctx, async q => {
    if (body.status && !['requested', 'scheduled', 'completed', 'declined'].includes(body.status)) throw new HttpError(400, 'Unknown status');
    const r = await q(`update adviser_requests set status = coalesce($2, status), appointment_at = coalesce($3, appointment_at), adviser_note = coalesce($4, adviser_note) where id = $1 returning id`,
      [params.id, body.status || null, body.appointment_at || null, body.adviser_note ?? null]);
    if (!r.length) throw new HttpError(404, 'Not found');
    await audit(q, ctx, 'adviser_request_updated', params.id, { status: body.status });
    return { ok: true };
  }, { write: true }));

  // ================= Dispatcher =================
  async function fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const json = (status: number, data: unknown) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    try {
      const matches = routes.filter(r => r.re.test(url.pathname));
      if (!matches.length) return json(404, { error: 'Not found' });
      const route = matches.find(r => r.method === req.method);
      if (!route) return json(405, { error: 'Method not allowed' });
      const auth = req.headers.get('authorization');
      const token = auth?.startsWith('Bearer ') ? auth.slice(7) : null;
      const ctx = await resolveSession(token);
      if (route.roles !== 'any') {
        if (!ctx.uid) return json(401, { error: 'Please sign in' });
        if (!route.roles.includes(ctx.role)) return json(403, { error: 'Your account type cannot access this' });
      }
      const m = route.re.exec(url.pathname)!;
      const params: Record<string, string> = {};
      route.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
      let body: any = {};
      if (req.method !== 'GET' && req.method !== 'DELETE') { const t = await req.text(); if (t) { try { body = JSON.parse(t); } catch { return json(400, { error: 'Invalid JSON' }); } } }
      const out = await route.h({ req, ctx, params, body, url, token });
      return json(200, out ?? { ok: true });
    } catch (e: any) {
      if (e instanceof HttpError) return json(e.status, { error: e.message });
      if (e?.code === '42501') return json(403, { error: 'Not permitted' });
      if (e?.code === '22P02') return json(404, { error: 'Not found' });
      if (e?.code === '23514' || e?.code === '23502' || e?.code === '22007' || e?.code === '22008') return json(400, { error: 'Some details are missing or invalid' });
      console.error(e);
      return json(500, { error: 'Something went wrong' });
    }
  }
  return { fetch, routes };
}

async function seedFromProfile(q: Q, p: any) {
  const freq = (p.pay_frequency || 'fortnightly') as Frequency;
  if (p.net_income_cents) await q(`insert into budget_items (user_id, kind, category, label, amount_cents, frequency) values (app_uid(),'income','Salary and wages','Take-home pay',$1,$2)`, [p.net_income_cents, freq]);
  if (p.partner_income_cents) await q(`insert into budget_items (user_id, kind, category, label, amount_cents, frequency) values (app_uid(),'income','Additional household income','Partner / other income',$1,$2)`, [p.partner_income_cents, freq]);
  if (p.housing_cost_cents) await q(`insert into budget_items (user_id, kind, category, label, amount_cents, frequency) values (app_uid(),'expense','Mortgage or rent',$1,$2,$3)`, [p.housing === 'renting' ? 'Rent' : 'Mortgage repayments', p.housing_cost_cents, freq]);
  if (p.mortgage_balance_cents) await q(`insert into debts (user_id, kind, name, balance_cents, rate_pct, min_repayment_cents) values (app_uid(),'mortgage','Home loan',$1,6.0,$2)`, [p.mortgage_balance_cents, p.housing_cost_cents ? convert(p.housing_cost_cents, freq, 'monthly') : 0]);
  if (p.personal_debt_cents) await q(`insert into debts (user_id, kind, name, balance_cents, rate_pct, min_repayment_cents) values (app_uid(),'personal_loan','Other debts (from onboarding)',$1,12,$2)`, [p.personal_debt_cents, Math.round(p.personal_debt_cents * 0.03)]);
  if (p.super_balance_cents != null && p.super_balance_cents !== '') await q(`insert into super_accounts (user_id, fund_name, balance_cents, employer_contrib_pct, salary_sacrifice_annual_cents) values (app_uid(),$1,$2,$3,$4)`, [p.super_fund || 'My super fund', p.super_balance_cents, p.employer_super_pct || 12, p.extra_super_annual_cents || 0]);
  for (const g of (p.goals || []) as string[]) {
    const name = GOAL_NAMES[g]; if (!name) continue;
    await q(`insert into goals (user_id, kind, name, target_cents) values (app_uid(), $1, $2, $3)`, [g, name, GOAL_DEFAULT_TARGET[g] || 1000000]);
  }
}
export const GOAL_NAMES: Record<string, string> = {
  emergency: 'Emergency fund', home: 'Home deposit', cards: 'Pay off credit cards', mortgage: 'Reduce my mortgage', vehicle: 'Buy a vehicle',
  holiday: 'Holiday', education: "Children's education", super: 'Boost my super', fewer_hours: 'Reduce my working hours', business: 'Start a business',
  early_retire: 'Retire early', retire: 'Prepare for retirement',
};
const GOAL_DEFAULT_TARGET: Record<string, number> = { emergency: 1000000, home: 8000000, holiday: 500000, vehicle: 2500000, education: 2000000, business: 3000000 };

export function parseCsv(text: string) {
  const lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim());
  if (!lines.length) return [];
  const split = (l: string) => { const out: string[] = []; let cur = '', qd = false; for (const ch of l) { if (ch === '"') qd = !qd; else if (ch === ',' && !qd) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(s => s.trim()); };
  const head = split(lines[0]).map(h => h.toLowerCase());
  const hasHeader = head.some(h => ['date', 'description', 'amount'].includes(h));
  const idx = (n: string, d: number) => hasHeader ? head.indexOf(n) : d;
  const di = idx('date', 0), dsi = idx('description', 1), ai = idx('amount', 2), ci = idx('category', 3);
  if (di < 0 || ai < 0) throw new HttpError(400, 'The CSV needs date and amount columns');
  const rows = [];
  for (const l of lines.slice(hasHeader ? 1 : 0)) {
    const c = split(l);
    const raw = c[di] || '';
    let date: string | null = null;
    let m;
    if ((m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/))) date = raw;
    else if ((m = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) date = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    const amt = parseFloat((c[ai] || '').replace(/[$,\s]/g, ''));
    if (!date || !isFinite(amt)) throw new HttpError(400, `Could not read row: ${l.slice(0, 60)}`);
    rows.push({ date, description: (c[dsi] || 'Imported transaction').slice(0, 200), category: (ci >= 0 && c[ci]) || 'Uncategorised', amount_cents: Math.round(amt * 100) });
  }
  return rows;
}
