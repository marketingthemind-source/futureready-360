# FutureReady 360: development checklist

Generated from `src/shared/checklist.ts` (also shown in the app at #roadmap).

✅ Completed and working  
🟡 Working, demonstration only  
🔵 Planned integration or phase  
⛔ Requires regulatory or professional approval

## Phase 1 build (section 28)

- ✅ **Public marketing website**: Employer and employee sections, pricing, privacy, FAQ, request a demonstration, start a trial.
- ✅ **Employer registration**: Creates the employer, an administrator account and a 30-day trial.
- ✅ **Employee registration**: By invitation link or code, with privacy collection notice shown and recorded before any data is collected.
- ✅ **Secure authentication and permissions**: PBKDF2-hashed passwords, hashed session tokens, 12-hour sessions, optional TOTP multi-factor authentication, five separate roles.
- ✅ **Database-level access controls**: Postgres row-level security, forced on every table. Employee-private tables have a single policy: the owning employee only.
- ✅ **Personal financial dashboard (My Financial Life)**: Assets, liabilities, net worth, cash flow, emergency savings, super, debts, goals, trend charts, weekly/fortnightly/monthly/annual views, last-updated stamp, estimate vs verified labels, transparent progress checklist.
- ✅ **Budgeting and cash flow**: All listed categories, recurring and irregular bills, budget calendar, budget vs actual, cash flow simulator, manual transactions and CSV import.
- ✅ **Financial goals (My Future Goals)**: Target, current, date, frequency, progress, estimated completion, priority, interactive modelling, milestone celebrations with an essentials-first reminder.
- ✅ **Debt management**: All listed debt types, snowball vs avalanche vs minimum comparison, extra repayment scenarios, debt-free date, interest saved, National Debt Helpline links.
- ✅ **Manual superannuation tracking**: Multiple accounts, contributions, fees, insurance premiums, beneficiary status, education topics.
- ✅ **Financial education resources (FutureReady Academy)**: 16 courses with lessons, quizzes and life-stage pathways. Educators can add courses and lessons.
- ✅ **Aggregate employer dashboard**: Seats, activation, adoption and learning participation with minimum cohort of 10, cells under 5 suppressed, counts rounded to 5, no slicing filters.
- 🟡 **Employer subscription billing**: Plans, seats, monthly/annual billing, minimums and invoices are calculated and stored. Stripe is not connected: no card is charged.
- ✅ **Optional adviser appointment requests**: Exact preview of what is shared, with whom and why; separate consent record; withdrawal removes the adviser's access.

## Initial demonstration (section 29)

- ✅ **Five fictional demonstration employers**: Manufacturing, transport and logistics, healthcare, construction, professional services.
- ✅ **Fictional employee profiles**: 47 employees, including five detailed personas aged 26 to 63.
- ✅ **Separate demo accounts for employee, employer, owner, adviser and educator**
- ✅ **Records persist after page refresh**: Hosted mode: Postgres on disk. Browser preview: saved privately to the viewer's account storage.
- ✅ **Automated test that employers cannot access individual employee records, including direct API requests**: tests/isolation.test.ts, plus a live Privacy proof page in the employer portal.
- ✅ **Demonstration data and unapproved calculator outputs labelled**
- ✅ **No simulated banking, super or payroll integration is presented as live**

## Demonstration-only behaviour

- 🟡 **Invitation emails**: Invitation links are shown on screen to copy. No email is sent.
- 🟡 **Request a demonstration form**: Stored and visible to the platform owner. No CRM or email notification.
- 🟡 **Workshop bookings**: Employers can post workshops and announcements; no calendar or video integration yet.
- 🟡 **Adviser scheduling**: Advisers can set an appointment time and status. No calendar, video or secure messaging integration.
- 🟡 **Browser preview hosting**: The clickable preview runs the real API and Postgres inside the browser. Its security is real in logic but not a server boundary: production must run the API on a server.
- 🟡 **Commercial metrics without cost data**: Hosting, AI, support and acquisition costs are entered as assumptions in the forecasting tool, not measured.

## Planned integrations and later phases

- 🔵 **Hosting on managed Postgres in an Australian region (for example Supabase Sydney) with backups, monitoring and separate dev/test/prod**
- 🔵 **Stripe subscription billing (test mode first)**
- 🔵 **Transactional email for invitations and reminders**
- 🔵 **Consumer Data Right data through an accredited provider (never banking passwords)**
- 🔵 **Secure document storage with encryption and retention rules**
- 🔵 **Workshop management, recordings and webinar limits (Phase 2)**
- 🔵 **Employee pulse and satisfaction surveys beyond the single demo question**
- 🔵 **AdviserOS 360 integration (Phase 3)**
- 🔵 **Enterprise single sign-on, HR integrations and white-label (Phase 4)**
- 🔵 **Read-only transition period and individual subscription after employment ends**

## Requires regulatory or professional approval before release

- ⛔ **RetireReady 360 retirement projections**: Assess ASIC financial calculator relief and superannuation forecast relief conditions, licensing and disclosure.
- ⛔ **Work Less, Live More transition-to-retirement simulator**: Includes TTR income stream modelling.
- ⛔ **Five-year retirement preparation program**
- ⛔ **Protect My Future disruption scenarios and Request an Insurance Review**: Anti-hawking and insurance advice obligations.
- ⛔ **FutureGuide AI assistant**: Must not give personal advice; approved sources, citations and effective dates.
- ⛔ **Financial health check presentation**
- ⛔ **Regulatory parameter values (SG rate, caps, preservation age)**: Seeded as "pending verification" until a compliance reviewer approves each against its ATO source.
- ⛔ **Choose Wealth adviser disclosures, AFSL details and fee wording**: Demo text and demo AFSL numbers are fictional.
- ⛔ **Independent legal, privacy (APP and NDB), security (penetration test) and AFSL review before production**
