import { describe, it, expect } from 'vitest';
import { cashPosition, openEndedArr, periodOptions, suggestPurpose, summariseMoney, summariseTraction } from './moneyInsights';

const raw = {
  months: [
    { month: '2026-10', income: 1000, member_income: 1000, fees: 20, payers: 4, new_payers: 2, new_income: 400, active: 5, costs: { Delivery: 180, CAC: 100, 'Founder pay': 300 } },
    { month: '2026-11', income: 1500, member_income: 1000, fees: 30, payers: 6, new_payers: 2, new_income: 200, active: 5, costs: { Delivery: 170, CAC: 100, Overheads: 50, Personal: 10, 'Founder pay': 500 } },
  ],
  lifetime: { average: 500 },
};

describe('summariseMoney', () => {
  const s = summariseMoney(raw);

  it('takes PayFast fees and delivery off income for gross margin', () => {
    expect(s.totals.delivery).toBe(400);
    expect(s.totals.gross).toBe(2100);
    expect(s.totals.grossMargin).toBeCloseTo(0.84);
  });

  it('keeps founder pay out of costs until the last line', () => {
    expect(s.totals.overheads).toBe(60);
    expect(s.totals.beforePay).toBe(1840);
    expect(s.totals.left).toBe(1040);
    expect(s.rows.reduce((n, r) => n + r.left, 0)).toBe(s.totals.left);
  });

  it('uses member payments only for the per-member figures', () => {
    expect(s.perMember[0]).toEqual({ label: 'Revenue', perPayer: 200, perActive: 200 });
    expect(s.perMember[1].perPayer).toBe(160);
  });

  it('works out CAC and how lifetime profit compares', () => {
    expect(s.cac).toBe(50);
    expect(s.lifetimeProfit).toBeCloseTo(400);
    expect(s.ltvToCac).toBeCloseTo(8);
    expect(s.existingIncome).toBe(1400);
  });

  it('has no ratios when there is nothing to divide by', () => {
    const empty = summariseMoney({ months: [] });
    expect(empty.cac).toBeNull();
    expect(empty.ltvToCac).toBeNull();
    expect(empty.totals.grossMargin).toBeNull();
  });
});

describe('suggestPurpose', () => {
  const past = [
    { category: 'Staff', description: 'Editor pay', date: '2026-10-01', purpose: 'Overheads' },
    { category: 'Staff', description: 'editor november', date: '2026-11-01', purpose: 'CAC' },
  ];
  it('follows the latest matching cost', () => expect(suggestPurpose(past, 'Staff', 'Editor')).toBe('CAC'));
  it('falls back to the category', () => {
    expect(suggestPurpose(past, 'Staff', 'someone new')).toBe('Overheads');
    expect(suggestPurpose(past, 'Events', '')).toBe('Delivery');
    expect(suggestPurpose(past, 'Marketing', '')).toBe('CAC');
  });
});

describe('periodOptions', () => {
  it('never reaches back before costs were logged, and crosses the year', () => {
    expect(periodOptions('2026-12')[0]).toMatchObject({ from: '2026-09', to: '2026-11' });
    expect(periodOptions('2026-11')[0]).toMatchObject({ from: '2026-09', to: '2026-10' });
    expect(periodOptions('2027-01')[1]).toMatchObject({ from: '2026-12', to: '2026-12' });
  });
});

describe('summariseTraction', () => {
  const month = (key, income, prev, again, extra = {}) => ({ month: key, member_income: income, payers: 10, prev_payers: prev, paid_again: again, active_start: null, active_kept: null, placements: 1, ...extra });
  const months = [
    month('2026-06', 100, 0, 0), month('2026-07', 100, 10, 5), month('2026-08', 100, 10, 5),
    month('2026-09', 200, 10, 8), month('2026-10', 200, 10, 6), month('2026-11', 200, 20, 10, { active_start: 20, active_kept: 18 }),
  ];

  it('annualises the last three months and compares them with the three before', () => {
    const t = summariseTraction({ months });
    expect(t.runRate).toBe(2400);
    expect(t.growth).toBeCloseTo(1);
    expect(t.growthIsInflated).toBe(true);
    expect(t.monthlyGrowth).toBeCloseTo(2 ** (1 / 3) - 1);
    expect(t.rows[3].growth).toBeCloseTo(1);
    expect(t.rows[0].growth).toBeNull();
    expect(t.payerGrowth).toBe(0);
    expect(t.placements).toBe(6);
  });

  it('weights payer retention by payers, and leaves untracked member retention blank', () => {
    const t = summariseTraction({ months });
    expect(t.payerRetention).toBeCloseTo(24 / 40);
    expect(t.rows[0].memberRetention).toBeNull();
    expect(t.latest.memberRetention).toBeCloseTo(0.9);
  });

  it('has no growth figure without six months, and copes with none', () => {
    expect(summariseTraction({ months: months.slice(1) }).growth).toBeNull();
    expect(summariseTraction({ months: [] })).toMatchObject({ runRate: null, payerRetention: null, latest: null });
  });
});

describe('openEndedArr', () => {
  it('leaves out instalment plans and payments with no plan', () => {
    const raw = { plans: [{ plan: 'Monthly Operative', amount: 600 }, { plan: 'Maintenance Fee', amount: 300 }, { plan: 'Permanent Access', amount: 5000 }, { plan: 'No plan recorded', amount: 900 }] };
    expect(openEndedArr(raw, 3)).toBe(3600);
    expect(openEndedArr(raw, 0)).toBeNull();
  });
});

describe('cashPosition', () => {
  const summary = (income, left) => ({ rows: [{}, {}], totals: { income, left } });
  it('counts months left when more goes out than comes in', () => {
    const c = cashPosition(6000, summary(2000, -4000));
    expect(c.runway).toBe(3);
    expect(c.cover).toBe(2);
  });
  it('has no runway limit when the business is cash positive', () => {
    const c = cashPosition(6000, summary(8000, 2000));
    expect(c.runway).toBeNull();
    expect(c.cover).toBe(2);
  });
  it('is blank until a balance is entered, and treats an overdraft as nothing left', () => {
    expect(cashPosition(null, summary(8000, 2000))).toBeNull();
    expect(cashPosition(-500, summary(2000, -4000)).runway).toBe(0);
  });
});
