import { useCallback, useEffect, useState } from 'react';
import { Landmark, Plus, Trash2, Pencil } from 'lucide-react';
import { fetchUpcomingEftPayments, saveEftPaymentPlan, removeEftPaymentPlan, fetchPaymentBlocking, setPaymentBlocking } from '../lib/eftPlansData';
import { fetchPendingPaymentReports, paymentProofUrl, confirmPaymentReport, declinePaymentReport } from '../lib/myPaymentsData';

const rand = (n) => `R ${Number(n || 0).toLocaleString('en-ZA', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const today = () => new Date().toISOString().split('T')[0];
const ordinal = (d) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = d % 100;
  return d + (s[(v - 20) % 10] || s[v] || s[0]);
};
const daysFromToday = (iso) => {
  const t = new Date(today());
  return Math.round((new Date(iso) - t) / 86400000);
};

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const scheduleText = (r) => (r.frequency === 'weekly' ? `every ${WEEKDAYS[r.paymentDay - 1]}` : `the ${ordinal(r.paymentDay)} monthly`);

const emptyForm = { email: '', frequency: 'monthly', paymentDay: '1', monthlyAmount: '', startsOn: today(), notes: '' };

/**
 * Members paying on a fixed day each month or each week: who's due next, how
 * much, how many payments are left, and who has missed their last due date.
 * Plans are set here; payments come in from PayFast or Record EFT.
 */
const SORTS = [
  { id: 'nextDue', label: 'Next due date' },
  { id: 'amount', label: 'Amount, largest first' },
  { id: 'balance', label: 'Balance left, largest first' },
  { id: 'paymentsLeft', label: 'Payments left, most first' },
  { id: 'lastPaid', label: 'Last paid, oldest first' },
  { id: 'name', label: 'Name, A to Z' },
];

// Late plans first unless sorting by name, then the chosen order.
function sortRows(rows, sortBy) {
  const byName = (a, b) => (a.name || '').localeCompare(b.name || '');
  const keyed = {
    nextDue: (a, b) => (a.nextDue || '').localeCompare(b.nextDue || ''),
    amount: (a, b) => (b.amountDue || 0) - (a.amountDue || 0),
    balance: (a, b) => (b.moneyOwed || 0) - (a.moneyOwed || 0),
    paymentsLeft: (a, b) => (b.paymentsLeft ?? -1) - (a.paymentsLeft ?? -1),
    lastPaid: (a, b) => (a.lastPaidOn || '').localeCompare(b.lastPaidOn || ''),
    name: byName,
  }[sortBy] || byName;
  return [...rows].sort((a, b) => {
    if (sortBy !== 'name' && a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    return keyed(a, b) || byName(a, b);
  });
}

export default function UpcomingEftPayments({ members = [], isMockSession = false, onOpenMember }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(!isMockSession);
  const [form, setForm] = useState(null);
  const [memberQuery, setMemberQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [blocking, setBlocking] = useState({ enabled: false, daysLate: 3, paused: new Set() });
  const [savingBlocking, setSavingBlocking] = useState(false);
  const [sortBy, setSortBy] = useState('nextDue');
  // "I've paid" reports from members (122_my_payments.sql), oldest first.
  const [reports, setReports] = useState([]);
  const [reportBusy, setReportBusy] = useState(null);

  const load = useCallback(async () => {
    if (isMockSession) return;
    try {
      const [plans, block, pending] = await Promise.all([fetchUpcomingEftPayments(), fetchPaymentBlocking(), fetchPendingPaymentReports()]);
      setRows(plans);
      setBlocking(block);
      setReports(pending);
      setError(null);
    } catch (err) {
      setError(err.message || 'Could not load payment plans.');
    } finally {
      setLoading(false);
    }
  }, [isMockSession]);

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    Promise.all([fetchUpcomingEftPayments(), fetchPaymentBlocking(), fetchPendingPaymentReports()])
      .then(([data, block, pending]) => { if (alive) { setRows(data); setBlocking(block); setReports(pending); setError(null); } })
      .catch((err) => { if (alive) setError(err.message || 'Could not load payment plans.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [isMockSession]);

  const openNew = () => { setForm(emptyForm); setMemberQuery(''); };
  const openEdit = (r) => {
    setForm({ email: r.email, frequency: r.frequency, paymentDay: String(r.paymentDay), monthlyAmount: String(r.monthlyAmount), startsOn: r.startsOn, notes: r.notes });
    setMemberQuery(`${r.name} (${r.email})`);
  };

  const onMemberQuery = (e) => {
    const value = e.target.value;
    setMemberQuery(value);
    const picked = members.find((m) => `${m.member} (${m.email})` === value);
    setForm((f) => ({ ...f, email: picked ? picked.email : value.trim() }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const day = Number(form.paymentDay);
    const maxDay = form.frequency === 'weekly' ? 7 : 31;
    if (!form.email || !day || day < 1 || day > maxDay || !(Number(form.monthlyAmount) > 0)) {
      setError(form.frequency === 'weekly' ? 'Pick a member, a weekday and an amount.' : 'Pick a member, a day from 1 to 31 and an amount.');
      return;
    }
    setSaving(true);
    try {
      await saveEftPaymentPlan(form);
      setForm(null);
      await load();
    } catch (err) {
      setError(err.message || 'Could not save the plan.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (r) => {
    if (!window.confirm(`Remove ${r.name}'s payment plan? Their payments and balance stay as they are.`)) return;
    try {
      await removeEftPaymentPlan(r.email);
      await load();
    } catch (err) {
      setError(err.message || 'Could not remove the plan.');
    }
  };

  const toggleBlocking = async () => {
    const turningOn = !blocking.enabled;
    const lateNow = rows.filter((r) => r.overdue && daysFromToday(r.missedDue) <= -blocking.daysLate);
    const warning = turningOn
      ? `Pause portal access for members who are ${blocking.daysLate}+ days late on a plan payment?${lateNow.length ? `\n\nThis pauses ${lateNow.length} member${lateNow.length === 1 ? '' : 's'} straight away: ${lateNow.map((r) => r.name).join(', ')}.` : ''}\n\nAccess comes back by itself once a payment is recorded.`
      : 'Turn off late-payment pauses? Everyone paused now gets access back.';
    if (!window.confirm(warning)) return;
    setSavingBlocking(true);
    try {
      await setPaymentBlocking(turningOn);
      await load();
    } catch (err) {
      setError(err.message || 'Could not change the late-payment pause.');
    } finally {
      setSavingBlocking(false);
    }
  };

  const nameFor = (email) => rows.find((r) => r.email.toLowerCase() === email.toLowerCase())?.name
    || members.find((m) => m.email.toLowerCase() === email.toLowerCase())?.member || email;
  const viewProof = async (r) => {
    try {
      window.open(await paymentProofUrl(r.proofPath), '_blank', 'noopener');
    } catch (err) {
      setError(err.message || 'Could not open the proof of payment.');
    }
  };
  const confirmReport = async (r) => {
    const input = window.prompt(`Confirm ${nameFor(r.email)}'s EFT of R${r.amount} on ${r.paidOn}? Check your bank first. Change the amount if what arrived is different.`, String(r.amount));
    if (input === null) return;
    if (!(Number(input) > 0)) { setError('Enter the amount that arrived.'); return; }
    setReportBusy(r.id);
    try {
      await confirmPaymentReport(r.id, Number(input));
      await load();
    } catch (err) {
      setError(err.message || 'Could not confirm the payment.');
    } finally {
      setReportBusy(null);
    }
  };
  const declineReport = async (r) => {
    const note = window.prompt(`Decline ${nameFor(r.email)}'s report of R${r.amount}? Add a note they'll see (optional).`, 'Not in the bank yet');
    if (note === null) return;
    setReportBusy(r.id);
    try {
      await declinePaymentReport(r.id, note);
      await load();
    } catch (err) {
      setError(err.message || 'Could not decline the report.');
    } finally {
      setReportBusy(null);
    }
  };
  const reportedEmails = new Set(reports.map((r) => r.email.toLowerCase()));

  const setUpPlanFor = (m) => {
    setForm({ ...emptyForm, email: m.email, monthlyAmount: '' });
    setMemberQuery(`${m.member} (${m.email})`);
  };

  // Members who owe money but have no plan: nothing reminds them, and
  // nothing says when the money is coming. Each gets a one-click set-up.
  const onPlan = new Set(rows.map((r) => r.email.toLowerCase()));
  const owingWithoutPlan = loading ? [] : members
    .filter((m) => m.status !== 'Left' && Number(m.profile?.moneyOwed) > 0 && !onPlan.has(m.email.toLowerCase()))
    .sort((a, b) => Number(b.profile.moneyOwed) - Number(a.profile.moneyOwed));
  const owingTotal = owingWithoutPlan.reduce((s, m) => s + Number(m.profile.moneyOwed), 0);

  const overdueCount = rows.filter((r) => r.overdue).length;
  const dueIn30 = rows.filter((r) => daysFromToday(r.nextDue) <= 30).reduce((s, r) => s + (r.amountDue || 0), 0);
  const cell = { padding: '12px 8px', verticalAlign: 'top' };
  const label = { display: 'block', fontSize: '0.8rem', marginBottom: '4px', color: 'var(--text-secondary)' };

  return (
    <div className="glass-card" style={{ marginBottom: '32px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Landmark size={20} color="var(--accent-cyan)" />
          <h3 style={{ margin: 0 }}>Payment Plans</h3>
          {overdueCount > 0 && <span className="badge badge-danger">{overdueCount} overdue</span>}
        </div>
        <button type="button" className="btn btn-secondary" onClick={openNew} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Plus size={14} /> Add plan
        </button>
      </div>
      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 16px' }}>
        Members who pay on a set day each month or each week, by EFT or PayFast. A plan with a total ends by itself once it's paid off. PayFast payments count automatically; record EFTs with Record EFT as usual. From January, members on a monthly plan will get an email reminder 3 days before each due date, and everyone gets a nudge 3 days after a missed one.
        {rows.length > 0 && <> Expected in the next 30 days: <strong style={{ color: 'var(--text-primary)' }}>{rand(dueIn30)}</strong>.</>}
      </p>

      {!isMockSession && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', padding: '10px 14px', marginBottom: '16px', borderRadius: 'var(--border-radius-sm)', border: '1px solid var(--border-color)' }}>
          <div style={{ fontSize: '0.82rem' }}>
            <strong>Pause access when {blocking.daysLate}+ days late: {blocking.enabled ? 'On' : 'Off'}</strong>
            <span style={{ color: 'var(--text-secondary)' }}>
              {blocking.enabled
                ? ` · ${blocking.paused.size} paused now. Recording their payment gives access back straight away.`
                : ' · Members stay in the portal however late a payment is.'}
            </span>
          </div>
          <button type="button" className={`btn ${blocking.enabled ? 'btn-secondary' : 'btn-primary'}`} disabled={savingBlocking || loading} onClick={toggleBlocking} style={{ fontSize: '0.78rem', padding: '6px 12px' }}>
            {savingBlocking ? 'Saving…' : blocking.enabled ? 'Turn off' : 'Turn on'}
          </button>
        </div>
      )}

      {error && (
        <div style={{ padding: '10px 14px', marginBottom: '12px', borderRadius: 'var(--border-radius-sm)', background: 'rgba(var(--danger-rgb), 0.1)', border: '1px solid rgba(var(--danger-rgb), 0.2)', color: 'var(--danger)', fontSize: '0.85rem' }}>
          {error}
        </div>
      )}

      {reports.length > 0 && (
        <div style={{ padding: '12px 16px', marginBottom: '16px', borderRadius: 'var(--border-radius-sm)', background: 'rgba(var(--accent-rgb), 0.06)', border: '1px solid rgba(var(--accent-rgb), 0.35)' }}>
          <div style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: '8px' }}>
            {reports.length} payment{reports.length === 1 ? '' : 's'} members say they've made. Check your bank, then confirm.
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {reports.map((r) => (
              <div key={r.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', fontSize: '0.85rem' }}>
                <div>
                  {onOpenMember ? (
                    <button type="button" onClick={() => onOpenMember(r.email)} style={{ font: 'inherit', fontWeight: 600, background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text-primary)' }}>{nameFor(r.email)}</button>
                  ) : <strong>{nameFor(r.email)}</strong>}
                  <span style={{ color: 'var(--text-secondary)' }}> · {rand(r.amount)} on {r.paidOn}</span>
                  {r.note && <span style={{ color: 'var(--text-muted)' }}> · “{r.note}”</span>}
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {r.proofPath && <button type="button" className="btn btn-secondary" onClick={() => viewProof(r)} style={{ fontSize: '0.75rem', padding: '5px 10px' }}>View proof</button>}
                  <button type="button" className="btn btn-primary" disabled={reportBusy === r.id} onClick={() => confirmReport(r)} style={{ fontSize: '0.75rem', padding: '5px 10px' }}>Confirm</button>
                  <button type="button" className="btn btn-secondary" disabled={reportBusy === r.id} onClick={() => declineReport(r)} style={{ fontSize: '0.75rem', padding: '5px 10px' }}>Decline</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {owingWithoutPlan.length > 0 && (
        <div style={{ padding: '12px 16px', marginBottom: '16px', borderRadius: 'var(--border-radius-sm)', background: 'rgba(var(--warning-rgb), 0.08)', border: '1px solid rgba(var(--warning-rgb), 0.25)' }}>
          <div style={{ fontSize: '0.85rem', marginBottom: '8px' }}>
            <strong>{owingWithoutPlan.length} member{owingWithoutPlan.length === 1 ? ' owes' : 's owe'} {rand(owingTotal)} with no payment plan.</strong>{' '}
            <span style={{ color: 'var(--text-secondary)' }}>Without a plan they get no reminders. Set a day and amount for each.</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {owingWithoutPlan.map((m) => (
              <button key={m.email} type="button" className="btn btn-secondary" onClick={() => setUpPlanFor(m)} style={{ fontSize: '0.78rem', padding: '5px 10px' }}>
                {m.member} · {rand(m.profile.moneyOwed)}
              </button>
            ))}
          </div>
        </div>
      )}

      {form && (
        <form onSubmit={submit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', padding: '16px', marginBottom: '16px', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius-sm)' }}>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={label} htmlFor="eftplan-member">Member</label>
            <input id="eftplan-member" className="form-input" list="eftplan-members" placeholder="Search by name or email" value={memberQuery} onChange={onMemberQuery} />
            <datalist id="eftplan-members">
              {members.map((m) => <option key={m.email} value={`${m.member} (${m.email})`} />)}
            </datalist>
          </div>
          <div>
            <label style={label} htmlFor="eftplan-frequency">How often</label>
            <select id="eftplan-frequency" className="form-input" value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value, paymentDay: e.target.value === 'weekly' ? '5' : '1' })}>
              <option value="monthly">Monthly</option>
              <option value="weekly">Weekly</option>
            </select>
          </div>
          <div>
            <label style={label} htmlFor="eftplan-day">{form.frequency === 'weekly' ? 'Pays every' : 'Pays on day'}</label>
            {form.frequency === 'weekly' ? (
              <select id="eftplan-day" className="form-input" value={form.paymentDay} onChange={(e) => setForm({ ...form, paymentDay: e.target.value })}>
                {WEEKDAYS.map((d, i) => <option key={d} value={String(i + 1)}>{d}</option>)}
              </select>
            ) : (
              <input id="eftplan-day" type="number" min="1" max="31" className="form-input" value={form.paymentDay} onChange={(e) => setForm({ ...form, paymentDay: e.target.value })} />
            )}
          </div>
          <div>
            <label style={label} htmlFor="eftplan-amount">{form.frequency === 'weekly' ? 'Weekly' : 'Monthly'} amount (R)</label>
            <input id="eftplan-amount" type="number" min="0" step="0.01" className="form-input" value={form.monthlyAmount} onChange={(e) => setForm({ ...form, monthlyAmount: e.target.value })} />
          </div>
          <div>
            <label style={label} htmlFor="eftplan-start">First payment due</label>
            <input id="eftplan-start" type="date" className="form-input" value={form.startsOn} onChange={(e) => setForm({ ...form, startsOn: e.target.value })} />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={label} htmlFor="eftplan-notes">Notes</label>
            <input id="eftplan-notes" className="form-input" placeholder="Optional" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <p style={{ gridColumn: '1 / -1', margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Paying off a package? Set their Expected Total on the Members tab so the plan knows when it ends.
          </p>
          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setForm(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save plan'}</button>
          </div>
        </form>
      )}

      {loading ? (
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Loading…</p>
      ) : rows.length === 0 ? (
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No payment plans yet.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', marginBottom: '8px' }}>
            <label htmlFor="eftplan-sort" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Sort by</label>
            <select id="eftplan-sort" className="form-input" value={sortBy} onChange={(e) => setSortBy(e.target.value)} style={{ width: 'auto', padding: '6px 10px', fontSize: '0.8rem' }}>
              {SORTS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                <th style={{ padding: '10px 8px', color: 'var(--text-muted)' }}>Member</th>
                <th style={{ padding: '10px 8px', color: 'var(--text-muted)' }}>Next due</th>
                <th style={{ padding: '10px 8px', color: 'var(--text-muted)' }}>Amount</th>
                <th style={{ padding: '10px 8px', color: 'var(--text-muted)' }}>Balance</th>
                <th style={{ padding: '10px 8px', color: 'var(--text-muted)' }}>Last paid</th>
                <th style={{ padding: '10px 8px' }} aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {sortRows(rows, sortBy).map((r) => {
                const days = daysFromToday(r.nextDue);
                return (
                  <tr key={r.email} style={{ borderBottom: '1px solid rgba(var(--overlay-rgb), 0.04)' }}>
                    <td style={cell}>
                      {onOpenMember ? (
                        <button type="button" onClick={() => onOpenMember(r.email)} title="Open member profile" style={{ font: 'inherit', fontWeight: 600, background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text-primary)', textAlign: 'left', textDecoration: 'underline', textDecorationColor: 'var(--border-color)', textUnderlineOffset: '3px' }}>
                          {r.name}
                        </button>
                      ) : (
                        <div style={{ fontWeight: 600 }}>{r.name}</div>
                      )}
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{r.email}</div>
                      {r.notes && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>{r.notes}</div>}
                      {blocking.paused.has(r.email.toLowerCase()) && <span className="badge badge-danger" style={{ fontSize: '0.65rem', marginTop: '4px', display: 'inline-block' }}>Access paused</span>}
                      {reportedEmails.has(r.email.toLowerCase()) && <span className="badge" style={{ fontSize: '0.65rem', marginTop: '4px', marginLeft: '4px', display: 'inline-block' }}>Payment reported</span>}
                    </td>
                    <td style={cell}>
                      {r.overdue && (
                        <div><span className="badge badge-danger" style={{ fontSize: '0.65rem' }}>Missed {r.missedDue}</span></div>
                      )}
                      <div style={{ fontWeight: 600, color: 'var(--accent-cyan)', marginTop: r.overdue ? '4px' : 0 }}>{r.nextDue}</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        {days === 0 ? 'Today' : `In ${days} day${days === 1 ? '' : 's'}`} · {scheduleText(r)}
                      </div>
                    </td>
                    <td style={{ ...cell, fontWeight: 700 }}>{rand(r.amountDue)}</td>
                    <td style={cell}>
                      {r.expectedTotal !== null ? (
                        <>
                          <div>{rand(r.moneyOwed)} of {rand(r.expectedTotal)}</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{r.paymentsLeft} payment{r.paymentsLeft === 1 ? '' : 's'} left</div>
                        </>
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Ongoing {r.frequency === 'weekly' ? 'weekly' : 'monthly'}</span>
                      )}
                    </td>
                    <td style={cell}>{r.lastPaidOn || '—'}</td>
                    <td style={{ ...cell, whiteSpace: 'nowrap', textAlign: 'right' }}>
                      <button type="button" className="btn btn-secondary" title="Edit plan" aria-label={`Edit ${r.name}'s plan`} onClick={() => openEdit(r)} style={{ padding: '6px 8px', marginRight: '6px' }}><Pencil size={14} /></button>
                      <button type="button" className="btn btn-secondary" title="Remove plan" aria-label={`Remove ${r.name}'s plan`} onClick={() => remove(r)} style={{ padding: '6px 8px' }}><Trash2 size={14} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
