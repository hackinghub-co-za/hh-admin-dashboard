import { useEffect, useState } from 'react';
import { monthKey } from '../lib/incomeData';
import { cashPosition, monthName, openEndedArr, pct, periodOptions, rand, summariseMoney, summariseTraction } from '../lib/moneyInsights';
import { fetchInvestorMetrics, fetchMoneyInsights } from '../lib/moneyInsightsData';
import { fetchBankBalances } from '../lib/bankBalanceData';
import { formatDate } from '../lib/dateFormat';
import { friendlyErrorMessage } from '../lib/errorMessages';
import { Bar, Stat, Table } from './MoneyInsights';

const mockMonth = (month, income, payers, prev, again, placements, start = null, kept = null) => ({
  month, member_income: income, payers, prev_payers: prev, paid_again: again, placements, active_start: start, active_kept: kept,
});
const MOCK = {
  bank: { Current: { balance: 35000, asOf: '2026-11-30' }, Savings: { balance: 5000, asOf: '2026-11-30' } },
  traction: { months: [
    mockMonth('2026-05', 9000, 14, 12, 9, 1), mockMonth('2026-06', 11000, 16, 14, 10, 0), mockMonth('2026-07', 14000, 19, 16, 12, 1),
    mockMonth('2026-08', 17000, 22, 19, 15, 2), mockMonth('2026-09', 20000, 25, 22, 17, 1, 30, 28), mockMonth('2026-10', 23000, 27, 25, 19, 2, 32, 29),
  ] },
  money: {
    months: [{ month: '2026-10', income: 23000, member_income: 23000, fees: 450, payers: 27, new_payers: 6, new_income: 5000, active: 36, costs: { Delivery: 5000, CAC: 1200, Overheads: 1600, 'Founder pay': 9000 } }],
    plans: [{ plan: 'Permanent Access', amount: 15000 }, { plan: 'Monthly Operative', amount: 8000 }], lifetime: { average: 1800 }, payers: 27, top10: 12000, now: { still_owed: 60000, active: 36 },
  },
};

const note = { fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '12px' };
const columns = (min) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${min}px), 1fr))`, gap: '24px', marginBottom: '24px' });

/**
 * Investor view on Insights: growth, retention, unit economics and outcomes
 * (get_investor_metrics and get_money_insights, 123_money_insights.sql).
 * Always the last three full months, so a half-finished month never skews
 * it. Founder only.
 */
export default function InvestorInsights({ isMockSession = false }) {
  const [data, setData] = useState(isMockSession ? MOCK : null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    const { from, to } = periodOptions(monthKey(new Date()))[0];
    Promise.all([fetchInvestorMetrics(), fetchMoneyInsights(from, to), fetchBankBalances()])
      .then(([traction, money, bank]) => { if (alive) setData({ traction, money, bank }); })
      .catch((err) => { if (alive) setError(friendlyErrorMessage(err)); });
    return () => { alive = false; };
  }, [isMockSession]);

  return (
    <section aria-label="Investor view" style={{ marginBottom: '40px' }}>
      <h2 style={{ fontSize: '1.3rem', marginBottom: '6px' }}>Investor view</h2>
      <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>What an investor would ask for, from the last three full months unless it says otherwise.</p>
      {error && <p style={{ fontSize: '0.85rem', color: 'var(--danger)' }}>{error}</p>}
      {!error && !data && <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Loading...</p>}
      {!error && data && <InvestorBody {...data} />}
    </section>
  );
}

/** A change, as +12% or −5%. */
const signed = (n) => (n === null ? '—' : `${n < 0 ? '−' : '+'}${pct(Math.abs(n))}`);

function InvestorBody({ traction, money, bank }) {
  const t = summariseTraction(traction);
  const s = summariseMoney(money);
  if (!t.latest) return <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No full month of payments on record yet.</p>;

  const top = Math.max(1, ...t.rows.map((r) => r.income));
  const grossPerPayer = s.perMember[1].perPayer;
  const paybackMonths = s.cac !== null && grossPerPayer > 0 ? s.cac / grossPerPayer : null;
  const noPlan = Number((money.plans || []).find((p) => p.plan === 'No plan recorded')?.amount || 0);
  // Needs the current account: savings alone would make runway look tiny.
  const savings = bank?.Savings?.balance || 0;
  const inBank = bank?.Current ? bank.Current.balance + savings : null;
  const cash = cashPosition(inBank, s);
  const months = (n) => `${n.toFixed(1)} months`;
  const trackedRows = t.rows.filter((r) => r.memberRetention !== null);

  return (
    <>
      <div style={columns(240)}>
        <Stat label="ARR (annual run rate)" value={rand(t.runRate)}>Every member payment over three months, times four. Includes instalment plans that end.</Stat>
        <Stat label="ARR, plans with no end date" value={rand(openEndedArr(money, s.rows.length))}>
          Monthly, Basic, Custom and maintenance fees only. {noPlan > 0 && s.memberIncome > 0 && `Reads low until the ${pct(noPlan / s.memberIncome)} of payments with no plan are labelled.`}
        </Stat>
        <Stat label="Monthly growth" value={signed(t.monthlyGrowth)}>Average over three months. {monthName(t.latest.month)} on its own was {signed(t.latest.growth)}.</Stat>
        <Stat label="Quarterly growth" value={signed(t.growth)}>
          Against the three months before. {t.growthIsInflated && `Reads high: few EFTs were logged before July 2026.`}
        </Stat>
        <Stat label="Paying member growth" value={signed(t.payerGrowth)}>
          {t.payersBefore ? `${t.payersBefore.payers} paid in ${monthName(t.payersBefore.month)}, ${t.latest.payers} in ${monthName(t.latest.month)}` : 'Needs four full months'}
        </Stat>
        <Stat label="Payers who paid again" value={pct(t.payerRetention)}>Each month's payers who paid the next month too. Members who finished paying count as a no.</Stat>
        <Stat label="Members kept last month" value={pct(t.latest.memberRetention)}>{t.latest.activeKept ?? '—'} of {t.latest.activeStart ?? '—'} stayed through {monthName(t.latest.month)}</Stat>
        <Stat label="Gross margin" value={pct(s.totals.grossMargin)}>What's left of income after delivery costs</Stat>
        <Stat label="Lifetime profit to CAC" value={s.ltvToCac === null ? '—' : `${s.ltvToCac.toFixed(1)}×`}>
          {paybackMonths !== null && (paybackMonths < 1 ? 'CAC is earned back within a month. ' : `CAC is earned back in ${paybackMonths.toFixed(1)} months. `)}Founder time isn't in CAC.
        </Stat>
        <Stat label="Agreed, still to come" value={rand(Number(money.now?.still_owed || 0))}>What active members still owe on their plans</Stat>
        <Stat label="Runway" value={!cash ? '—' : cash.runway === null ? 'Cash positive' : months(cash.runway)}>
          {cash
            ? `${rand(inBank)} in the bank${savings > 0 ? `, ${rand(savings)} of it savings` : ''} (${formatDate(bank.Current.asOf)}). ${cash.cover === null ? '' : `With no income at all it covers ${months(cash.cover)} of costs, your pay included.`}`
            : 'Add your current account balance on Finances to see this.'}
        </Stat>
        <Stat label="Job placements" value={t.placements}>{monthName(t.rows[0].month)} to {monthName(t.latest.month)}, with a placement date</Stat>
      </div>

      <div style={columns(320)}>
        <div className="glass-card">
          <h3 style={{ marginBottom: '16px', fontSize: '1rem' }}>Member payments by month</h3>
          {t.rows.map((r) => <Bar key={r.month} label={monthName(r.month)} note={`${r.payers} paid`} value={rand(r.income)} width={(r.income / top) * 100} />)}
        </div>
        <div className="glass-card">
          <h3 style={{ marginBottom: '8px', fontSize: '1rem' }}>Growth and retention by month</h3>
          <Table
            headers={['Month', 'Growth', 'Paid again', 'Members kept']}
            rows={t.rows.filter((r) => r.prevPayers > 0).map((r) => [monthName(r.month), signed(r.growth), `${pct(r.payerRetention)} (${r.paidAgain} of ${r.prevPayers})`, pct(r.memberRetention)])}
          />
          {trackedRows.length > 0 && trackedRows.length < t.rows.length && <p style={note}>Members kept starts in {monthName(trackedRows[0].month)}, when leaving dates were first recorded.</p>}
        </div>
      </div>
    </>
  );
}
