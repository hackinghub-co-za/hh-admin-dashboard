import { useEffect, useState } from 'react';
import { Landmark } from 'lucide-react';
import { fetchLatestBankBalance, saveBankBalance } from '../lib/bankBalanceData';
import { formatDate } from '../lib/dateFormat';
import { friendlyErrorMessage } from '../lib/errorMessages';

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Bank balance on the Finances tab, typed in by hand. Runway in the
 * Investor view on Insights uses the latest one.
 */
export default function BankBalanceCard({ isMockSession = false, userEmail }) {
  const [latest, setLatest] = useState(null);
  const [loading, setLoading] = useState(!isMockSession);
  const [amount, setAmount] = useState('');
  const [asOf, setAsOf] = useState(todayIso);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    fetchLatestBankBalance()
      .then((row) => { if (alive) setLatest(row); })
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
      if (isMockSession) setLatest({ balance, asOf });
      else {
        await saveBankBalance({ balance, asOf, updatedBy: userEmail });
        // Entering an older day's balance must not replace a newer one.
        setLatest((prev) => (prev && prev.asOf > asOf ? prev : { balance, asOf }));
      }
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
            <h3 style={{ margin: 0 }}>Bank balance</h3>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700 }}>
            {latest ? `R ${latest.balance.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            {loading ? 'Loading...' : latest ? `As of ${formatDate(latest.asOf)}. Runway on Insights uses this.` : 'Nothing entered yet. Runway on Insights needs this.'}
          </div>
        </div>
        <form onSubmit={save} style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <input type="number" step="0.01" className="form-input" aria-label="Bank balance in rand" placeholder="Balance (R)" style={{ width: '150px' }} value={amount} onChange={(e) => setAmount(e.target.value)} />
          <input type="date" className="form-input" aria-label="Date of this balance" style={{ width: '160px' }} max={todayIso()} value={asOf} onChange={(e) => setAsOf(e.target.value)} />
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save balance'}</button>
        </form>
      </div>
      {error && <p role="alert" style={{ fontSize: '0.85rem', color: 'var(--danger)', marginTop: '12px' }}>{error}</p>}
    </div>
  );
}
