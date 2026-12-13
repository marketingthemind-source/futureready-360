import { describe, it, expect } from 'vitest';
import { convert, debtPlan, projectGoal, subscriptionPrice, monthlyTotals, safeCount, simulateCashflow } from '../src/shared/finance';

describe('frequency conversion', () => {
  it('converts via annual amounts', () => {
    expect(convert(100000, 'fortnightly', 'monthly')).toBe(216667);
    expect(convert(120000, 'annually', 'monthly')).toBe(10000);
    expect(convert(1000, 'weekly', 'annually')).toBe(52000);
  });
  it('totals a budget', () => {
    expect(monthlyTotals([{ kind: 'income', amount_cents: 260000, frequency: 'fortnightly', category: '' }, { kind: 'expense', amount_cents: 120000, frequency: 'annually', category: '' }]))
      .toEqual({ income: 563333, expenses: 10000, surplus: 553333 });
  });
});

describe('debt strategies', () => {
  const debts = [
    { id: 'a', name: 'Card', balance: 500000, ratePct: 20, minMonthly: 15000 },
    { id: 'b', name: 'Car', balance: 1000000, ratePct: 8, minMonthly: 25000 },
    { id: 'c', name: 'BNPL', balance: 60000, ratePct: 0, minMonthly: 10000 },
  ];
  it('single debt amortises like a standard loan', () => {
    const r = debtPlan([{ id: 'x', name: 'x', balance: 1000000, ratePct: 12, minMonthly: 22245 }], 0, 'minimum');
    expect(r.months).toBe(60); // $10,000 at 12% for 5 years ≈ $222.44/month, rounded up to the cent
    expect(Math.abs(r.totalInterest - 334640)).toBeLessThan(500);
  });
  it('avalanche never costs more interest than snowball', () => {
    const s = debtPlan(debts, 20000, 'snowball'), a = debtPlan(debts, 20000, 'avalanche'), m = debtPlan(debts, 20000, 'minimum');
    expect(a.totalInterest).toBeLessThanOrEqual(s.totalInterest);
    expect(s.totalInterest).toBeLessThan(m.totalInterest);
    expect(s.payoffOrder[0].id).toBe('c');
    expect(a.feasible && s.feasible).toBe(true);
  });
  it('detects repayments that never clear the debt', () => {
    expect(debtPlan([{ id: 'x', name: 'x', balance: 1000000, ratePct: 20, minMonthly: 1000 }], 0, 'minimum').feasible).toBe(false);
  });
});

describe('goals', () => {
  it('projects completion and required contribution', () => {
    const p = projectGoal(600000, 250000, 10000, 'fortnightly', null, new Date(2026, 0, 15));
    expect(p.monthsToGoal).toBe(17); // 350000 / 21667
    expect(p.completionDate).toBe('2027-06-01');
    expect(p.progressPct).toBe(41.7);
    expect(projectGoal(1000, 1000, 0, 'monthly', null).monthsToGoal).toBe(0);
    expect(projectGoal(1000, 0, 0, 'monthly', null).monthsToGoal).toBeNull();
  });
});

describe('subscription pricing', () => {
  const plus = { price_per_seat_cents: 800, min_monthly_cents: 49900, annual_discount_pct: 10 };
  it('applies the monthly minimum', () => {
    expect(subscriptionPrice(plus, 40).monthly).toBe(49900);
    expect(subscriptionPrice(plus, 40).minimumApplied).toBe(true);
    expect(subscriptionPrice(plus, 100).monthly).toBe(80000);
  });
  it('applies the annual discount', () => {
    expect(subscriptionPrice(plus, 100, 'annual').annual).toBe(864000);
  });
});

describe('privacy helpers', () => {
  it('suppresses and rounds counts', () => {
    expect(safeCount(4)).toBeNull();
    expect(safeCount(7)).toBe(5);
    expect(safeCount(13)).toBe(15);
  });
  it('cash flow simulator scales income by working days', () => {
    expect(simulateCashflow({ income: 500000, expenses: 300000 }, { hoursRatio: 0.6, incomeChangePct: 0, expenseChangePct: 0 }).surplus).toBe(0);
  });
});
