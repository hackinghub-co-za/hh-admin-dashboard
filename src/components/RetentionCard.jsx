import { useCallback, useEffect, useState } from 'react';
import { HandCoins, Check, X } from 'lucide-react';
import { fetchRetentionAttempts, applyPaymentStretch, declineRetentionRequest } from '../lib/retentionData';

const rand = (n) => `R${Number(n || 0).toLocaleString('en-ZA', { maximumFractionDigits: 2 })}`;
const OUTCOME_LABEL = { stayed: 'Kept', left: 'Left anyway', declined: 'Declined' };
const OUTCOME_BADGE = { stayed: 'badge-success', left: 'badge-danger', declined: '' };

/**
 * "Before you go" (121_retention.sql) on the Members tab: members asking for
 * smaller payments (approve changes their plan amount), and how this
 * month's save offers ended.
 */
export default function RetentionCard({ members = [], isMockSession = false, onOpenMember }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    if (isMockSession) return;
    try {
      setRows(await fetchRetentionAttempts());
      setError(null);
    } catch (err) {
      setError(err.message || 'Could not load payment requests.');
    }
  }, [isMockSession]);

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    fetchRetentionAttempts()
      .then((data) => { if (alive) { setRows(data); setError(null); } })
      .catch((err) => { if (alive) setError(err.message || 'Could not load payment requests.'); });
    return () => { alive = false; };
  }, [isMockSession]);

  const nameFor = (email) => members.find((m) => m.email.toLowerCase() === email.toLowerCase())?.member || email;
  const pending = rows.filter((r) => r.outcome === 'pending');
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const thisMonth = rows.filter((r) => r.outcome !== 'pending' && new Date(r.resolvedAt || r.createdAt) >= monthStart);
  const kept = thisMonth.filter((r) => r.outcome === 'stayed').length;
  const lost = thisMonth.filter((r) => r.outcome === 'left').length;
  const recent = rows.filter((r) => r.outcome !== 'pending').slice(0, 5);

  if (isMockSession || (!error && rows.length === 0)) return null;

  const approve = async (r) => {
    const input = window.prompt(`New payment amount for ${nameFor(r.email)} (R). This replaces their plan amount.`, String(r.proposedAmount || ''));
    if (input === null) return;
    if (!(Number(input) > 0)) { setError('Enter an amount in rand.'); return; }
    setBusyId(r.id);
    try {
      await applyPaymentStretch(r.email, Number(input));
      await load();
    } catch (err) {
      setError(err.message || 'Could not change their plan.');
    } finally {
      setBusyId(null);
    }
  };
  const decline = async (r) => {
    if (!window.confirm(`Decline ${nameFor(r.email)}'s request? Their plan stays as it is. Let them know yourself.`)) return;
    setBusyId(r.id);
    try {
      await declineRetentionRequest(r.id);
      await load();
    } catch (err) {
      setError(err.message || 'Could not update the request.');
    } finally {
      setBusyId(null);
    }
  };

  const nameEl = (email) => (onOpenMember
    ? <button type="button" onClick={() => onOpenMember(email)} style={{ font: 'inherit', fontWeight: 600, background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text-primary)' }}>{nameFor(email)}</button>
    : <span style={{ fontWeight: 600 }}>{nameFor(email)}</span>);

  return (
    <div className="glass-card" style={{ marginBottom: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <HandCoins size={18} color="var(--warning)" />
          <h3 style={{ margin: 0 }}>Before you go</h3>
          {pending.length > 0 && <span className="badge badge-danger" style={{ fontSize: '0.7rem' }}>{pending.length} waiting</span>}
        </div>
        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
          This month: <strong style={{ color: 'var(--text-primary)' }}>{kept} kept</strong> · {lost} left after an offer
        </div>
      </div>

      {error && <p style={{ color: 'var(--danger)', fontSize: '0.82rem', margin: '0 0 10px' }}>{error}</p>}

      {pending.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: recent.length ? '16px' : 0 }}>
          {pending.map((r) => (
            <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', padding: '12px 14px', borderRadius: 'var(--border-radius-sm)', border: '1px solid rgba(var(--warning-rgb), 0.3)', background: 'rgba(var(--warning-rgb), 0.05)' }}>
              <div style={{ fontSize: '0.85rem' }}>
                {nameEl(r.email)}
                <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                  Asks to pay {rand(r.proposedAmount)}{r.currentAmount ? ` instead of ${rand(r.currentAmount)}` : ''} · {new Date(r.createdAt).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}
                </div>
                {r.note && <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem', marginTop: '2px' }}>“{r.note}”</div>}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className="btn btn-primary" disabled={busyId === r.id} onClick={() => approve(r)} style={{ fontSize: '0.78rem', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '4px' }}><Check size={14} /> Approve</button>
                <button type="button" className="btn btn-secondary" disabled={busyId === r.id} onClick={() => decline(r)} style={{ fontSize: '0.78rem', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '4px' }}><X size={14} /> Decline</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {recent.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Recent</div>
          {recent.map((r) => (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', flexWrap: 'wrap' }}>
              <span className={`badge ${OUTCOME_BADGE[r.outcome]}`} style={{ fontSize: '0.65rem' }}>{OUTCOME_LABEL[r.outcome]}</span>
              {nameEl(r.email)}
              <span style={{ color: 'var(--text-secondary)' }}>
                {r.offer === 'stretch' && r.proposedAmount ? `${r.currentAmount ? `${rand(r.currentAmount)} to ` : ''}${rand(r.proposedAmount)}` : r.offer === 'break' ? 'offered a break' : r.reason}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
