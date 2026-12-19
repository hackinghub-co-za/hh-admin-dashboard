import { describe, it, expect } from 'vitest';
import { periodOptions, suggestPurpose, summariseMoney } from './moneyInsights';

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
