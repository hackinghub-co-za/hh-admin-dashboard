import { useState } from 'react';
import { Landmark, Copy, Check, CircleCheck, X } from 'lucide-react';
import { BANK_DETAILS } from '../lib/bankDetails';
import { reportMyPayment } from '../lib/myPaymentsData';
import { friendlyErrorMessage } from '../lib/errorMessages';

// Pay by EFT for a plan upgrade or a merch order: the amount, the bank
// details and the reference to use. Upgrades get an "I've paid" button that
// sends Siya a payment report (122_my_payments.sql) to confirm. Merch orders
// don't, because a confirmed report counts as a membership payment: Siya
// marks the order Paid on the admin Merch Orders page instead.

const todayIso = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Johannesburg' });
const rand = (n) => `R${Number(n || 0).toLocaleString('en-ZA', { maximumFractionDigits: 2 })}`;

function CopyValue({ value, label }) {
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

export default function EftCheckout({ title, amount, amountNote, reference, afterText, reportNote, userEmail, onClose }) {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);
  const label = { fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: '4px' };

  const report = async () => {
    setSending(true);
    setError(null);
    try {
      await reportMyPayment({ email: userEmail, amount, paidOn: todayIso(), note: reportNote });
      setSent(true);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="glass-card" style={{ border: '1px solid var(--accent-cyan)', marginBottom: '24px' }} role="region" aria-label={title}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '12px' }}>
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}><Landmark size={20} color="var(--accent-cyan)" /> {title}</h3>
        {onClose && (
          <button type="button" aria-label="Close" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'inline-flex' }}><X size={18} /></button>
        )}
      </div>
      <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', margin: '0 0 16px' }}>
        Pay <strong style={{ color: 'var(--text-primary)' }}>{rand(amount)}</strong>{amountNote ? ` ${amountNote}` : ''} by EFT into the account below.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '14px', marginBottom: '16px' }}>
        {BANK_DETAILS.map(([k, v]) => (
          <div key={k}>
            <div style={label}>{k}</div>
            <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '2px' }}>{v}{/\d/.test(v) && <CopyValue value={v} label={k} />}</div>
          </div>
        ))}
        <div>
          <div style={label}>Reference</div>
          <div style={{ fontWeight: 700, color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: '2px' }}>{reference}<CopyValue value={reference} label="reference" /></div>
        </div>
      </div>
      {afterText && <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0 0 12px' }}>{afterText}</p>}
      {reportNote && !sent && (
        <button type="button" className="btn btn-primary" onClick={report} disabled={sending} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <CircleCheck size={16} /> {sending ? 'Sending…' : "I've paid"}
        </button>
      )}
      {sent && <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--success)' }}>Thanks. Siya will check the bank and confirm it, usually within a couple of days.</p>}
      {error && <p style={{ margin: '10px 0 0', fontSize: '0.85rem', color: 'var(--danger)' }}>{error}</p>}
    </div>
  );
}
