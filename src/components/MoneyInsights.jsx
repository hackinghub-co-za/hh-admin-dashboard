import { useEffect, useState } from 'react';
import { monthKey } from '../lib/incomeData';
import { periodOptions, summariseMoney } from '../lib/moneyInsights';
import { fetchMoneyInsights } from '../lib/moneyInsightsData';
import { friendlyErrorMessage } from '../lib/errorMessages';

const MOCK = {
  months: [
    { month: '2026-09', income: 20000, member_income: 20000, fees: 400, payers: 25, new_payers: 5, new_income: 4000, active: 32, costs: { Delivery: 6000, CAC: 900, Overheads: 1500, 'Founder pay': 8000 } },
    { month: '2026-10', income: 24000, member_income: 23000, fees: 450, payers: 27, new_payers: 6, new_income: 5000, active: 36, costs: { Delivery: 3000, CAC: 1200, Overheads: 1600, 'Founder pay': 9000 } },
  ],
  plans: [{ plan: 'Permanent Access', amount: 26000 }, { plan: 'Monthly Operative', amount: 17000 }],
  lifetime: { payers: 60, average: 1800, median: 1200, left_average: 900 },
  payers: 34, top10: 15000, no_left_date: 0,
  lead_sources: [{ source: 'Role quiz', leads: 20, joined: 3 }],
  now: { active: 36, paid_30d: 25, finished_paying: 6, still_owed: 60000, left_with_reason: 10, left_financial: 4 },
};

const rand = (n) => (n === null || n === undefined ? '—' : `${n <= -0.5 ? '−' : ''}R${Math.abs(Math.round(n)).toLocaleString('en-US')}`);
const pct = (n) => (n === null ? '—' : `${Math.round(n * 100)}%`);
const monthName = (key) => new Date(`${key}-01T12:00:00`).toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' });

const muted = { fontSize: '0.8rem', color: 'var(--text-muted)' };
const cell = { padding: '10px 0 10px 12px', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' };
const head = { ...cell, color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'normal' };
const first = { textAlign: 'left', paddingLeft: 0 };
const line = { borderBottom: '1px solid var(--border-color)' };
const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '24px', marginBottom: '24px' };

function Bar({ label, note, value, width, left = 0, cost = false, bold = false }) {
  return (
    <div style={{ marginBottom: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '0.85rem', marginBottom: '5px', fontWeight: bold ? 700 : 400 }}>
        <span>{label}{note && <span style={{ ...muted, fontWeight: 400 }}> · {note}</span>}</span>
        <span style={{ fontWeight: 700, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{value}</span>
      </div>
      <div style={{ height: '10px', borderRadius: '4px', background: 'var(--bg-tertiary)', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${left}%`, width: `${width}%`, borderRadius: '4px', background: cost ? 'var(--text-muted)' : 'var(--accent-cyan)' }} />
      </div>
    </div>
  );
}

function Stat({ label, value, children }) {
  return (
    <div className="glass-card">
      <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: 600, marginBottom: '12px' }}>{label}</div>
      <h3 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '8px' }}>{value}</h3>
      <div style={muted}>{children}</div>
    </div>
  );
}

function Table({ headers, rows }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
        <thead><tr style={line}>{headers.map((h, i) => <th key={h} style={i ? head : { ...head, ...first }}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => <tr key={r[0]} style={line}>{r.map((c, i) => <td key={headers[i]} style={i ? cell : { ...cell, ...first }}>{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Money section at the top of Insights (supabase/123_money_insights.sql):
 * where income goes, profit per member, CAC, income by plan and the risks.
 * Founder only. Costs are sorted by the purpose set on the Finances tab.
 */
export default function MoneyInsights({ isMockSession = false }) {
  const [options] = useState(() => periodOptions(monthKey(new Date())));
  const [periodId, setPeriodId] = useState('last3');
  const [result, setResult] = useState(null); // { id, raw } or { id, error }
  const period = options.find((o) => o.id === periodId);

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    fetchMoneyInsights(period.from, period.to)
      .then((raw) => { if (alive) setResult({ id: period.id, raw }); })
      .catch((err) => { if (alive) setResult({ id: period.id, error: friendlyErrorMessage(err) }); });
    return () => { alive = false; };
  }, [isMockSession, period]);

  const current = isMockSession ? { raw: MOCK } : result?.id === periodId ? result : null;

  return (
    <section aria-label="Money" style={{ marginBottom: '40px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
        <div>
          <h2 style={{ fontSize: '1.3rem', marginBottom: '6px' }}>Money</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Cash received and paid, before tax. Set what each cost is for on the Finances tab.</p>
        </div>
        <select className="form-input" aria-label="Period" style={{ width: 'auto' }} value={periodId} onChange={(e) => setPeriodId(e.target.value)}>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </div>
      {!current && <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Loading...</p>}
      {current?.error && <p style={{ fontSize: '0.85rem', color: 'var(--danger)' }}>{current.error}</p>}
      {current?.raw && <MoneyBody raw={current.raw} />}
    </section>
  );
}

function MoneyBody({ raw }) {
  const s = summariseMoney(raw);
  const t = s.totals;
  if (!(t.income > 0)) return <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No income recorded for this period yet.</p>;

  const share = (n) => Math.max(0, Math.min(100, (n / t.income) * 100));
  // Each cost bar starts where the running balance lands after it.
  const steps = [
    { label: 'Income', amount: t.income, bold: true },
    { label: 'Delivery', note: 'events, certs, training, merch, PayFast fees', amount: t.delivery, after: t.gross },
    { label: 'Gross profit', amount: t.gross, bold: true },
    { label: 'CAC', note: 'marketing, editing, referrals', amount: t.cac, after: t.gross - t.cac },
    { label: 'Overheads', note: t.personal > 0 ? `includes ${rand(t.personal)} marked personal` : 'software, hosting, admin, bank', amount: t.overheads, after: t.beforePay },
    { label: 'Your pay', amount: t.founderPay, after: t.left },
    { label: 'Left in the business', amount: t.left, bold: true },
  ];
  const plans = raw.plans || [];
  const topPlan = Math.max(1, ...plans.map((p) => Number(p.amount)));
  const unlabelled = plans.find((p) => p.plan === 'No plan recorded');
  const now = raw.now || {};
  const notPaying = now.active - now.paid_30d - now.finished_paying;
  const sources = raw.lead_sources || [];
  const topRate = Math.max(0.01, ...sources.map((x) => x.joined / x.leads));

  return (
    <>
      <div style={{ ...grid, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))' }}>
        <Stat label="Gross margin" value={pct(t.grossMargin)}>{rand(t.gross)} left of {rand(t.income)} after delivery costs</Stat>
        <Stat label="Profit per paying member" value={`${rand(s.perMember[2].perPayer)} / month`}>Before your pay. {rand(s.perMember[2].perActive)} per active member.</Stat>
        <Stat label="CAC (customer acquisition cost)" value={rand(s.cac)}>{rand(t.cac)} across {s.newPayers} first-time payers. Your own time isn't counted.</Stat>
        <Stat label="Paid per member so far" value={rand(Number(raw.lifetime?.average || 0))}>
          Average across {raw.lifetime?.payers || 0} payers; half have paid {rand(Number(raw.lifetime?.median || 0))} or less. Members who left paid {rand(Number(raw.lifetime?.left_average || 0))}.
        </Stat>
      </div>

      <div style={grid}>
        <div className="glass-card">
          <h3 style={{ marginBottom: '16px', fontSize: '1rem' }}>Where the income goes</h3>
          {steps.map((x) => (
            <Bar key={x.label} label={x.label} note={x.note} bold={x.bold} cost={x.after !== undefined}
              value={rand(x.after !== undefined ? -x.amount : x.amount)}
              left={x.after !== undefined ? share(x.after) : 0} width={x.after !== undefined ? share(x.after + x.amount) - share(x.after) : share(x.amount)} />
          ))}
        </div>
        <div className="glass-card">
          <h3 style={{ marginBottom: '16px', fontSize: '1rem' }}>Member payments by plan</h3>
          {plans.map((p) => <Bar key={p.plan} label={p.plan} value={rand(Number(p.amount))} width={Math.max(0, (Number(p.amount) / topPlan) * 100)} cost={p === unlabelled} />)}
          {unlabelled && <p style={{ ...muted, marginTop: '14px' }}>{pct(Number(unlabelled.amount) / s.memberIncome)} came through PayFast as "Hacking Hub" with no plan name, so the order here could change.</p>}
        </div>
      </div>

      <div style={grid}>
        <div className="glass-card">
          <h3 style={{ marginBottom: '8px', fontSize: '1rem' }}>Month by month</h3>
          <Table
            headers={['Month', 'Income', 'Gross margin', 'Before your pay', 'Your pay', 'Left']}
            rows={s.rows.map((r) => [monthName(r.month), rand(r.income), pct(r.grossMargin), rand(r.beforePay), rand(r.founderPay), rand(r.left)])}
          />
        </div>
        <div className="glass-card">
          <h3 style={{ marginBottom: '8px', fontSize: '1rem' }}>Per member, per month</h3>
          <Table headers={['Average', 'Paying member', 'Active member']} rows={s.perMember.map((r) => [r.label, rand(r.perPayer), rand(r.perActive)])} />
          <p style={{ ...muted, marginTop: '12px' }}>
            Member payments only. {raw.no_left_date > 0 && `The active column is approximate: ${raw.no_left_date} past members have no leaving date.`}
          </p>
        </div>
      </div>

      <div style={grid}>
        <div className="glass-card">
          <h3 style={{ marginBottom: '8px', fontSize: '1rem' }}>Is CAC paying off?</h3>
          <Table headers={['Measure', 'Amount']} rows={[
            ['CAC', rand(s.cac)],
            ['Paid in their first month', rand(s.firstMonthIncome)],
            ['Lifetime profit after delivery', rand(s.lifetimeProfit)],
            ['Lifetime profit compared with CAC', s.ltvToCac === null ? '—' : `${s.ltvToCac.toFixed(1)}×`],
            ['From existing members', `${rand(s.existingIncome)} (${pct(s.memberIncome > 0 ? s.existingIncome / s.memberIncome : null)})`],
          ]} />
          {sources.length > 0 && <h3 style={{ margin: '22px 0 14px', fontSize: '1rem' }}>Leads that joined, by source</h3>}
          {sources.map((x) => <Bar key={x.source} label={x.source} note={`${x.joined} of ${x.leads}`} value={pct(x.joined / x.leads)} width={(x.joined / x.leads / topRate) * 100} />)}
        </div>
        <div className="glass-card">
          <h3 style={{ marginBottom: '8px', fontSize: '1rem' }}>Income to watch</h3>
          <Table headers={['Measure', 'Now']} rows={[
            ['Active members who paid in 30 days', `${now.paid_30d} of ${now.active}`],
            ['Finished paying', String(now.finished_paying)],
            ['Not finished, paid nothing in 30 days', String(notPaying)],
            ['Still to come from active members', rand(Number(now.still_owed))],
            ['Share from the top 10 payers', `${pct(s.memberIncome > 0 ? Number(raw.top10) / s.memberIncome : null)} (of ${raw.payers})`],
            ['Left for financial reasons', `${now.left_financial} of ${now.left_with_reason}`],
          ]} />
          <p style={{ ...muted, marginTop: '12px' }}>The top 10 share is for the period picked; the rest is as of today. Most of what's still to come isn't due yet.</p>
        </div>
      </div>
    </>
  );
}
