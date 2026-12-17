import { useEffect, useState } from 'react';
import { Wallet, Copy, Check, Upload, CalendarClock, HandCoins, Clock3, CircleCheck, CircleX } from 'lucide-react';
import { fetchMyPayments, reportMyPayment } from '../lib/myPaymentsData';
import { friendlyErrorMessage } from '../lib/errorMessages';

// My Payments (122_my_payments.sql), at the top of My Subscription: the
// member's package, what's paid and left, the next payment and whether it's
// late, how to pay by EFT with their own reference, "I've paid" reports for
// Siya to confirm, and their full payment history.

const rand = (n) => `R${Number(n || 0).toLocaleString('en-ZA', { maximumFractionDigits: 2 })}`;
const fmt = (iso, opts = { day: 'numeric', month: 'long', year: 'numeric' }) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('en-ZA', opts) : '');
const todayIso = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Johannesburg' });
const daysUntil = (iso) => Math.round((new Date(`${iso}T12:00:00`) - new Date(`${todayIso()}T12:00:00`)) / 86400000);
const ordinal = (d) => { const s = ['th', 'st', 'nd', 'rd']; const v = d % 100; return d + (s[(v - 20) % 10] || s[v] || s[0]); };
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const BANK = [
  ['Bank', 'FNB / RMB'],
  ['Account holder', 'Hacker Hub Pty Ltd'],
  ['Account type', 'Gold Business Account'],
  ['Account number', '63200814803'],
  ['Branch code', '250655'],
];

function CopyButton({ value, label }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copy ${label}`}
      onClick={() => navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => {})}
      style={{ background: 'none', border: 'none', cursor: 'pointer', color: done ? 'var(--success)' : 'var(--text-muted)', display: 'inline-flex', padding: 4 }}
    >
      {done ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}

export default function MyPayments({ user, isMockSession = false, onStrugglingToPay }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ amount: '', paidOn: todayIso(), note: '', file: null });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const load = () => fetchMyPayments().then((d) => { setData(d); setError(null); }).catch((err) => setError(friendlyErrorMessage(err)));

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    fetchMyPayments()
      .then((d) => { if (alive) { setData(d); setError(null); } })
      .catch((err) => { if (alive) setError(friendlyErrorMessage(err)); });
    return () => { alive = false; };
  }, [isMockSession]);

  if (isMockSession) return null;
  if (error && !data) return <div className="glass-card" style={{ marginBottom: '32px', color: 'var(--danger)', fontSize: '0.9rem' }}>{error}</div>;
  if (!data) return <div className="glass-card" style={{ marginBottom: '32px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>Loading your payments…</div>;

  const { plan, expectedTotal, owed, paidTotal } = data;
  const hasTotal = expectedTotal !== null && expectedTotal > 0;
  const paidOff = hasTotal && owed <= 0;
  const pct = hasTotal ? Math.min(100, Math.round(((expectedTotal - owed) / expectedTotal) * 100)) : null;
  const pending = data.reports.filter((r) => r.status === 'pending');
  let finish = null;
  if (plan?.nextDue && plan.paymentsLeft > 1) {
    const d = new Date(`${plan.nextDue}T12:00:00`);
    if (plan.frequency === 'weekly') d.setDate(d.getDate() + 7 * (plan.paymentsLeft - 1));
    else d.setMonth(d.getMonth() + plan.paymentsLeft - 1);
    finish = d.toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' });
  }
  const schedule = plan ? (plan.frequency === 'weekly' ? `every ${WEEKDAYS[plan.paymentDay - 1]}` : `on the ${ordinal(plan.paymentDay)} of each month`) : '';
  const nextPayfast = !plan && data.lastPayfast && daysUntil(data.lastPayfast.date) >= -45
    ? (() => { const d = new Date(`${data.lastPayfast.date}T12:00:00`); d.setDate(d.getDate() + 30); return d.toLocaleDateString('en-CA'); })()
    : null;

  let status = null;
  if (plan && !paidOff) {
    if (plan.overdue) status = { text: `Late since ${fmt(plan.missedDue, { day: 'numeric', month: 'long' })}`, color: 'var(--danger)', bg: 'rgba(var(--danger-rgb), 0.1)' };
    else if (daysUntil(plan.nextDue) <= 3) status = { text: daysUntil(plan.nextDue) <= 0 ? 'Due today' : `Due in ${daysUntil(plan.nextDue)} day${daysUntil(plan.nextDue) === 1 ? '' : 's'}`, color: 'var(--warning)', bg: 'rgba(var(--warning-rgb), 0.12)' };
    else status = { text: 'On track', color: 'var(--success)', bg: 'rgba(var(--success-rgb), 0.1)' };
    if (pending.length) status = { text: 'Payment reported, waiting for Siya to confirm', color: 'var(--accent-cyan)', bg: 'rgba(var(--accent-rgb), 0.1)' };
  }

  const openForm = () => {
    setForm({ amount: plan?.amountDue ? String(plan.amountDue) : '', paidOn: todayIso(), note: '', file: null });
    setSent(false);
    setError(null);
    setShowForm(true);
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!(Number(form.amount) > 0)) { setError('Enter the amount you paid.'); return; }
    if (form.file && form.file.size > 5 * 1024 * 1024) { setError('The proof of payment must be under 5 MB.'); return; }
    setSending(true);
    setError(null);
    try {
      await reportMyPayment({ email: user.email, amount: form.amount, paidOn: form.paidOn, note: form.note, file: form.file });
      setSent(true);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const tile = { padding: '14px 16px', borderRadius: 'var(--border-radius-md)', border: '1px solid var(--border-color)', background: 'rgba(var(--overlay-rgb), 0.02)' };
  const label = { fontSize: '0.75rem', color: 'var(--text-muted)' };
  const history = showAll ? data.history : data.history.slice(0, 8);

  return (
    <div className="glass-card" style={{ marginBottom: '32px' }} id="my-payments">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}><Wallet size={20} color="var(--accent-cyan)" /> My Payments</h3>
        {status && <span style={{ fontSize: '0.8rem', fontWeight: 700, color: status.color, background: status.bg, padding: '5px 12px', borderRadius: '999px' }}>{status.text}</span>}
      </div>

      {/* Package and balance */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
        {hasTotal ? (
          <>
            <div style={tile}><div style={label}>Package total</div><div style={{ fontSize: '1.4rem', fontWeight: 800 }}>{rand(expectedTotal)}</div></div>
            <div style={tile}><div style={label}>Paid so far</div><div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--success)' }}>{rand(expectedTotal - owed)}</div></div>
            <div style={tile}><div style={label}>Left to pay</div><div style={{ fontSize: '1.4rem', fontWeight: 800 }}>{paidOff ? 'Nothing' : rand(owed)}</div>
              {!paidOff && plan?.paymentsLeft ? <div style={{ ...label, marginTop: 2 }}>{plan.paymentsLeft} payment{plan.paymentsLeft === 1 ? '' : 's'} left{finish ? `, finishing around ${finish}` : ''}</div> : null}
            </div>
          </>
        ) : (
          <div style={tile}><div style={label}>Paid so far</div><div style={{ fontSize: '1.4rem', fontWeight: 800 }}>{rand(paidTotal)}</div></div>
        )}
        {plan && !paidOff && (
          <div style={{ ...tile, borderColor: plan.overdue ? 'rgba(var(--danger-rgb), 0.4)' : 'var(--border-color)' }}>
            <div style={label}>{plan.overdue ? 'Missed payment' : 'Next payment'}</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800 }}>{rand(plan.amountDue)}</div>
            <div style={{ ...label, marginTop: 2 }}>{plan.overdue ? `Was due ${fmt(plan.missedDue, { day: 'numeric', month: 'long' })}` : `Due ${fmt(plan.nextDue, { weekday: 'long', day: 'numeric', month: 'long' })}`} · {rand(plan.amount)} {schedule}</div>
          </div>
        )}
        {nextPayfast && (
          <div style={tile}><div style={label}>Next automatic PayFast payment</div><div style={{ fontSize: '1.1rem', fontWeight: 800 }}>Around {fmt(nextPayfast, { day: 'numeric', month: 'long' })}</div><div style={{ ...label, marginTop: 2 }}>Last one: {rand(data.lastPayfast.amount)} on {fmt(data.lastPayfast.date, { day: 'numeric', month: 'long' })}</div></div>
        )}
      </div>
      {hasTotal && (
        <div style={{ height: '8px', borderRadius: '4px', background: 'var(--bg-tertiary)', overflow: 'hidden', marginTop: '12px' }} aria-label={`${pct}% paid`}>
          <div style={{ height: '100%', width: `${pct}%`, background: paidOff ? 'var(--success)' : 'linear-gradient(to right, var(--accent-cyan), var(--success))' }} />
        </div>
      )}
      {paidOff && <p style={{ margin: '12px 0 0', fontSize: '0.9rem', color: 'var(--success)', fontWeight: 600 }}>Paid in full. Thank you.</p>}

      {/* Actions */}
      {!paidOff && (
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '18px' }}>
          <button type="button" className="btn btn-primary" onClick={openForm} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><CircleCheck size={16} /> I've paid</button>
          {onStrugglingToPay && <button type="button" className="btn btn-secondary" onClick={onStrugglingToPay} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><HandCoins size={16} /> Struggling to pay?</button>}
        </div>
      )}
      {sent && <p style={{ margin: '12px 0 0', fontSize: '0.88rem', color: 'var(--success)' }}>Thanks. Siya will check the bank and confirm it, usually within a couple of days. Your balance updates once it's confirmed.</p>}

      {showForm && (
        <form onSubmit={submit} style={{ marginTop: '16px', padding: '16px', borderRadius: 'var(--border-radius-md)', border: '1px solid var(--accent-cyan)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
          <p style={{ gridColumn: '1 / -1', margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>Tell us about an EFT you've made. Siya checks the bank and confirms it.</p>
          <div>
            <label htmlFor="mp-amount" style={{ display: 'block', ...label, marginBottom: 4 }}>Amount paid (R)</label>
            <input id="mp-amount" type="number" min="1" step="0.01" className="form-input" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
          </div>
          <div>
            <label htmlFor="mp-date" style={{ display: 'block', ...label, marginBottom: 4 }}>Date you paid</label>
            <input id="mp-date" type="date" max={todayIso()} className="form-input" value={form.paidOn} onChange={(e) => setForm({ ...form, paidOn: e.target.value })} required />
          </div>
          <div>
            <label htmlFor="mp-proof" style={{ display: 'block', ...label, marginBottom: 4 }}>Proof of payment (optional)</label>
            <label htmlFor="mp-proof" className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', justifyContent: 'center', fontSize: '0.82rem' }}>
              <Upload size={14} /> {form.file ? form.file.name.slice(0, 24) : 'Attach image or PDF'}
            </label>
            <input id="mp-proof" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(e) => setForm({ ...form, file: e.target.files?.[0] || null })} style={{ display: 'none' }} />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="mp-note" style={{ display: 'block', ...label, marginBottom: 4 }}>Note (optional)</label>
            <input id="mp-note" className="form-input" maxLength={500} placeholder="e.g. paid from my partner's account" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
          {error && <p style={{ gridColumn: '1 / -1', margin: 0, color: 'var(--danger)', fontSize: '0.85rem' }}>{error}</p>}
          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={sending}>{sending ? 'Sending…' : 'Send to Siya'}</button>
          </div>
        </form>
      )}

      {/* Reported payments */}
      {data.reports.length > 0 && (
        <div style={{ marginTop: '18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ ...label, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Payments you reported</div>
          {data.reports.map((r) => (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', flexWrap: 'wrap' }}>
              {r.status === 'pending' ? <Clock3 size={15} color="var(--accent-cyan)" /> : r.status === 'confirmed' ? <CircleCheck size={15} color="var(--success)" /> : <CircleX size={15} color="var(--danger)" />}
              <strong>{rand(r.amount)}</strong> on {fmt(r.paidOn, { day: 'numeric', month: 'short' })}
              <span style={{ color: 'var(--text-muted)' }}>· {r.status === 'pending' ? 'waiting for Siya' : r.status === 'confirmed' ? 'confirmed' : 'not confirmed'}</span>
              {r.status === 'declined' && r.decisionNote && <span style={{ color: 'var(--text-secondary)' }}>: “{r.decisionNote}”</span>}
            </div>
          ))}
        </div>
      )}

      {/* How to pay */}
      {!paidOff && (
        <div style={{ marginTop: '20px', padding: '16px', borderRadius: 'var(--border-radius-md)', border: '1px solid var(--border-color)' }}>
          <div style={{ fontWeight: 700, marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}><CalendarClock size={16} color="var(--accent-cyan)" /> How to pay by EFT</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px 16px' }}>
            {[...BANK, ['Reference', data.name]].map(([k, v]) => (
              <div key={k}>
                <div style={label}>{k}</div>
                <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', fontFamily: /number|code/i.test(k) ? 'var(--font-mono)' : 'inherit' }}>
                  {v} {(k === 'Account number' || k === 'Branch code' || k === 'Reference') && <CopyButton value={v} label={k.toLowerCase()} />}
                </div>
              </div>
            ))}
          </div>
          <p style={{ margin: '10px 0 0', ...label }}>Use your full name as the reference, then tap "I've paid" above so Siya can match it.</p>
        </div>
      )}

      {/* History */}
      <div style={{ marginTop: '20px' }}>
        <div style={{ ...label, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '6px' }}>Payment history</div>
        {data.history.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>No payments on record yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                  <th style={{ padding: '8px 6px', color: 'var(--text-muted)', fontWeight: 600 }}>Date</th>
                  <th style={{ padding: '8px 6px', color: 'var(--text-muted)', fontWeight: 600 }}>For</th>
                  <th style={{ padding: '8px 6px', color: 'var(--text-muted)', fontWeight: 600 }}>Method</th>
                  <th style={{ padding: '8px 6px', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h, i) => (
                  <tr key={`${h.date}-${i}`} style={{ borderBottom: '1px solid rgba(var(--overlay-rgb), 0.05)' }}>
                    <td style={{ padding: '8px 6px', whiteSpace: 'nowrap' }}>{fmt(h.date, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td style={{ padding: '8px 6px', color: 'var(--text-secondary)' }}>{h.label}</td>
                    <td style={{ padding: '8px 6px', color: 'var(--text-secondary)' }}>{h.method}</td>
                    <td style={{ padding: '8px 6px', textAlign: 'right', fontWeight: 700, color: h.amount < 0 ? 'var(--danger)' : 'var(--text-primary)' }}>{rand(h.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data.history.length > 8 && (
          <button type="button" onClick={() => setShowAll((v) => !v)} style={{ marginTop: '8px', background: 'none', border: 'none', color: 'var(--accent-cyan)', cursor: 'pointer', font: 'inherit', fontSize: '0.82rem', padding: 0 }}>
            {showAll ? 'Show fewer' : `Show all ${data.history.length} payments`}
          </button>
        )}
      </div>
    </div>
  );
}
