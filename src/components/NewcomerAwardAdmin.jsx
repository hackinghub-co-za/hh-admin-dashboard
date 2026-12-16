import { useEffect, useState } from 'react';
import { Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';
import { fetchNewcomerResults } from '../lib/newcomerAwardData';
import { friendlyErrorMessage } from '../lib/errorMessages';

// Admin: Best Newcomer of the Month results (119_year_end_awards.sql), one
// month at a time - nominees, live vote counts, reasons and turnout.

const firstOfMonth = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
const fmt = (iso, opts) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-ZA', opts);

export default function NewcomerAwardAdmin({ isMockSession = false }) {
  const [month, setMonth] = useState(() => firstOfMonth(new Date()));
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    fetchNewcomerResults(month)
      .then((d) => { if (alive) { setData(d); setError(null); } })
      .catch((err) => { if (alive) setError(friendlyErrorMessage(err)); });
    return () => { alive = false; };
  }, [month, isMockSession]);

  const shift = (n) => {
    const d = new Date(`${month}T12:00:00`);
    d.setMonth(d.getMonth() + n);
    setMonth(firstOfMonth(d));
  };
  if (isMockSession) return null;
  const top = data?.nominees?.length ? Math.max(...data.nominees.map((n) => Number(n.votes))) : 0;

  return (
    <div className="glass-card" style={{ marginBottom: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '10px' }}>
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}><Sparkles size={18} color="var(--accent-cyan)" /> Best Newcomer of the Month</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button type="button" className="btn btn-secondary" onClick={() => shift(-1)} aria-label="Previous month" style={{ padding: '6px 8px' }}><ChevronLeft size={14} /></button>
          <strong style={{ minWidth: '120px', textAlign: 'center' }}>{fmt(month, { month: 'long', year: 'numeric' })}</strong>
          <button type="button" className="btn btn-secondary" onClick={() => shift(1)} aria-label="Next month" style={{ padding: '6px 8px' }}><ChevronRight size={14} /></button>
        </div>
      </div>
      {error && <p style={{ color: 'var(--danger)', fontSize: '0.85rem' }}>{error}</p>}
      {data && (
        <>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0 0 12px' }}>
            Voting {fmt(data.opens_on, { day: 'numeric', month: 'short' })} to {fmt(data.closes_on, { day: 'numeric', month: 'short' })} · {data.voters} vote{Number(data.voters) === 1 ? '' : 's'} so far
          </p>
          {data.nominees.length === 0 ? (
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>Nobody joined in this window.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {data.nominees.map((n) => (
                <div key={n.name} style={{ padding: '10px 12px', borderRadius: 'var(--border-radius-sm)', border: '1px solid ' + (top > 0 && Number(n.votes) === top ? 'rgba(var(--warning-rgb), 0.5)' : 'var(--border-color)') }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span><strong>{n.name}</strong> <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>joined {fmt(n.joined, { day: 'numeric', month: 'short' })}</span></span>
                    <span style={{ fontWeight: 700 }}>{n.votes} vote{Number(n.votes) === 1 ? '' : 's'}{top > 0 && Number(n.votes) === top ? ' · leading' : ''}</span>
                  </div>
                  {n.reasons.length > 0 && (
                    <ul style={{ margin: '6px 0 0', paddingLeft: '18px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {n.reasons.map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
