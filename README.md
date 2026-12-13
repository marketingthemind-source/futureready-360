# FutureReady 360 (Phase 1 prototype)

Employee financial wellbeing and retirement platform, powered by Choose Wealth Financial Group.
**Prototype with entirely fictional data. Not financial advice. Not approved for production.**

## What's here
- `src/server/schema.ts` – Postgres schema and **row-level security** (forced on every table). Employee-private tables have one policy: the owning employee only. Employers and the platform owner reach private data only through `employer_engagement()` / `owner_metrics()`, which check the caller and return suppressed (min cohort 10, cells < 5 hidden) and rounded (to 5) counts.
- `src/server/db.ts` – every request runs in a transaction as the unprivileged `app_user` role with `app.uid / app.role / app.employer` set from the verified session.
- `src/server/app.ts` – the HTTP API (framework-free `fetch(Request) → Response`), five roles.
- `src/server/auth.ts` – PBKDF2 passwords, hashed session tokens, TOTP MFA.
- `src/shared/finance.ts` – deterministic calculation engine (budgets, debts, goals, billing, forecasts). No AI in calculations.
- `src/client/` – React app (marketing site, employee, employer, owner, adviser and educator portals).
- `tests/` – `isolation.test.ts` proves employers cannot read or change employee records over HTTP **or** at the database layer; `finance.test.ts` covers the calculators.
- `DEVELOPMENT_CHECKLIST.md` – completed vs demo-only vs planned vs regulatory-approval-required.

## Run it
```bash
npm install
npm test                 # 45 tests
npm start                # builds the client, serves API + app on http://localhost:8787 (data in ./data/pg)
npm run build:preview    # self-contained browser build (API + Postgres run in the page via PGlite)
```
Demo accounts use the password `Demo-Password-2026` (see the app's Demo accounts page).

## Two ways it runs
1. **Server mode** (`npm start`): real HTTP API; Postgres (embedded PGlite on disk) with the same schema. For production, run the same schema/policies on managed Postgres in an Australian region (e.g. Supabase Sydney) with backups, monitoring, separate dev/test/prod and secrets kept server-side.
2. **Browser preview** (`npm run build:preview`): the same API handlers and the same Postgres RLS run inside the page. Good for demos; it is not a security boundary because the viewer controls their own browser.

Requires independent legal, privacy (APP/NDB), security and AFSL review before any production use.
