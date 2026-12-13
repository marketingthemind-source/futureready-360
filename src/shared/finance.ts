// Deterministic financial calculation engine.
// All money values are integer cents. No AI is involved in any calculation.
// Every function here is covered by tests/finance.test.ts.

export type Frequency = 'weekly' | 'fortnightly' | 'monthly' | 'quarterly' | 'annually';
export const PER_YEAR: Record<Frequency, number> = {
  weekly: 52, fortnightly: 26, monthly: 12, quarterly: 4, annually: 1,
};

/** Convert an amount at one frequency to another, via annual. */
export function convert(cents: number, from: Frequency, to: Frequency): number {
  return Math.round((cents * PER_YEAR[from]) / PER_YEAR[to]);
}

// ---------- Debts ----------
export interface DebtInput { id: string; name: string; balance: number; ratePct: number; minMonthly: number; }
export interface DebtPlanResult {
  strategy: 'snowball' | 'avalanche' | 'minimum';
  months: number;            // months until all debts cleared (capped)
  totalInterest: number;     // cents
  payoffOrder: { id: string; name: string; month: number }[];
  timeline: { month: number; balance: number }[]; // total balance by month
  feasible: boolean;         // false when repayments never clear the debt
}

const MAX_MONTHS = 600; // 50 years safety cap

/**
 * Simulates monthly repayments. Interest accrues monthly at rate/12.
 * 'minimum' pays only minimums. Snowball directs extra to the smallest balance,
 * avalanche to the highest rate. Freed-up minimums roll into the target debt.
 */
export function debtPlan(debts: DebtInput[], extraMonthly: number, strategy: 'snowball' | 'avalanche' | 'minimum'): DebtPlanResult {
  const ds = debts.filter(d => d.balance > 0).map(d => ({ ...d, bal: d.balance }));
  const budget = ds.reduce((s, d) => s + d.minMonthly, 0) + (strategy === 'minimum' ? 0 : extraMonthly);
  let month = 0, interest = 0;
  const order: DebtPlanResult['payoffOrder'] = [];
  const timeline = [{ month: 0, balance: ds.reduce((s, d) => s + d.bal, 0) }];
  while (ds.some(d => d.bal > 0) && month < MAX_MONTHS) {
    month++;
    for (const d of ds) {
      if (d.bal <= 0) continue;
      const i = Math.round((d.bal * d.ratePct) / 100 / 12);
      d.bal += i; interest += i;
    }
    let available = strategy === 'minimum' ? Infinity : budget;
    // pay minimums
    for (const d of ds) {
      if (d.bal <= 0) continue;
      const p = Math.min(d.bal, d.minMonthly);
      d.bal -= p; if (available !== Infinity) available -= p;
    }
    if (strategy !== 'minimum') {
      const active = ds.filter(d => d.bal > 0).sort((a, b) =>
        strategy === 'snowball' ? a.bal - b.bal || b.ratePct - a.ratePct : b.ratePct - a.ratePct || a.bal - b.bal);
      for (const d of active) {
        if (available <= 0) break;
        const p = Math.min(d.bal, available);
        d.bal -= p; available -= p;
      }
    }
    for (const d of ds) if (d.bal <= 0 && !order.find(o => o.id === d.id)) order.push({ id: d.id, name: d.name, month });
    timeline.push({ month, balance: ds.reduce((s, d) => s + Math.max(0, d.bal), 0) });
  }
  const feasible = !ds.some(d => d.bal > 0);
  return { strategy, months: month, totalInterest: interest, payoffOrder: order, timeline, feasible };
}

// ---------- Goals ----------
export interface GoalProjection { monthsToGoal: number | null; completionDate: string | null; progressPct: number; requiredMonthlyForDate: number | null; }

/** Simple projection with no investment return (cash savings), conservative by design. */
export function projectGoal(targetCents: number, currentCents: number, contribution: number, freq: Frequency, targetDate: string | null, today = new Date()): GoalProjection {
  const remaining = Math.max(0, targetCents - currentCents);
  const monthly = convert(contribution, freq, 'monthly');
  const progressPct = targetCents > 0 ? Math.min(100, Math.round((currentCents / targetCents) * 1000) / 10) : 0;
  const monthsToGoal = remaining === 0 ? 0 : monthly > 0 ? Math.ceil(remaining / monthly) : null;
  let completionDate: string | null = null;
  if (monthsToGoal !== null) completionDate = addMonths(today, monthsToGoal);
  let requiredMonthlyForDate: number | null = null;
  if (targetDate) {
    const m = monthsBetween(today, new Date(targetDate + 'T00:00:00'));
    requiredMonthlyForDate = m > 0 ? Math.ceil(remaining / m) : remaining;
  }
  return { monthsToGoal, completionDate, progressPct, requiredMonthlyForDate };
}

export function addMonths(d: Date, n: number): string {
  const x = new Date(d.getFullYear(), d.getMonth() + n, 1);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-01`;
}
export function monthsBetween(a: Date, b: Date): number {
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
}

// ---------- Cash flow ----------
export interface BudgetLine { kind: 'income' | 'expense'; amount_cents: number; frequency: Frequency; category: string; }
export function monthlyTotals(lines: BudgetLine[]) {
  let income = 0, expenses = 0;
  for (const l of lines) {
    const m = convert(l.amount_cents, l.frequency, 'monthly');
    if (l.kind === 'income') income += m; else expenses += m;
  }
  return { income, expenses, surplus: income - expenses };
}

/** Cash flow simulator: scale income by working-hours ratio and apply % changes. */
export function simulateCashflow(base: { income: number; expenses: number }, opts: { hoursRatio: number; incomeChangePct: number; expenseChangePct: number }) {
  const income = Math.round(base.income * opts.hoursRatio * (1 + opts.incomeChangePct / 100));
  const expenses = Math.round(base.expenses * (1 + opts.expenseChangePct / 100));
  return { income, expenses, surplus: income - expenses };
}

// ---------- Superannuation (education only, unapproved) ----------
/**
 * Generic illustration of super growth. NOT a forecast. Uses a flat net return,
 * contributions tax of 15% on concessional contributions and no fees beyond those given.
 */
export function superIllustration(p: { balance: number; annualSalary: number; sgPct: number; salarySacrificeAnnual: number; years: number; netReturnPct: number; annualFees: number }) {
  const rows: { year: number; balance: number }[] = [{ year: 0, balance: p.balance }];
  let b = p.balance;
  for (let y = 1; y <= p.years; y++) {
    const concessional = Math.round(p.annualSalary * p.sgPct / 100) + p.salarySacrificeAnnual;
    const net = Math.round(concessional * 0.85);
    b = Math.round(b * (1 + p.netReturnPct / 100)) + net - p.annualFees;
    rows.push({ year: y, balance: Math.max(0, b) });
  }
  return rows;
}

// ---------- Subscription billing ----------
export interface PlanPricing { price_per_seat_cents: number; min_monthly_cents: number; annual_discount_pct: number; }
export function subscriptionPrice(plan: PlanPricing, seats: number, billing: 'monthly' | 'annual' = 'monthly') {
  const monthlyRaw = plan.price_per_seat_cents * seats;
  const monthly = Math.max(monthlyRaw, plan.min_monthly_cents);
  const minimumApplied = monthly > monthlyRaw;
  const annual = billing === 'annual' ? Math.round(monthly * 12 * (1 - plan.annual_discount_pct / 100)) : monthly * 12;
  return { monthly, annual, effectiveMonthly: Math.round(annual / 12), minimumApplied, perSeatEffective: seats > 0 ? Math.round(annual / 12 / seats) : 0 };
}

/** Owner forecasting: projects MRR from a growing employer base. */
export function revenueForecast(p: { startEmployers: number; newPerMonth: number; churnPctMonthly: number; avgSeats: number; plan: PlanPricing; months: number }) {
  let employers = p.startEmployers;
  const rows: { month: number; employers: number; mrr: number }[] = [];
  for (let m = 0; m <= p.months; m++) {
    if (m > 0) employers = employers * (1 - p.churnPctMonthly / 100) + p.newPerMonth;
    const per = subscriptionPrice(p.plan, p.avgSeats).monthly;
    rows.push({ month: m, employers: Math.round(employers * 10) / 10, mrr: Math.round(employers * per) });
  }
  return rows;
}

// ---------- Aggregate privacy ----------
export const MIN_COHORT = 10;   // below this many active employees, nothing is reported
export const MIN_CELL = 5;      // any count below this is suppressed
export const ROUND_TO = 5;      // reported counts are rounded to the nearest 5
export function safeCount(n: number): number | null {
  if (n < MIN_CELL) return null;
  return Math.round(n / ROUND_TO) * ROUND_TO;
}

// ---------- Formatting ----------
export function money(cents: number, opts: { decimals?: boolean } = {}) {
  const v = cents / 100;
  return v.toLocaleString('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: opts.decimals ? 2 : 0, minimumFractionDigits: opts.decimals ? 2 : 0 });
}
