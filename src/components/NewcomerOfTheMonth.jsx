import { useEffect, useState } from 'react';
import { Sparkles, Check, Trophy } from 'lucide-react';
import { fetchNewcomerBallot, castNewcomerVote } from '../lib/newcomerAwardData';
import { friendlyErrorMessage } from '../lib/errorMessages';

// Best Newcomer of the Month (119_year_end_awards.sql). The members who
// joined this month are up for it; every current member votes in the
// month's final week. Last month's winner shows here too.

const initials = (name) => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
const safeImg = (url) => (typeof url === 'string' && /^https:\/\//i.test(url) ? url : '');
const fmt = (iso, opts = { day: 'numeric', month: 'long' }) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('en-ZA', opts) : '');

function Avatar({ name, url, size = 44 }) {
  const src = safeImg(url);
  const box = { width: size, height: size, borderRadius: '50%', flexShrink: 0 };
  return src
    ? <img src={src} alt="" style={{ ...box, objectFit: 'cover' }} />
    : <span aria-hidden="true" style={{ ...box, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: size * 0.34, background: 'rgba(var(--accent-rgb), 0.12)', color: 'var(--accent-cyan)' }}>{initials(name)}</span>;
}

export default function NewcomerOfTheMonth({ isMockSession = false, compact = false, onOpen }) {
  const [ballot, setBallot] = useState(null);
  const [error, setError] = useState(null);
  const [picked, setPicked] = useState(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    fetchNewcomerBallot()
      .then((b) => { if (!alive) return; setBallot(b); setPicked(b.myVote?.key || null); setReason(b.myVote?.reason || ''); })
      .catch((err) => { if (alive) setError(friendlyErrorMessage(err)); });
    return () => { alive = false; };
  }, [isMockSession]);

  if (isMockSession || !ballot) return error && !compact ? <p style={{ color: 'var(--danger)', fontSize: '0.85rem' }}>{error}</p> : null;

  const monthName = fmt(ballot.month, { month: 'long' });
  const prevName = fmt(ballot.previous.month, { month: 'long' });
  const candidates = ballot.nominees.filter((n) => !n.me);
  const isOpen = ballot.phase === 'open' && candidates.length > 0;
  const prevWinners = ballot.previous.winners;

  // Dashboard: a one-line nudge, only during voting week.
  if (compact) {
    if (!isOpen || !ballot.canVote) return null;
    return (
      <button
        type="button"
        onClick={onOpen}
        style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer', padding: '12px 16px', marginBottom: '20px', borderRadius: 'var(--border-radius-md)', background: 'rgba(var(--accent-rgb), 0.08)', border: '1px solid rgba(var(--accent-rgb), 0.35)' }}
      >
        <Sparkles size={18} color="var(--accent-cyan)" />
        <span style={{ fontSize: '0.9rem' }}>
          <strong>{ballot.myVote ? `You voted for ${monthName}'s Best Newcomer.` : `Vote for ${monthName}'s Best Newcomer.`}</strong>{' '}
          <span style={{ color: 'var(--text-secondary)' }}>Voting closes {fmt(ballot.closesOn)}.</span>
        </span>
      </button>
    );
  }

  if (!isOpen && prevWinners.length === 0 && candidates.length === 0) return null;

  const vote = async () => {
    if (!picked) return;
    setSaving(true);
    setError(null);
    try {
      await castNewcomerVote(picked, reason);
      setBallot((b) => ({ ...b, myVote: { key: picked, reason } }));
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div id="best-newcomer" className="glass-card" style={{ marginBottom: '32px', border: '1px solid rgba(var(--accent-rgb), 0.45)', scrollMarginTop: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
        <Sparkles size={22} color="var(--accent-cyan)" />
        <h3 style={{ margin: 0 }}>Best Newcomer of {monthName}</h3>
      </div>
      <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0 0 16px' }}>
        {isOpen
          ? `Who made the biggest impression after joining this month? Voting is open until ${fmt(ballot.closesOn)}. You can change your vote until then.`
          : candidates.length > 0
            ? `Everyone who joined in ${monthName} is up for it. Voting opens ${fmt(ballot.opensOn)} and runs to ${fmt(ballot.closesOn)}.`
            : `Members who join in ${monthName} are voted on from ${fmt(ballot.opensOn)}.`}
      </p>

      {prevWinners.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', padding: '12px 14px', marginBottom: '16px', borderRadius: 'var(--border-radius-sm)', background: 'rgba(var(--warning-rgb), 0.08)', border: '1px solid rgba(var(--warning-rgb), 0.3)' }}>
          <Trophy size={18} color="var(--warning)" />
          <span style={{ fontSize: '0.85rem' }}>{prevName}'s Best Newcomer{prevWinners.length > 1 ? 's' : ''}:</span>
          {prevWinners.map((w) => (
            <span key={w.name} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
              <Avatar name={w.name} url={w.headshot} size={28} /> {w.name}
            </span>
          ))}
        </div>
      )}

      {candidates.length > 0 && (
        <div role={isOpen ? 'radiogroup' : undefined} aria-label="Nominees" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '10px', marginBottom: isOpen ? '14px' : 0 }}>
          {candidates.map((n) => {
            const chosen = picked === n.key;
            return (
              <button
                key={n.key}
                type="button"
                role={isOpen ? 'radio' : undefined}
                aria-checked={isOpen ? chosen : undefined}
                disabled={!isOpen || !ballot.canVote}
                onClick={() => setPicked(n.key)}
                style={{ display: 'flex', alignItems: 'center', gap: '10px', textAlign: 'left', font: 'inherit', color: 'inherit', cursor: isOpen ? 'pointer' : 'default', padding: '10px 12px', borderRadius: 'var(--border-radius-md)', border: '1px solid ' + (chosen ? 'var(--accent-cyan)' : 'var(--border-color)'), background: chosen ? 'rgba(var(--accent-rgb), 0.10)' : 'rgba(var(--overlay-rgb), 0.02)' }}
              >
                <Avatar name={n.name} url={n.headshot} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontWeight: 600 }}>{n.name}</span>
                  <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)' }}>Joined {fmt(n.joined)}</span>
                </span>
                {chosen && <Check size={16} color="var(--accent-cyan)" style={{ marginLeft: 'auto' }} />}
              </button>
            );
          })}
        </div>
      )}

      {isOpen && ballot.canVote && (
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input className="form-input" maxLength={300} placeholder="Why them? (optional)" value={reason} onChange={(e) => setReason(e.target.value)} style={{ flex: '1 1 280px' }} aria-label="Why you're voting for them" />
          <button type="button" className="btn btn-primary" disabled={!picked || saving} onClick={vote}>
            {saving ? 'Saving…' : saved ? 'Vote saved' : ballot.myVote ? 'Update my vote' : 'Vote'}
          </button>
        </div>
      )}
      {error && <p style={{ color: 'var(--danger)', fontSize: '0.82rem', margin: '10px 0 0' }}>{error}</p>}
    </div>
  );
}
