import { useState } from 'react';
import { X, HandCoins, Coffee, Mail, Check } from 'lucide-react';
import { requestPaymentStretch } from '../lib/retentionData';

const rand = (n) => `R${Number(n || 0).toLocaleString('en-ZA', { maximumFractionDigits: 2 })}`;

/**
 * "Struggling to pay?" (121_retention.sql). A member can ask to pay a
 * smaller amount over more months instead of stopping; Siya approves it on
 * the Members tab. Time rather than money? Take a Break is one click away.
 */
export default function PaymentHelpModal({ help, onClose, onSent, onTakeBreak, isOnBreak }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);

  const per = help.frequency === 'weekly' ? 'a week' : 'a month';
  const unit = help.frequency === 'weekly' ? 'week' : 'month';
  const value = Number(amount);
  const nowLeft = help.monthly && help.owed ? Math.ceil(help.owed / help.monthly) : null;
  const newLeft = value > 0 && help.owed ? Math.ceil(help.owed / value) : null;

  const submit = async (e) => {
    e.preventDefault();
    if (!(value >= 100)) { setError('Enter an amount of at least R100.'); return; }
    if (help.monthly && value >= help.monthly) { setError(`Enter an amount smaller than the ${rand(help.monthly)} you pay now.`); return; }
    setSending(true);
    setError(null);
    try {
      await requestPaymentStretch(value, note);
      setSent(true);
      onSent?.();
    } catch (err) {
      setError(err.message || 'That did not send. Try again, or email Siya.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      style={{ position: 'fixed', inset: 0, backgroundColor: 'var(--modal-backdrop)', backdropFilter: 'blur(8px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}
      onClick={onClose}
    >
      <div
        className="glass-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-help-title"
        style={{ width: '100%', maxWidth: '520px', maxHeight: '85vh', overflowY: 'auto', padding: '32px', border: '1px solid var(--accent-cyan)', position: 'relative' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          style={{ position: 'absolute', top: '20px', right: '20px', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', borderRadius: '50%', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
        >
          <X size={18} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
          <HandCoins size={22} color="var(--accent-cyan)" />
          <h2 id="payment-help-title" style={{ fontSize: '1.3rem', fontWeight: 700 }}>Struggling to pay?</h2>
        </div>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '20px', lineHeight: 1.5 }}>
          Money gets tight sometimes. Before you think about stopping, you can spread what you owe over more {unit}s with a smaller payment. You keep your access and your progress.
        </p>

        {(help.monthly || help.owed > 0) && (
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
            {help.monthly && (
              <div style={{ flex: 1, minWidth: '140px', padding: '12px 14px', borderRadius: 'var(--border-radius-sm)', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>You pay now</div>
                <div style={{ fontWeight: 700 }}>{rand(help.monthly)} {per}</div>
              </div>
            )}
            {help.owed > 0 && (
              <div style={{ flex: 1, minWidth: '140px', padding: '12px 14px', borderRadius: 'var(--border-radius-sm)', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Left to pay</div>
                <div style={{ fontWeight: 700 }}>{rand(help.owed)}{nowLeft ? ` · ${nowLeft} payments` : ''}</div>
              </div>
            )}
          </div>
        )}

        {sent || help.pending ? (
          <div style={{ padding: '14px 16px', borderRadius: 'var(--border-radius-sm)', background: 'rgba(var(--success-rgb), 0.08)', border: '1px solid rgba(var(--success-rgb), 0.25)', fontSize: '0.88rem', display: 'flex', gap: '10px', alignItems: 'flex-start', marginBottom: '20px' }}>
            <Check size={18} color="var(--success)" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Request sent.</strong> You asked to pay {rand(sent ? value : help.pending.amount)} {per}. Siya will look at it and let you know. Until then, keep paying what you can.
            </div>
          </div>
        ) : (
          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
            <div>
              <label htmlFor="payment-help-amount" style={{ display: 'block', fontSize: '0.8rem', marginBottom: '4px', color: 'var(--text-secondary)' }}>What could you manage {per}? (R)</label>
              <input id="payment-help-amount" type="number" min="100" step="50" className="form-input" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={help.monthly ? String(Math.round(help.monthly / 2)) : '500'} />
              {newLeft && nowLeft && value < help.monthly && (
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>That's about {newLeft} payments instead of {nowLeft}.</div>
              )}
            </div>
            <div>
              <label htmlFor="payment-help-note" style={{ display: 'block', fontSize: '0.8rem', marginBottom: '4px', color: 'var(--text-secondary)' }}>Anything Siya should know? (optional)</label>
              <textarea id="payment-help-note" className="form-input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
            </div>
            {error && <div style={{ fontSize: '0.82rem', color: 'var(--danger)' }}>{error}</div>}
            <button type="submit" className="btn btn-primary" disabled={sending}>{sending ? 'Sending…' : 'Ask for smaller payments'}</button>
          </form>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--border-color)', paddingTop: '16px', fontSize: '0.85rem' }}>
          {!isOnBreak && (
            <button type="button" onClick={onTakeBreak} style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text-primary)', font: 'inherit', textAlign: 'left' }}>
              <Coffee size={16} color="var(--accent-cyan)" /> Short on time, not money? Take a Break instead.
            </button>
          )}
          <a href="mailto:siya@hackinghub.co.za?subject=Payments" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)' }}>
            <Mail size={16} /> Rather talk it through? Email siya@hackinghub.co.za
          </a>
        </div>
      </div>
    </div>
  );
}
