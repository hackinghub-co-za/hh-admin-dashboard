import { useEffect, useState } from 'react';
import { Landmark } from 'lucide-react';
import { BANK_ACCOUNTS, fetchBankBalances, saveBankBalance } from '../lib/bankBalanceData';
import { formatDate } from '../lib/dateFormat';
import { friendlyErrorMessage } from '../lib/errorMessages';

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const LABELS = { Current: 'Current account', Savings: 'Savings account' };
const zar = (n) => `R ${n.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * Current and savings balances on the Finances tab, typed in by hand.
 * Runway in the Investor view on Insights uses the latest of each.
 */
export default function BankBalanceCard({ isMockSession = false, userEmail }) {
  const [latest, setLatest] = useState({});
  const [account, setAccount] = useState(BANK_ACCOUNTS[0]);
  const [loading, setLoading] = useState(!isMockSession);
  const [amount, setAmount] = useState('');
  const [asOf, setAsOf] = useState(todayIso);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    fetchBankBalances()
      .then((rows) => { if (alive) setLatest(rows); })
      .catch((err) => { if (alive) setError(friendlyErrorMessage(err)); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [isMockSession]);

  const save = async (e) => {
    e.preventDefault();
    const balance = Number(amount);
    if (amount.trim() === '' || !Number.isFinite(balance) || !asOf) { setError('Add the balance and the date.'); return; }
    if (asOf > todayIso()) { setError("The date can't be in the future."); return; }
    setSaving(true);
    setError(null);
    try {
      if (!isMockSession) await saveBankBalance({ account, balance, asOf, updatedBy: userEmail });
      // Entering an older day's balance must not replace a newer one.
      setLatest((prev) => (prev[account]?.asOf > asOf ? prev : { ...prev, [account]: { balance, asOf } }));
      setAmount('');
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="glass-card" style={{ marginBottom: '32px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <Landmark size={20} color="var(--success)" />
            <h3 style={{ margin: 0 }}>Bank balances</h3>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px 36px' }}>
            {BANK_ACCOUNTS.map((a) => (
              <div key={a}>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{LABELS[a]}</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{latest[a] ? zar(latest[a].balance) : '—'}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{loading ? 'Loading...' : latest[a] ? `As of ${formatDate(latest[a].asOf)}` : 'Not entered yet'}</div>
              </div>
            ))}
            {latest.Current && latest.Savings && (
              <div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Total</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--success)' }}>{zar(latest.Current.balance + latest.Savings.balance)}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Used for runway on Insights</div>
              </div>
            )}
          </div>
        </div>
        <form onSubmit={save} style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <select className="form-input" aria-label="Account" style={{ width: 'auto' }} value={account} onChange={(e) => setAccount(e.target.value)}>
            {BANK_ACCOUNTS.map((a) => <option key={a} value={a}>{LABELS[a]}</option>)}
          </select>
          <input type="number" step="0.01" className="form-input" aria-label="Bank balance in rand" placeholder="Balance (R)" style={{ width: '150px' }} value={amount} onChange={(e) => setAmount(e.target.value)} />
          <input type="date" className="form-input" aria-label="Date of this balance" style={{ width: '160px' }} max={todayIso()} value={asOf} onChange={(e) => setAsOf(e.target.value)} />
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save balance'}</button>
        </form>
      </div>
      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '14px' }}>Moving money into savings isn't an expense. Update both balances instead.</p>
      {error && <p role="alert" style={{ fontSize: '0.85rem', color: 'var(--danger)', marginTop: '12px' }}>{error}</p>}
    </div>
  );
}
