// Pure sums behind the Money section on Insights, plus what each expense is
// for. Kept free of Supabase so they can be unit tested; the raw totals come
// from get_money_insights (supabase/123_money_insights.sql).

import { sameCost } from './financeForecast';

export const EXPENSE_PURPOSES = ['Delivery', 'CAC', 'Overheads', 'Founder pay', 'Personal'];

export const PURPOSE_HINTS = {
  Delivery: 'Serving members: events, certs, training, merch',
  CAC: 'Customer acquisition cost: marketing, video editing, referrals',
  Overheads: 'Running the business: software, hosting, admin staff, bank fees',
  'Founder pay': "The founder's own pay",
  Personal: 'Not a business cost',
};

/** Same rule as _expense_default_purpose in supabase/037_expenses.sql. */
const defaultPurpose = (category) => {
  if (category === 'Marketing') return 'CAC';
  if (category === 'Events' || category === 'Training & Certifications') return 'Delivery';
  return 'Overheads';
};

/**
 * The purpose to offer for a new expense: whatever the most recent matching
 * cost in the same category used, otherwise the category's default.
 */
export function suggestPurpose(expenses, category, description) {
  const match = (expenses || [])
    .filter((x) => x.purpose && x.category === category && sameCost(x.description, description))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  return match?.purpose || defaultPurpose(category);
}

/** First month with a full set of expenses logged; margins before it would look too good. */
export const FIRST_COST_MONTH = '2026-09';

const shiftMonth = (key, by) => {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

/** The period picker's choices, given the current 'YYYY-MM'. */
export function periodOptions(thisMonth) {
  const last = shiftMonth(thisMonth, -1);
  const floor = (m) => (m < FIRST_COST_MONTH ? FIRST_COST_MONTH : m);
  return [
    { id: 'last3', label: 'Last 3 full months', from: floor(shiftMonth(thisMonth, -3)), to: last },
    { id: 'last', label: 'Last full month', from: last, to: last },
    { id: 'now', label: 'This month so far', from: thisMonth, to: thisMonth },
    { id: 'all', label: 'Since costs were logged (Sep 2026)', from: FIRST_COST_MONTH, to: thisMonth },
  ];
}

const ratio = (a, b) => (b > 0 ? a / b : null);

function margins(income, fees, costs) {
  const cost = (k) => Number(costs[k] || 0);
  const delivery = cost('Delivery') + fees;
  const overheads = cost('Overheads') + cost('Personal');
  const gross = income - delivery;
  const beforePay = gross - cost('CAC') - overheads;
  return {
    income, delivery, gross, cac: cost('CAC'), overheads, personal: cost('Personal'),
    beforePay, founderPay: cost('Founder pay'), left: beforePay - cost('Founder pay'),
    grossMargin: ratio(gross, income),
  };
}

/** Turns get_money_insights' raw totals into everything the section shows. */
export function summariseMoney(raw) {
  const rows = (raw?.months || []).map((m) => ({
    month: m.month, payers: Number(m.payers), active: Number(m.active), newPayers: Number(m.new_payers),
    memberIncome: Number(m.member_income), newIncome: Number(m.new_income), fees: Number(m.fees), costs: m.costs || {},
    ...margins(Number(m.income), Number(m.fees), m.costs || {}),
  }));
  const add = (k) => rows.reduce((sum, r) => sum + r[k], 0);
  const costs = {};
  EXPENSE_PURPOSES.forEach((p) => { costs[p] = rows.reduce((sum, r) => sum + Number(r.costs[p] || 0), 0); });

  const totals = margins(add('income'), add('fees'), costs);
  // Per-member figures use member payments only, so a one-off referral fee
  // doesn't make members look more profitable than they are.
  const member = margins(add('memberIncome'), add('fees'), costs);
  const payerMonths = add('payers');
  const activeMonths = add('active');
  const perMember = [
    ['Revenue', member.income], ['Gross profit', member.gross],
    ['Profit before your pay', member.beforePay], ['Profit after your pay', member.left],
  ].map(([label, amount]) => ({ label, perPayer: ratio(amount, payerMonths), perActive: ratio(amount, activeMonths) }));

  const newPayers = add('newPayers');
  const lifetimeAverage = Number(raw?.lifetime?.average || 0);
  const cac = ratio(totals.cac, newPayers);
  const lifetimeProfit = member.grossMargin === null ? null : lifetimeAverage * member.grossMargin;
  const newIncome = add('newIncome');
  return {
    rows, totals, perMember, payerMonths, activeMonths, newPayers, cac,
    firstMonthIncome: ratio(newIncome, newPayers),
    lifetimeProfit,
    ltvToCac: cac && lifetimeProfit !== null ? lifetimeProfit / cac : null,
    memberIncome: member.income, newIncome, existingIncome: member.income - newIncome,
  };
}

export const rand = (n) => (n === null || n === undefined ? '—' : `${n <= -0.5 ? '−' : ''}R${Math.abs(Math.round(n)).toLocaleString('en-US')}`);
export const pct = (n) => (n === null || n === undefined ? '—' : `${Math.round(n * 100)}%`);
export const monthName = (key) => new Date(`${key}-01T12:00:00`).toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' });

/** EFTs were hardly logged before this, so growth measured from earlier months looks too high. */
export const FIRST_FULL_INCOME_MONTH = '2026-07';

/** Plans with no end date. The rest are a fixed total paid off in instalments. */
export const OPEN_ENDED_PLANS = ['Basic Access', 'Monthly Operative', 'Custom Plan', 'Maintenance Fee'];

/** Yearly value of open-ended plans, from get_money_insights over `months` full months. */
export function openEndedArr(raw, months) {
  if (!months) return null;
  const total = (raw?.plans || []).filter((p) => OPEN_ENDED_PLANS.includes(p.plan)).reduce((sum, p) => sum + Number(p.amount), 0);
  return (total / months) * 12;
}

/**
 * How long a bank balance lasts at the period's average pace. `runway` is
 * null when more comes in than goes out; `cover` is how many months of
 * costs (the founder's pay included) it would pay with no income at all.
 */
export function cashPosition(balance, summary) {
  const n = summary.rows.length;
  if (balance === null || balance === undefined || !n) return null;
  const net = summary.totals.left / n;
  const costs = (summary.totals.income - summary.totals.left) / n;
  return { net, costs, runway: net < 0 ? Math.max(0, balance) / -net : null, cover: costs > 0 ? Math.max(0, balance) / costs : null };
}

const change = (now, was) => (was > 0 ? now / was - 1 : null);

/** Turns get_investor_metrics' raw months into the Investor view's figures. */
export function summariseTraction(raw) {
  const rows = (raw?.months || []).map((m) => ({
    month: m.month, income: Number(m.member_income), payers: Number(m.payers), placements: Number(m.placements),
    prevPayers: Number(m.prev_payers), paidAgain: Number(m.paid_again),
    payerRetention: ratio(Number(m.paid_again), Number(m.prev_payers)),
    activeStart: m.active_start, activeKept: m.active_kept,
    memberRetention: m.active_start === null ? null : ratio(Number(m.active_kept), Number(m.active_start)),
  }));
  rows.forEach((r, i) => { r.growth = i ? change(r.income, rows[i - 1].income) : null; });
  const recent = rows.slice(-3);
  const before = rows.slice(-6, -3);
  const add = (list, k) => list.reduce((sum, r) => sum + r[k], 0);
  return {
    rows,
    // Compounded over the last three months, so one jumpy month counts less.
    monthlyGrowth: rows.length > 3 && rows[rows.length - 4].income > 0
      ? (rows[rows.length - 1].income / rows[rows.length - 4].income) ** (1 / 3) - 1 : null,
    payerGrowth: rows.length > 3 ? change(rows[rows.length - 1].payers, rows[rows.length - 4].payers) : null,
    payersBefore: rows.length > 3 ? rows[rows.length - 4] : null,
    runRate: recent.length ? (add(recent, 'income') / recent.length) * 12 : null,
    growth: before.length === 3 && add(before, 'income') > 0 ? add(recent, 'income') / add(before, 'income') - 1 : null,
    growthIsInflated: before.length === 3 && before[0].month < FIRST_FULL_INCOME_MONTH,
    payerRetention: ratio(add(recent, 'paidAgain'), add(recent, 'prevPayers')),
    latest: rows[rows.length - 1] || null,
    placements: add(rows, 'placements'),
  };
}
