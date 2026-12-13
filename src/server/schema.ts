// Database schema with row-level security.
// Every request runs inside a transaction as the non-privileged role `app_user`
// with app.uid / app.role / app.employer set from the verified session.
// The application never queries private tables as a privileged role.

export const SCHEMA = /* sql */ `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'app_user') then
    create role app_user nologin nobypassrls;
  end if;
end $$;

create or replace function app_uid() returns uuid language sql stable as
  $f$ select nullif(current_setting('app.uid', true), '')::uuid $f$;
create or replace function app_role() returns text language sql stable as
  $f$ select coalesce(nullif(current_setting('app.role', true), ''), 'anon') $f$;
create or replace function app_employer() returns uuid language sql stable as
  $f$ select nullif(current_setting('app.employer', true), '')::uuid $f$;

-- ===================== Shared / commercial =====================
create table if not exists plans (
  id text primary key, name text not null, tagline text,
  price_per_seat_cents int not null, min_monthly_cents int not null,
  annual_discount_pct numeric not null default 10, features jsonb not null default '[]',
  custom_pricing boolean not null default false, sort int not null default 0
);

create table if not exists employers (
  id uuid primary key default gen_random_uuid(),
  name text not null, industry text, abn text, state text,
  plan_id text references plans(id), seats int not null default 10,
  billing text not null default 'monthly', status text not null default 'trial',
  trial_ends date, brand_color text default '#1F4D3A', logo_text text,
  welcome_message text, benefit_info text,
  is_demo boolean not null default true, created_at timestamptz not null default now()
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null, name text not null,
  role text not null check (role in ('owner','employer_admin','employee','adviser','educator')),
  password_hash text not null, mfa_secret text,
  is_demo boolean not null default true, created_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key, user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(), expires_at timestamptz not null
);

create table if not exists employer_admins (
  user_id uuid references users(id) on delete cascade, employer_id uuid references employers(id) on delete cascade,
  primary key (user_id, employer_id)
);

create table if not exists employments (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references employers(id) on delete cascade,
  user_id uuid references users(id) on delete set null,
  invite_email text not null, invite_token_hash text,
  status text not null default 'invited' check (status in ('invited','active','ended')),
  invited_at timestamptz not null default now(), activated_at timestamptz, ended_at timestamptz
);

create table if not exists announcements (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references employers(id) on delete cascade,
  title text not null, body text not null, kind text not null default 'announcement',
  event_date date, created_at timestamptz not null default now()
);

create table if not exists invoices (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references employers(id) on delete cascade,
  period text not null, seats int not null, plan_id text, amount_cents int not null,
  status text not null default 'demo', created_at timestamptz not null default now()
);

create table if not exists demo_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null, company text not null, email text not null, employees int, message text,
  created_at timestamptz not null default now()
);

create table if not exists audit_log (
  id bigserial primary key, at timestamptz not null default now(),
  actor_id uuid, actor_role text, action text not null, target text, detail jsonb
);

-- ===================== Content =====================
create table if not exists courses (
  id text primary key, title text not null, summary text not null, stages text[] not null default '{}',
  minutes int not null default 10, sort int not null default 0, published boolean not null default true
);
create table if not exists lessons (
  id text primary key, course_id text references courses(id) on delete cascade, sort int not null default 0,
  title text not null, body text not null, quiz jsonb
);
create table if not exists reg_params (
  id uuid primary key default gen_random_uuid(),
  key text not null, label text not null, value text not null, unit text,
  effective_from date not null, source_url text, source_name text,
  status text not null default 'pending_verification' check (status in ('draft','pending_verification','approved','superseded')),
  version int not null default 1, created_by uuid, approved_by uuid, created_at timestamptz not null default now()
);

-- ===================== Advisers =====================
create table if not exists adviser_orgs (
  id uuid primary key default gen_random_uuid(), name text not null, afsl text,
  ownership_disclosure text not null, fee_disclosure text not null, is_affiliated boolean not null default false
);
create table if not exists advisers (
  user_id uuid primary key references users(id) on delete cascade, org_id uuid references adviser_orgs(id)
);

-- ===================== Employee-private =====================
create table if not exists fin_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  data jsonb not null default '{}', completed_at timestamptz, updated_at timestamptz not null default now()
);
create table if not exists budget_items (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('income','expense')), category text not null, label text not null,
  amount_cents int not null check (amount_cents >= 0),
  frequency text not null check (frequency in ('weekly','fortnightly','monthly','quarterly','annually')),
  next_due date, source text not null default 'manual', updated_at timestamptz not null default now()
);
create table if not exists transactions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
  date date not null, description text not null, category text not null, amount_cents int not null,
  source text not null default 'manual', created_at timestamptz not null default now()
);
create table if not exists goals (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
  kind text not null, name text not null, target_cents int not null, current_cents int not null default 0,
  target_date date, contribution_cents int not null default 0, contribution_frequency text not null default 'monthly',
  priority int not null default 2, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists debts (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
  kind text not null, name text not null, balance_cents int not null, rate_pct numeric not null default 0,
  min_repayment_cents int not null default 0, repayment_frequency text not null default 'monthly',
  source text not null default 'manual', updated_at timestamptz not null default now()
);
create table if not exists super_accounts (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
  fund_name text not null, balance_cents int not null default 0, employer_contrib_pct numeric not null default 12,
  personal_contrib_annual_cents int not null default 0, salary_sacrifice_annual_cents int not null default 0,
  investment_option text, admin_fee_annual_cents int not null default 0, investment_fee_pct numeric not null default 0,
  insurance_premium_annual_cents int not null default 0, beneficiary_status text not null default 'unknown',
  source text not null default 'manual', updated_at timestamptz not null default now()
);
create table if not exists snapshots (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
  month date not null, assets_cents bigint not null, liabilities_cents bigint not null,
  super_cents bigint not null, savings_cents bigint not null, debt_cents bigint not null, spending_cents bigint not null default 0,
  unique (user_id, month)
);
create table if not exists learning_progress (
  user_id uuid not null references users(id) on delete cascade, lesson_id text not null references lessons(id) on delete cascade,
  completed_at timestamptz not null default now(), quiz_score int, primary key (user_id, lesson_id)
);
create table if not exists pulse_responses (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
  employer_id uuid not null references employers(id) on delete cascade, score int not null check (score between 1 and 5),
  created_at timestamptz not null default now()
);
create table if not exists consents (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('account','collection_notice','adviser_sharing','marketing','integration')),
  granted boolean not null, detail jsonb, created_at timestamptz not null default now(), withdrawn_at timestamptz
);
create table if not exists adviser_requests (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
  org_id uuid not null references adviser_orgs(id), topics text[] not null, preferred_contact text, preferred_times text,
  message text, shared jsonb not null default '{}', consent_id uuid references consents(id),
  status text not null default 'requested' check (status in ('requested','scheduled','completed','declined')),
  appointment_at timestamptz, adviser_note text,
  created_at timestamptz not null default now(), withdrawn_at timestamptz
);
create table if not exists data_requests (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('export','correction','deletion')), detail text,
  status text not null default 'received', created_at timestamptz not null default now()
);

-- ===================== Grants =====================
grant usage on schema public to app_user;
grant select on plans, courses, lessons, reg_params, adviser_orgs to app_user;
grant update on plans to app_user;
grant insert, update on courses, lessons, reg_params to app_user;
grant select, update on employers to app_user;
grant select on users to app_user;
grant select on employer_admins, advisers to app_user;
grant select, insert, update on employments to app_user;
grant select, insert, delete on announcements to app_user;
grant select on invoices to app_user;
grant select, insert on demo_requests to app_user;
grant insert on audit_log to app_user;
grant select on audit_log to app_user;
grant usage on sequence audit_log_id_seq to app_user;
grant select, insert, update, delete on fin_profiles, budget_items, transactions, goals, debts, super_accounts,
  snapshots, learning_progress, pulse_responses, consents, adviser_requests, data_requests to app_user;

-- ===================== Row-level security =====================
do $$ declare t text; begin
  foreach t in array array['plans','employers','users','sessions','employer_admins','employments','announcements','invoices',
    'demo_requests','audit_log','courses','lessons','reg_params','adviser_orgs','advisers','fin_profiles','budget_items',
    'transactions','goals','debts','super_accounts','snapshots','learning_progress','pulse_responses','consents',
    'adviser_requests','data_requests'] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
  end loop;
end $$;
-- sessions has NO policies: only the trusted auth layer (table owner, outside app_user) touches it.

drop policy if exists plans_read on plans;
create policy plans_read on plans for select using (true);
drop policy if exists plans_owner on plans;
create policy plans_owner on plans for update using (app_role() = 'owner') with check (app_role() = 'owner');

drop policy if exists employers_read on employers;
create policy employers_read on employers for select using (
  app_role() = 'owner'
  or (app_role() = 'employer_admin' and id = app_employer())
  or (app_role() = 'employee' and id in (select employer_id from employments where user_id = app_uid() and status = 'active'))
);
drop policy if exists employers_update on employers;
create policy employers_update on employers for update
  using ((app_role() = 'employer_admin' and id = app_employer()) or app_role() = 'owner')
  with check ((app_role() = 'employer_admin' and id = app_employer()) or app_role() = 'owner');

-- users: everyone sees only themselves. Names of advisers are exposed through adviser_directory().
drop policy if exists users_self on users;
create policy users_self on users for select using (id = app_uid());

drop policy if exists ea_self on employer_admins;
create policy ea_self on employer_admins for select using (user_id = app_uid());
drop policy if exists adv_self on advisers;
create policy adv_self on advisers for select using (user_id = app_uid());

-- employments: seat management only (email + status). No financial data lives here.
drop policy if exists emp_admin on employments;
create policy emp_admin on employments for all
  using (app_role() = 'employer_admin' and employer_id = app_employer())
  with check (app_role() = 'employer_admin' and employer_id = app_employer());
drop policy if exists emp_owner on employments;
create policy emp_owner on employments for select using (app_role() = 'owner');
drop policy if exists emp_self on employments;
create policy emp_self on employments for select using (app_role() = 'employee' and user_id = app_uid());

drop policy if exists ann_admin on announcements;
create policy ann_admin on announcements for all
  using (app_role() = 'employer_admin' and employer_id = app_employer())
  with check (app_role() = 'employer_admin' and employer_id = app_employer());
drop policy if exists ann_employee on announcements;
create policy ann_employee on announcements for select using (
  app_role() = 'employee' and employer_id in (select employer_id from employments where user_id = app_uid() and status = 'active'));

drop policy if exists inv_read on invoices;
create policy inv_read on invoices for select using (
  app_role() = 'owner' or (app_role() = 'employer_admin' and employer_id = app_employer()));

drop policy if exists dr_insert on demo_requests;
create policy dr_insert on demo_requests for insert with check (true);
drop policy if exists dr_owner on demo_requests;
create policy dr_owner on demo_requests for select using (app_role() = 'owner');

drop policy if exists audit_insert on audit_log;
create policy audit_insert on audit_log for insert with check (actor_id is not distinct from app_uid());
drop policy if exists audit_owner on audit_log;
create policy audit_owner on audit_log for select using (app_role() = 'owner' or actor_id = app_uid());

drop policy if exists courses_read on courses;
create policy courses_read on courses for select using (published or app_role() in ('educator','owner'));
drop policy if exists courses_write on courses;
create policy courses_write on courses for all using (app_role() in ('educator','owner')) with check (app_role() in ('educator','owner'));
drop policy if exists lessons_read on lessons;
create policy lessons_read on lessons for select using (true);
drop policy if exists lessons_write on lessons;
create policy lessons_write on lessons for all using (app_role() in ('educator','owner')) with check (app_role() in ('educator','owner'));

drop policy if exists rp_read on reg_params;
create policy rp_read on reg_params for select using (true);
-- educators propose; only the platform owner (compliance) can approve
drop policy if exists rp_insert on reg_params;
create policy rp_insert on reg_params for insert with check (app_role() in ('educator','owner') and status in ('draft','pending_verification'));
drop policy if exists rp_update on reg_params;
create policy rp_update on reg_params for update using (app_role() in ('educator','owner'))
  with check (app_role() = 'owner' or status in ('draft','pending_verification'));

drop policy if exists ao_read on adviser_orgs;
create policy ao_read on adviser_orgs for select using (true);

-- ===== Private employee tables: ONLY the employee who owns the row. No employer, owner or educator policy exists. =====
do $$ declare t text; begin
  foreach t in array array['fin_profiles','budget_items','transactions','goals','debts','super_accounts','snapshots',
    'learning_progress','pulse_responses','consents','data_requests'] loop
    execute format('drop policy if exists %I on %I', t || '_owner_only', t);
    execute format('create policy %I on %I for all using (user_id = app_uid() and app_role() = ''employee'') with check (user_id = app_uid() and app_role() = ''employee'')', t || '_owner_only', t);
  end loop;
end $$;

-- adviser requests: the employee, and the chosen adviser organisation while consent is active.
drop policy if exists ar_employee on adviser_requests;
create policy ar_employee on adviser_requests for all
  using (user_id = app_uid() and app_role() = 'employee') with check (user_id = app_uid() and app_role() = 'employee');
drop policy if exists ar_adviser_read on adviser_requests;
create policy ar_adviser_read on adviser_requests for select using (
  app_role() = 'adviser' and withdrawn_at is null and org_id in (select org_id from advisers where user_id = app_uid()));
drop policy if exists ar_adviser_update on adviser_requests;
create policy ar_adviser_update on adviser_requests for update using (
  app_role() = 'adviser' and withdrawn_at is null and org_id in (select org_id from advisers where user_id = app_uid()))
  with check (app_role() = 'adviser' and withdrawn_at is null);

-- ===================== Aggregate reporting functions =====================
-- SECURITY DEFINER functions are the ONLY path from private data to employer/owner views.
-- They check the caller's role themselves and return only suppressed, rounded counts.
create or replace function safe_count(n bigint) returns int language sql immutable as
  $f$ select case when n < 5 then null else (round(n / 5.0) * 5)::int end $f$;

create or replace function employer_engagement(emp uuid) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  active int; invited int; seats int; result jsonb; cohort uuid[];
begin
  if app_role() <> 'employer_admin' or app_employer() is distinct from emp then
    raise exception 'not permitted' using errcode = '42501';
  end if;
  select e.seats into seats from employers e where e.id = emp;
  select count(*) filter (where status = 'active'), count(*) filter (where status = 'invited')
    into active, invited from employments where employer_id = emp;
  select array_agg(user_id) into cohort from employments where employer_id = emp and status = 'active';
  result := jsonb_build_object('seats', seats, 'active', active, 'invited', invited, 'min_cohort', 10, 'min_cell', 5, 'round_to', 5);
  if active < 10 then
    return result || jsonb_build_object('suppressed', true,
      'reason', 'Fewer than 10 active employees. Engagement reporting is withheld to protect individual privacy.');
  end if;
  return result || jsonb_build_object('suppressed', false,
    'profiles_completed', safe_count((select count(*) from fin_profiles where user_id = any(cohort) and completed_at is not null)),
    'using_budget', safe_count((select count(distinct user_id) from budget_items where user_id = any(cohort))),
    'with_goals', safe_count((select count(distinct user_id) from goals where user_id = any(cohort))),
    'learners', safe_count((select count(distinct user_id) from learning_progress where user_id = any(cohort))),
    'lessons_completed', safe_count((select count(*) from learning_progress where user_id = any(cohort))),
    'course_popularity', coalesce((select jsonb_agg(x order by x->>'title') from (
        select jsonb_build_object('title', c.title, 'learners', safe_count(count(distinct lp.user_id))) x
        from learning_progress lp join lessons l on l.id = lp.lesson_id join courses c on c.id = l.course_id
        where lp.user_id = any(cohort) group by c.title having count(distinct lp.user_id) >= 5) s), '[]'::jsonb),
    'pulse_responses', safe_count((select count(*) from pulse_responses where employer_id = emp and user_id = any(cohort))),
    'pulse_average', (select case when count(*) >= 5 then round(avg(score)::numeric, 1) end
        from pulse_responses where employer_id = emp and user_id = any(cohort))
  );
end $f$;

create or replace function owner_metrics() returns jsonb
language plpgsql security definer set search_path = public as $f$
begin
  if app_role() <> 'owner' then raise exception 'not permitted' using errcode = '42501'; end if;
  return jsonb_build_object(
    'employers', (select count(*) from employers),
    'trials', (select count(*) from employers where status = 'trial'),
    'paying', (select count(*) from employers where status = 'active'),
    'seats', (select coalesce(sum(seats),0) from employers),
    'active_accounts', (select count(*) from employments where status = 'active'),
    'invited_accounts', (select count(*) from employments where status = 'invited'),
    'profiles_completed', safe_count((select count(*) from fin_profiles where completed_at is not null)),
    'learners', safe_count((select count(distinct user_id) from learning_progress)),
    'adviser_requests_total', safe_count((select count(*) from adviser_requests)),
    'adviser_requests_by_topic', coalesce((select jsonb_object_agg(t, safe_count(n)) from (
        select unnest(topics) t, count(*) n from adviser_requests group by 1 having count(*) >= 5) s), '{}'::jsonb),
    'demo_requests', (select count(*) from demo_requests),
    'by_plan', coalesce((select jsonb_object_agg(coalesce(plan_id,'none'), jsonb_build_object('employers', n, 'seats', s)) from (
        select plan_id, count(*) n, sum(seats) s from employers group by plan_id) p), '{}'::jsonb)
  );
end $f$;

-- Directory of adviser organisations with ownership disclosure (no private data).
revoke all on function employer_engagement(uuid) from public;
revoke all on function owner_metrics() from public;
grant execute on function employer_engagement(uuid), owner_metrics(), safe_count(bigint), app_uid(), app_role(), app_employer() to app_user;
`;
