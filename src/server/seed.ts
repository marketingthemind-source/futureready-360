// Entirely fictional demonstration data. No real people, employers or accounts.
import { Db, Q } from './db';
import { hashPassword, sha256 } from './auth';
import { PLANS, REG_PARAMS, COURSES, ADVISER_ORGS } from './content';
import { convert } from '../shared/finance';

export const DEMO_PASSWORD = 'Demo-Password-2026';
import { ID } from '../shared/demo-ids';
export { ID };

export const EMPLOYERS = [
  { id: '00000000-0000-4000-b000-000000000001', key: 'ironbark', name: 'Ironbark Fabrication (demo)', industry: 'Manufacturing', state: 'VIC', plan: 'retirement', seats: 60, status: 'active', color: '#7A4B2A', active: 14, invited: 6 },
  { id: '00000000-0000-4000-b000-000000000002', key: 'southerncross', name: 'Southern Cross Freight (demo)', industry: 'Transport and logistics', state: 'QLD', plan: 'plus', seats: 120, status: 'active', color: '#1E4E79', active: 12, invited: 10 },
  { id: '00000000-0000-4000-b000-000000000003', key: 'wattlegrove', name: 'Wattle Grove Health (demo)', industry: 'Healthcare', state: 'SA', plan: 'plus', seats: 80, status: 'active', color: '#2E6B5E', active: 11, invited: 4 },
  { id: '00000000-0000-4000-b000-000000000004', key: 'bluestone', name: 'Bluestone Build Group (demo)', industry: 'Construction', state: 'WA', plan: 'foundation', seats: 40, status: 'trial', color: '#4A4F57', active: 4, invited: 8 },
  { id: '00000000-0000-4000-b000-000000000005', key: 'meridian', name: 'Meridian Advisory Partners (demo)', industry: 'Professional services', state: 'NSW', plan: 'retirement', seats: 30, status: 'active', color: '#5B3F78', active: 6, invited: 2 },
];

const FIRST = ['Ava', 'Liam', 'Chloe', 'Noah', 'Isla', 'Jack', 'Zara', 'Ethan', 'Ruby', 'Lucas', 'Mei', 'Arjun', 'Sofia', 'Kai', 'Amara', 'Oliver', 'Leila', 'Hamish', 'Priya', 'Finn', 'Tahlia', 'Mateo', 'Hana', 'Connor', 'Aisha', 'Declan', 'Yuki', 'Sienna', 'Ibrahim', 'Matilda', 'Theo', 'Nadia', 'Riley', 'Jasmine', 'Callum', 'Eloise', 'Diego', 'Anika', 'Felix', 'Imogen', 'Samir', 'Georgia', 'Hugo', 'Lily'];
const LAST = ['Walsh', 'Tran', 'Kelly', 'Singh', 'Murphy', 'Papadopoulos', 'Chen', 'Russo', 'Campbell', 'Nguyen', 'Brennan', 'Fraser', 'Kaur', 'Morgan', 'Ali', 'Fletcher', 'Rossi', 'Doyle', 'Park', 'Hughes'];

function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }

export async function seed(db: Db) {
  const already = await db.system(q => q(`select 1 from plans limit 1`));
  if (already.length) return false;
  const pw = await hashPassword(DEMO_PASSWORD, 60_000); // one hash shared by all demo accounts
  await db.system(async q => {
    for (const p of PLANS) await q(`insert into plans (id, name, tagline, price_per_seat_cents, min_monthly_cents, annual_discount_pct, features, custom_pricing, sort) values ($1,$2,$3,$4,$5,10,$6,$7,$8)`,
      [p.id, p.name, p.tagline, p.price, p.min, JSON.stringify(p.features), !!(p as any).custom, p.sort]);
    for (const r of REG_PARAMS) await q(`insert into reg_params (key,label,value,unit,effective_from,source_url,source_name,status) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [r.key, r.label, r.value, r.unit, r.effective_from, r.source_url, r.source_name, r.status]);
    for (const [i, c] of COURSES.entries()) {
      await q(`insert into courses (id,title,summary,stages,minutes,sort) values ($1,$2,$3,$4,$5,$6)`, [c.id, c.title, c.summary, c.stages, c.minutes, i]);
      for (const [j, l] of c.lessons.entries()) await q(`insert into lessons (id,course_id,sort,title,body,quiz) values ($1,$2,$3,$4,$5,$6)`, [`${c.id}-${j + 1}`, c.id, j + 1, l.title, l.body, l.quiz ? JSON.stringify(l.quiz) : null]);
    }
    for (const o of ADVISER_ORGS) await q(`insert into adviser_orgs (id,name,afsl,ownership_disclosure,fee_disclosure,is_affiliated) values ($1,$2,$3,$4,$5,$6)`, [o.id, o.name, o.afsl, o.ownership, o.fee, o.affiliated]);

    const user = (id: string | null, email: string, name: string, role: string) =>
      q<any>(`insert into users (id, email, name, role, password_hash) values (coalesce($1::uuid, gen_random_uuid()), $2,$3,$4,$5) returning id`, [id, email, name, role, pw]).then(r => r[0].id as string);
    await user(ID.owner, 'owner@choosewealth.example', 'Alex Morgan (demo platform owner)', 'owner');
    await user(ID.educator, 'educator@choosewealth.example', 'Sam Ellis (demo educator)', 'educator');
    await user(ID.adviser, 'adviser@choosewealth.example', 'Jordan Blake (demo adviser)', 'adviser');
    await q(`insert into advisers (user_id, org_id) values ($1,$2)`, [ID.adviser, ADVISER_ORGS[0].id]);

    const r = rng(42);
    let nameI = 0;
    for (const e of EMPLOYERS) {
      await q(`insert into employers (id,name,industry,state,plan_id,seats,status,trial_ends,brand_color,logo_text,welcome_message,benefit_info,created_at)
        values ($1,$2,$3,$4,$5,$6,$7, case when $7='trial' then current_date + 18 end, $8, $9, $10, $11, now() - ($12 || ' days')::interval)`,
        [e.id, e.name, e.industry, e.state, e.plan, e.seats, e.status, e.color, e.name.replace(' (demo)', ''),
          `Welcome to FutureReady 360, part of your ${e.name.replace(' (demo)', '')} benefits. What you enter here is private to you: we only ever see overall participation numbers.`,
          'Also available: Employee Assistance Program (demo), 5 days of wellbeing leave (demo), salary packaging through payroll (demo).', String(30 + Math.floor(r() * 300))]);
      const admin = await user(null, `hr@${e.key}.example`, `${e.key === 'ironbark' ? 'Priya Shah' : e.key === 'southerncross' ? 'Mark Reid' : e.key === 'wattlegrove' ? 'Dana Kovac' : e.key === 'bluestone' ? 'Luke Harris' : 'Erin Walsh'} (demo HR)`, 'employer_admin');
      await q(`insert into employer_admins values ($1,$2)`, [admin, e.id]);
      if (e.status === 'active') for (let m = 3; m >= 1; m--) {
        const plan = PLANS.find(p => p.id === e.plan)!;
        await q(`insert into invoices (employer_id, period, seats, plan_id, amount_cents, status) values ($1, to_char(current_date - ($2 || ' months')::interval, 'Mon YYYY'), $3, $4, $5, 'paid (demo)')`,
          [e.id, String(m), e.seats, e.plan, Math.max(plan.price * e.seats, plan.min)]);
      }
      await q(`insert into announcements (employer_id, title, body, kind, event_date) values
        ($1, 'Lunch-and-learn: Understanding your super', 'Join a 45-minute online session with a FutureReady educator. General information only, no sales.', 'workshop', current_date + 14),
        ($1, 'Your FutureReady 360 benefit', 'Every team member can use FutureReady 360 at no cost. Your information is private to you.', 'announcement', null)`, [e.id]);
      for (let i = 0; i < e.invited; i++) await q(`insert into employments (employer_id, invite_email, invite_token_hash, invited_at) values ($1,$2,$3, now() - interval '3 days')`,
        [e.id, `pending${i + 1}@${e.key}.example`, await sha256(`demo-invite-${e.key}-${i}`)]);
      // generic employees
      const generic = e.active - (['ironbark', 'southerncross', 'wattlegrove', 'bluestone', 'meridian'].includes(e.key) ? 1 : 0);
      for (let i = 0; i < generic; i++) {
        const fn = FIRST[nameI % FIRST.length], ln = LAST[(nameI * 7) % LAST.length]; nameI++;
        const uid = await user(null, `${fn.toLowerCase()}.${ln.toLowerCase()}${nameI}@${e.key}.example`, `${fn} ${ln}`, 'employee');
        await employ(q, e.id, uid);
        await genericEmployee(q, uid, e.id, r);
      }
    }
    // headline personas
    const P = personas();
    for (const p of P) {
      const emp = EMPLOYERS.find(e => e.key === p.employer)!;
      await user(p.id, p.email, p.name, 'employee');
      await employ(q, emp.id, p.id);
      await persona(q, p, emp.id);
    }
    // a few seeded adviser requests (fictional) so aggregate commercial reporting has data
    await asUser(q, ID.helen, async () => {
      const [c] = await q<any>(`insert into consents (user_id, kind, granted, detail) values (app_uid(),'adviser_sharing',true,$1) returning id`,
        [JSON.stringify({ recipient: ADVISER_ORGS[0].name, purpose: 'Responding to your request for a financial advice appointment', fields: ['contact', 'about', 'super'] })]);
      await q(`insert into adviser_requests (user_id, org_id, topics, preferred_contact, preferred_times, message, shared, consent_id, status, appointment_at)
        values (app_uid(), $1, '{retirement_planning,transition_to_retirement}', 'phone', 'Weekday afternoons', 'I would like to understand whether working three days a week from 62 could work for us.', $2, $3, 'scheduled', now() + interval '6 days')`,
        [ADVISER_ORGS[0].id, JSON.stringify({ contact: { name: 'Helen Barker', email: 'helen@wattlegrove.example', phone: '0400 000 000 (demo)' }, about: { age: 58, relationship: 'partnered', dependants: 0, retirement_age: 65 }, super: [{ fund_name: 'Riverbend Super (demo fund)', balance_cents: 41000000, employer_contrib_pct: 12, salary_sacrifice_annual_cents: 600000, investment_option: 'Balanced', beneficiary_status: 'binding' }], questions: 'Could a transition-to-retirement income stream help?' }), c.id]);
    });
    const gen = await q<any>(`select u.id from users u where role = 'employee' and email like '%.example' and id not in ($1,$2,$3,$4,$5) order by email limit 7`, [ID.mia, ID.raj, ID.helen, ID.tom, ID.grace]);
    const topics = [['superannuation'], ['retirement_planning'], ['personal_insurance'], ['financial_planning'], ['superannuation', 'retirement_planning'], ['wealth_accumulation'], ['centrelink']];
    for (const [i, g] of gen.entries()) await asUser(q, g.id, async () => {
      const [c] = await q<any>(`insert into consents (user_id, kind, granted, detail) values (app_uid(),'adviser_sharing',true,$1) returning id`, [JSON.stringify({ recipient: ADVISER_ORGS[i % 2].name, fields: ['contact'] })]);
      await q(`insert into adviser_requests (user_id, org_id, topics, shared, consent_id, status) values (app_uid(), $1, $2, $3, $4, 'requested')`,
        [ADVISER_ORGS[i % 2].id, topics[i], JSON.stringify({ contact: { name: 'Demo employee' } }), c.id]);
    });
    await q(`insert into demo_requests (name, company, email, employees, message) values
      ('Kim Lawson (demo)', 'Riverina Shire Council (demo)', 'kim@riverina.example', 420, 'Interested in Retirement Partner for an ageing outdoor workforce.'),
      ('Ben Taufa (demo)', 'Coastline Childcare (demo)', 'ben@coastline.example', 65, 'Would like a demo for our centre managers.')`);
  }, { write: true });
  return true;
}

async function asUser(q: Q, uid: string, fn: () => Promise<void>) {
  await q(`select set_config('app.uid', $1, true), set_config('app.role','employee', true)`, [uid]);
  await fn();
  await q(`select set_config('app.uid', '', true), set_config('app.role','', true)`);
}
async function employ(q: Q, employerId: string, uid: string) {
  const [u] = await q<any>(`select email from users where id = $1`, [uid]);
  await q(`insert into employments (employer_id, user_id, invite_email, status, invited_at, activated_at) values ($1,$2,$3,'active', now() - interval '60 days', now() - interval '55 days')`, [employerId, uid, u.email]);
  await q(`insert into consents (user_id, kind, granted, detail) values ($1,'account',true,'{"version":"2026-12-demo"}'), ($1,'collection_notice',true,'{"version":"2026-12-demo"}')`, [uid]);
}

async function genericEmployee(q: Q, uid: string, employerId: string, r: () => number) {
  const age = 20 + Math.floor(r() * 45);
  const salary = Math.round((52000 + r() * 90000) / 1000) * 1000;
  const net = Math.round(salary * 0.76 / 26) * 100;
  const savings = Math.round(r() * 2000000 / 100) * 100;
  const sup = Math.round((age - 18) * salary * 0.11 * (0.6 + r() * 0.6) / 1) * 100 / 100;
  const completed = r() > 0.15;
  await q(`insert into fin_profiles (user_id, data, completed_at) values ($1,$2, case when $3 then now() - interval '40 days' end)`,
    [uid, JSON.stringify({ age, gross_income_cents: salary * 100, net_income_cents: net, pay_frequency: 'fortnightly', savings_cents: savings, retirement_age: 65 + Math.floor(r() * 3), confidence: 1 + Math.floor(r() * 5), demo: true }), completed]);
  if (completed) {
    await q(`insert into budget_items (user_id, kind, category, label, amount_cents, frequency) values ($1,'income','Salary and wages','Take-home pay',$2,'fortnightly'),
      ($1,'expense','Mortgage or rent','Housing',$3,'fortnightly'), ($1,'expense','Groceries','Groceries',$4,'weekly'), ($1,'expense','Utilities','Power and water',$5,'quarterly')`,
      [uid, net, Math.round(net * 0.35), 18000 + Math.round(r() * 10000), 45000]);
    if (r() > 0.4) await q(`insert into goals (user_id, kind, name, target_cents, current_cents, contribution_cents) values ($1,'emergency','Emergency fund',1000000,$2,20000)`, [uid, Math.round(r() * 800000)]);
    await q(`insert into super_accounts (user_id, fund_name, balance_cents, beneficiary_status) values ($1,'Demo Super Fund',$2,$3)`, [uid, Math.round(Math.max(500000, sup * 100)), r() > 0.5 ? 'binding' : 'unknown']);
  }
  const lessons = ['payslip-1', 'budgeting-1', 'super-basics-1', 'scams-1', 'debt-1', 'retirement-prep-1', 'emergency-1'];
  for (const l of lessons) if (r() > 0.45) await q(`insert into learning_progress (user_id, lesson_id) values ($1,$2)`, [uid, l]);
  if (r() > 0.35) await q(`insert into pulse_responses (user_id, employer_id, score) values ($1,$2,$3)`, [uid, employerId, 3 + Math.floor(r() * 3)]);
}

interface Persona { id: string; email: string; name: string; employer: string; profile: any; income: [string, string, number, string][]; expenses: [string, string, number, string][]; debts: any[]; supers: any[]; goals: any[]; lessons: string[]; history: { assets: number; debt: number; super: number; savings: number } ; }

function personas(): Persona[] {
  return [
    { id: ID.mia, email: 'mia@ironbark.example', name: 'Mia Tran', employer: 'ironbark',
      profile: { age: 26, relationship: 'single', employment: 'full_time', income_type: 'gross', gross_income_cents: 6800000, net_income_cents: 205000, pay_frequency: 'fortnightly', household_income_cents: 6800000, dependants: 0, housing: 'renting', housing_cost_cents: 70000, savings_cents: 250000, investments_cents: 0, super_balance_cents: 2800000, employer_super_pct: 12, retirement_age: 67, confidence: 2, topics: ['budgeting', 'debt', 'scams'], goals: ['emergency', 'vehicle', 'cards'], demo: true },
      income: [['Salary and wages', 'Take-home pay', 205000, 'fortnightly']],
      expenses: [['Mortgage or rent', 'Rent (share house)', 70000, 'fortnightly'], ['Groceries', 'Groceries', 13000, 'weekly'], ['Utilities', 'Power and internet', 32000, 'quarterly'], ['Transport', 'Fuel', 6000, 'weekly'], ['Vehicle repayments', 'Car loan', 32000, 'monthly'], ['Credit card repayments', 'Credit card', 15000, 'monthly'], ['Subscriptions', 'Streaming and phone', 9500, 'monthly'], ['Entertainment', 'Going out', 8000, 'weekly'], ['Insurance premiums', 'Car insurance', 98000, 'annually'], ['Savings contributions', 'To emergency fund', 10000, 'fortnightly']],
      debts: [{ id: ID.miaDebt, kind: 'credit_card', name: 'Credit card', balance: 420000, rate: 20.99, min: 15000 }, { kind: 'bnpl', name: 'Buy now, pay later', balance: 60000, rate: 0, min: 10000 }, { kind: 'car_loan', name: 'Car loan', balance: 1400000, rate: 8.9, min: 32000 }],
      supers: [{ id: ID.miaSuper, fund: 'Riverbend Super (demo fund)', balance: 2800000, ss: 0, option: 'Growth', beneficiary: 'none' }],
      goals: [{ id: ID.miaGoal, kind: 'emergency', name: 'Emergency fund', target: 600000, current: 250000, date: 18, contrib: 10000, freq: 'fortnightly', priority: 1 }, { kind: 'cards', name: 'Pay off credit card', target: 420000, current: 0, date: 12, contrib: 15000, freq: 'monthly', priority: 1 }, { kind: 'holiday', name: 'Bali with friends', target: 300000, current: 40000, date: 10, contrib: 5000, freq: 'fortnightly', priority: 3 }],
      lessons: ['payslip-1', 'budgeting-1', 'debt-1', 'scams-1'], history: { assets: 2600000, debt: 2100000, super: 2300000, savings: 90000 } },
    { id: ID.raj, email: 'raj@southerncross.example', name: 'Raj Patel', employer: 'southerncross',
      profile: { age: 41, relationship: 'partnered', employment: 'full_time', income_type: 'gross', gross_income_cents: 10500000, net_income_cents: 300000, pay_frequency: 'fortnightly', household_income_cents: 16500000, partner_income_cents: 180000, dependants: 2, housing: 'mortgage', home_value_cents: 82000000, mortgage_balance_cents: 52000000, housing_cost_cents: 155000, savings_cents: 1800000, investments_cents: 1200000, super_balance_cents: 16000000, employer_super_pct: 12, retirement_age: 65, confidence: 3, topics: ['mortgages', 'super', 'insurance'], goals: ['education', 'mortgage'], demo: true },
      income: [['Salary and wages', 'Take-home pay', 300000, 'fortnightly'], ['Additional household income', 'Partner income (part-time)', 180000, 'fortnightly']],
      expenses: [['Mortgage or rent', 'Home loan', 155000, 'fortnightly'], ['Groceries', 'Groceries', 38000, 'weekly'], ['Childcare', 'Before and after school care', 42000, 'fortnightly'], ['Education expenses', 'School fees and uniforms', 380000, 'annually'], ['Utilities', 'Power, gas, water', 95000, 'quarterly'], ['Transport', 'Fuel and tolls', 15000, 'weekly'], ['Insurance premiums', 'Home, contents and cars', 340000, 'annually'], ['Medical expenses', 'Private health', 52000, 'monthly'], ['Subscriptions', 'Phones, internet, streaming', 22000, 'monthly'], ['Entertainment', 'Family activities', 15000, 'weekly'], ['Holidays', 'Annual holiday', 600000, 'annually'], ['Savings contributions', 'Education fund', 30000, 'fortnightly']],
      debts: [{ kind: 'mortgage', name: 'Home loan', balance: 52000000, rate: 6.14, min: 335000 }, { kind: 'car_loan', name: 'Family car', balance: 1800000, rate: 7.5, min: 52000 }],
      supers: [{ fund: 'Harbour Industry Super (demo fund)', balance: 16000000, ss: 0, option: 'Balanced', beneficiary: 'non_binding' }],
      goals: [{ kind: 'education', name: "Kids' high school fund", target: 3000000, current: 650000, date: 60, contrib: 30000, freq: 'fortnightly', priority: 1 }, { kind: 'mortgage', name: 'Extra off the home loan', target: 5000000, current: 800000, date: 72, contrib: 50000, freq: 'monthly', priority: 2 }],
      lessons: ['mortgages-1', 'super-basics-1', 'insurance-1', 'budgeting-1', 'budgeting-2'], history: { assets: 105000000, debt: 55500000, super: 14500000, savings: 1300000 } },
    { id: ID.helen, email: 'helen@wattlegrove.example', name: 'Helen Barker', employer: 'wattlegrove',
      profile: { age: 58, relationship: 'partnered', employment: 'full_time', income_type: 'gross', gross_income_cents: 9800000, net_income_cents: 290000, pay_frequency: 'fortnightly', household_income_cents: 14000000, partner_income_cents: 120000, dependants: 0, housing: 'mortgage', home_value_cents: 68000000, mortgage_balance_cents: 6000000, housing_cost_cents: 90000, savings_cents: 3500000, investments_cents: 2000000, super_balance_cents: 41000000, employer_super_pct: 12, extra_super_annual_cents: 600000, retirement_age: 65, confidence: 3, topics: ['retirement', 'ttr', 'centrelink'], goals: ['fewer_hours', 'retire'], demo: true },
      income: [['Salary and wages', 'Take-home pay (nursing)', 290000, 'fortnightly'], ['Additional household income', 'Partner income', 120000, 'fortnightly']],
      expenses: [['Mortgage or rent', 'Home loan', 90000, 'fortnightly'], ['Groceries', 'Groceries', 26000, 'weekly'], ['Utilities', 'Power, gas, water', 85000, 'quarterly'], ['Transport', 'Fuel and car costs', 9000, 'weekly'], ['Insurance premiums', 'Home, contents and car', 290000, 'annually'], ['Medical expenses', 'Private health', 48000, 'monthly'], ['Holidays', 'Caravan trips', 800000, 'annually'], ['Entertainment', 'Dining and grandchildren', 12000, 'weekly'], ['Investment contributions', 'Share portfolio top-up', 50000, 'monthly']],
      debts: [{ kind: 'mortgage', name: 'Home loan', balance: 6000000, rate: 5.89, min: 195000 }],
      supers: [{ fund: 'Riverbend Super (demo fund)', balance: 41000000, ss: 600000, option: 'Balanced', beneficiary: 'binding' }, { fund: 'Old employer fund (demo)', balance: 2300000, ss: 0, option: 'MySuper default', beneficiary: 'unknown' }],
      goals: [{ kind: 'mortgage', name: 'Mortgage gone before 62', target: 6000000, current: 0, date: 44, contrib: 195000, freq: 'monthly', priority: 1 }, { kind: 'fewer_hours', name: 'Cash buffer for 3-day weeks', target: 3000000, current: 1200000, date: 40, contrib: 60000, freq: 'monthly', priority: 2 }],
      lessons: ['retirement-prep-1', 'ttr-1', 'centrelink-1', 'estate-1', 'super-basics-1', 'super-basics-2'], history: { assets: 148000000, debt: 8200000, super: 40000000, savings: 2600000 } },
    { id: ID.tom, email: 'tom@bluestone.example', name: 'Tom Reilly', employer: 'bluestone',
      profile: { age: 34, relationship: 'partnered', employment: 'full_time', income_type: 'gross', gross_income_cents: 9200000, net_income_cents: 270000, pay_frequency: 'weekly', household_income_cents: 15000000, partner_income_cents: 210000, dependants: 0, housing: 'renting', housing_cost_cents: 65000, savings_cents: 5200000, investments_cents: 0, super_balance_cents: 8800000, employer_super_pct: 12, retirement_age: 65, confidence: 3, topics: ['first-home', 'mortgages'], goals: ['home'], demo: true },
      income: [['Salary and wages', 'Take-home pay', 135000, 'weekly'], ['Additional household income', 'Partner take-home', 210000, 'fortnightly']],
      expenses: [['Mortgage or rent', 'Rent', 65000, 'weekly'], ['Groceries', 'Groceries', 25000, 'weekly'], ['Utilities', 'Power and internet', 60000, 'quarterly'], ['Transport', 'Ute fuel', 12000, 'weekly'], ['Vehicle repayments', 'Ute loan', 78000, 'monthly'], ['Entertainment', 'Footy and dinners', 10000, 'weekly'], ['Savings contributions', 'Home deposit', 80000, 'fortnightly']],
      debts: [{ kind: 'car_loan', name: 'Ute loan', balance: 2400000, rate: 9.2, min: 78000 }],
      supers: [{ fund: 'BuildSafe Super (demo fund)', balance: 8800000, ss: 0, option: 'High growth', beneficiary: 'unknown' }],
      goals: [{ kind: 'home', name: 'Home deposit (Perth)', target: 12000000, current: 5200000, date: 30, contrib: 80000, freq: 'fortnightly', priority: 1 }],
      lessons: ['first-home-1'], history: { assets: 10500000, debt: 3000000, super: 7600000, savings: 2800000 } },
    { id: ID.grace, email: 'grace@meridian.example', name: 'Grace Whitfield', employer: 'meridian',
      profile: { age: 63, relationship: 'single', employment: 'full_time', income_type: 'gross', gross_income_cents: 16500000, net_income_cents: 1000000, pay_frequency: 'monthly', household_income_cents: 16500000, dependants: 0, housing: 'own', home_value_cents: 140000000, savings_cents: 9000000, investments_cents: 22000000, super_balance_cents: 78000000, employer_super_pct: 12, extra_super_annual_cents: 1500000, retirement_age: 65, confidence: 4, topics: ['retirement', 'centrelink', 'estate'], goals: ['retire'], demo: true },
      income: [['Salary and wages', 'Take-home pay', 1000000, 'monthly'], ['Additional household income', 'Dividends', 450000, 'quarterly']],
      expenses: [['Groceries', 'Groceries', 20000, 'weekly'], ['Utilities', 'Rates, power, water', 160000, 'quarterly'], ['Insurance premiums', 'Home and contents', 250000, 'annually'], ['Medical expenses', 'Private health', 45000, 'monthly'], ['Holidays', 'Travel', 1500000, 'annually'], ['Entertainment', 'Theatre and dining', 18000, 'weekly'], ['Transport', 'Car running costs', 8000, 'weekly']],
      debts: [],
      supers: [{ fund: 'Harbour Industry Super (demo fund)', balance: 78000000, ss: 1500000, option: 'Balanced', beneficiary: 'binding' }],
      goals: [{ kind: 'retire', name: 'Retire at 65 with a year of cash set aside', target: 9000000, current: 9000000, date: 20, contrib: 0, freq: 'monthly', priority: 1 }],
      lessons: ['retirement-prep-1', 'centrelink-1', 'estate-1', 'scams-1', 'super-basics-1'], history: { assets: 230000000, debt: 0, super: 72000000, savings: 7500000 } },
  ];
}

async function persona(q: Q, p: Persona, employerId: string) {
  await q(`insert into fin_profiles (user_id, data, completed_at, updated_at) values ($1,$2, now() - interval '50 days', now() - interval '2 days')`, [p.id, JSON.stringify(p.profile)]);
  for (const [cat, label, amt, f] of p.income) await q(`insert into budget_items (user_id, kind, category, label, amount_cents, frequency) values ($1,'income',$2,$3,$4,$5)`, [p.id, cat, label, amt, f]);
  let d = 3;
  for (const [cat, label, amt, f] of p.expenses) await q(`insert into budget_items (user_id, kind, category, label, amount_cents, frequency, next_due) values ($1,'expense',$2,$3,$4,$5, current_date + $6::int)`, [p.id, cat, label, amt, f, (d = (d * 7) % 27 + 1)]);
  for (const x of p.debts) await q(`insert into debts (id, user_id, kind, name, balance_cents, rate_pct, min_repayment_cents) values (coalesce($1::uuid, gen_random_uuid()), $2,$3,$4,$5,$6,$7)`, [x.id || null, p.id, x.kind, x.name, x.balance, x.rate, x.min]);
  for (const s of p.supers) await q(`insert into super_accounts (id, user_id, fund_name, balance_cents, salary_sacrifice_annual_cents, investment_option, beneficiary_status, admin_fee_annual_cents, investment_fee_pct, insurance_premium_annual_cents)
    values (coalesce($1::uuid, gen_random_uuid()), $2,$3,$4,$5,$6,$7, 7800, 0.62, 42000)`, [s.id || null, p.id, s.fund, s.balance, s.ss, s.option, s.beneficiary]);
  for (const g of p.goals) await q(`insert into goals (id, user_id, kind, name, target_cents, current_cents, target_date, contribution_cents, contribution_frequency, priority)
    values (coalesce($1::uuid, gen_random_uuid()), $2,$3,$4,$5,$6, (date_trunc('month', current_date) + ($7 || ' months')::interval)::date, $8,$9,$10)`, [g.id || null, p.id, g.kind, g.name, g.target, g.current, String(g.date), g.contrib, g.freq, g.priority]);
  for (const l of p.lessons) await q(`insert into learning_progress (user_id, lesson_id, completed_at) values ($1,$2, now() - interval '10 days')`, [p.id, l]);
  await q(`insert into pulse_responses (user_id, employer_id, score) values ($1,$2,4)`, [p.id, employerId]);
  // 12 months of history, trending from the earlier position to today's
  const cash = p.profile.savings_cents || 0, inv = p.profile.investments_cents || 0, home = p.profile.home_value_cents || 0;
  const superNow = p.supers.reduce((s, x) => s + x.balance, 0), debtNow = p.debts.reduce((s, x) => s + x.balance, 0);
  const assetsNow = cash + inv + home + superNow;
  const monthlyExp = p.expenses.reduce((s, [, , a, f]) => s + convert(a, f as any, 'monthly'), 0);
  for (let m = 12; m >= 1; m--) {
    const t = (12 - m) / 12, wob = 1 + Math.sin(m * 1.7) * 0.012;
    await q(`insert into snapshots (user_id, month, assets_cents, liabilities_cents, super_cents, savings_cents, debt_cents, spending_cents) values ($1, (date_trunc('month', current_date) - ($2 || ' months')::interval)::date, $3,$4,$5,$6,$4,$7)`,
      [p.id, String(m), Math.round((p.history.assets + (assetsNow - p.history.assets) * t) * wob), Math.round(p.history.debt + (debtNow - p.history.debt) * t), Math.round(p.history.super + (superNow - p.history.super) * t), Math.round(p.history.savings + (cash - p.history.savings) * t), Math.round(monthlyExp * (0.92 + ((m * 37) % 17) / 100))]);
  }
  // ~4 months of fictional transactions
  const r = rng(p.id.charCodeAt(p.id.length - 1));
  for (let back = 120; back >= 0; back -= 1) {
    for (const [cat, label, amt, f] of p.expenses) {
      const per = { weekly: 7, fortnightly: 14, monthly: 30, quarterly: 91, annually: 365 }[f]!;
      if (per > 120 || back % per !== (label.length % per)) continue;
      const v = ['Groceries', 'Entertainment', 'Transport'].includes(cat) ? Math.round(amt * (0.75 + r() * 0.5)) : amt;
      await q(`insert into transactions (user_id, date, description, category, amount_cents, source) values ($1, current_date - $2::int, $3, $4, $5, 'manual')`, [p.id, back, label, cat, -v]);
    }
    for (const [cat, label, amt, f] of p.income) {
      const per = { weekly: 7, fortnightly: 14, monthly: 30, quarterly: 91, annually: 365 }[f]!;
      if (back % per !== 2) continue;
      await q(`insert into transactions (user_id, date, description, category, amount_cents, source) values ($1, current_date - $2::int, $3, $4, $5, 'manual')`, [p.id, back, label, cat, amt]);
    }
  }
  await q(`insert into consents (user_id, kind, granted) values ($1,'marketing',false)`, [p.id]);
}
