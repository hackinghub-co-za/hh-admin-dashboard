import { useCallback, useEffect, useState } from 'react';
import { Trophy, Crown, Shuffle, Pencil, Trash2, X, Users } from 'lucide-react';
import { fetchHubCupAdmin, formHubCupPoolTeams, renameHubCupTeam, disbandHubCupTeam, removeHubCupEntry } from '../lib/hubCupData';

// Staff view of the Hub Cup (supabase/120_hub_cup.sql): every team and who
// has accepted, the random pool, and the fixes staff need before the draw:
// form the pool into teams, rename or disband a team, remove an entry.
// Replaced the Room Logs tab when the TryHackMe competition ended.

const LOCK_DATE = '2027-01-18';
const initials = (name) => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
const safeImg = (url) => (typeof url === 'string' && /^https:\/\//i.test(url) ? url : '');

function Avatar({ name, url }) {
  const src = safeImg(url);
  const box = { width: 30, height: 30, borderRadius: '50%', flexShrink: 0 };
  return src
    ? <img src={src} alt="" style={{ ...box, objectFit: 'cover' }} />
    : <span aria-hidden="true" style={{ ...box, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700, background: 'rgba(var(--overlay-rgb), 0.08)', color: 'var(--text-secondary)' }}>{initials(name)}</span>;
}

export default function HubCupAdmin({ members = [], isMockSession = false, onOpenMember }) {
  const [data, setData] = useState({ teams: [], entries: [] });
  const [loading, setLoading] = useState(!isMockSession);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (isMockSession) return;
    try {
      setData(await fetchHubCupAdmin());
      setError(null);
    } catch (err) {
      setError(err.message || 'Could not load the Hub Cup.');
    } finally {
      setLoading(false);
    }
  }, [isMockSession]);

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    fetchHubCupAdmin()
      .then((d) => { if (alive) { setData(d); setError(null); } })
      .catch((err) => { if (alive) setError(err.message || 'Could not load the Hub Cup.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [isMockSession]);

  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err.message || 'That did not work.');
    } finally {
      setBusy(false);
    }
  };

  const person = (email) => {
    const m = members.find((x) => x.email.toLowerCase() === email.toLowerCase());
    return { name: m?.member || email.split('@')[0], headshot: m?.profile?.headshotUrl || '' };
  };

  const pool = data.entries.filter((e) => e.mode === 'random');
  const teams = data.teams.map((t) => {
    const entries = data.entries
      .filter((e) => e.team_id === t.id)
      .sort((a, b) => (a.email === t.captain_email ? -1 : b.email === t.captain_email ? 1 : a.created_at.localeCompare(b.created_at)));
    const confirmed = entries.filter((e) => e.status === 'confirmed').length;
    const invited = entries.length - confirmed;
    return { ...t, entries, confirmed, invited, ready: confirmed >= 2 && invited === 0 };
  });
  const players = data.entries.filter((e) => e.status === 'confirmed').length;
  const pendingInvites = data.entries.filter((e) => e.status === 'invited').length;
  const daysToLock = Math.ceil((new Date(`${LOCK_DATE}T00:00:00+02:00`) - new Date()) / 86400000);

  const formPool = () => {
    if (!window.confirm(`Put the ${pool.length} people in the random pool into teams of 2 to 4? They're named Random Team 1, 2 and so on, and you can rename them after.`)) return;
    run(async () => {
      const made = await formHubCupPoolTeams();
      if (!made) throw new Error('Need at least 2 people in the pool to make a team.');
    });
  };
  const rename = (t) => {
    const name = window.prompt('New team name (2 to 30 characters)', t.name);
    if (name === null || name.trim() === t.name) return;
    if (name.trim().length < 2 || name.trim().length > 30) { setError('Team names are 2 to 30 characters.'); return; }
    run(() => renameHubCupTeam(t.id, name));
  };
  const disband = (t) => {
    if (!window.confirm(`Disband ${t.name}? Everyone on it is taken out of the Hub Cup and can enter again.`)) return;
    run(() => disbandHubCupTeam(t.id));
  };
  const removeEntry = (email, where) => {
    if (!window.confirm(`Remove ${person(email).name} from ${where}?`)) return;
    run(() => removeHubCupEntry(email));
  };

  const tile = { padding: '14px 16px', borderRadius: 'var(--border-radius-sm)', border: '1px solid var(--border-color)' };
  const nameButton = (email) => (
    onOpenMember
      ? <button type="button" onClick={() => onOpenMember(email)} title="Open member profile" style={{ font: 'inherit', fontWeight: 600, background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text-primary)', textAlign: 'left' }}>{person(email).name}</button>
      : <span style={{ fontWeight: 600 }}>{person(email).name}</span>
  );

  return (
    <div className="animate-fade-in">
      <div className="glass-card" style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Trophy size={22} color="var(--accent-cyan)" />
            <div>
              <h2 style={{ margin: 0 }}>The Hub Cup · Season 1</h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Teams lock on Monday 18 January{daysToLock > 0 ? ` (in ${daysToLock} day${daysToLock === 1 ? '' : 's'})` : ''}. Practice round Wed 20 Jan, Round of 16 Wed 27 Jan.
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-primary" disabled={busy || pool.length < 2} onClick={formPool} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Shuffle size={14} /> Form teams from the pool
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginTop: '16px' }}>
          {[
            ['Teams', teams.length],
            ['Ready teams', teams.filter((t) => t.ready).length],
            ['Players in', players],
            ['Invites waiting', pendingInvites],
            ['Random pool', pool.length],
          ].map(([label, value]) => (
            <div key={label} style={tile}>
              <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>{loading ? '…' : value}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{label}</div>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div style={{ padding: '10px 14px', marginBottom: '16px', borderRadius: 'var(--border-radius-sm)', background: 'rgba(var(--danger-rgb), 0.1)', border: '1px solid rgba(var(--danger-rgb), 0.2)', color: 'var(--danger)', fontSize: '0.85rem' }}>
          {error}
        </div>
      )}

      <div className="glass-card" style={{ marginBottom: '24px' }}>
        <h3 style={{ margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: '8px' }}><Shuffle size={18} /> Random pool</h3>
        <p style={{ margin: '0 0 12px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>Members who asked to be placed in a team. Form them into teams before the lock on 18 January.</p>
        {pool.length === 0 ? (
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>{loading ? 'Loading…' : 'Nobody in the pool yet.'}</p>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            {pool.map((e) => (
              <div key={e.email} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 10px', borderRadius: 'var(--border-radius-sm)', border: '1px solid var(--border-color)' }}>
                <Avatar name={person(e.email).name} url={person(e.email).headshot} />
                <div style={{ fontSize: '0.82rem' }}>
                  {nameButton(e.email)}
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{e.email}</div>
                </div>
                <button type="button" aria-label={`Remove ${person(e.email).name} from the pool`} title="Remove from the pool" disabled={busy} onClick={() => removeEntry(e.email, 'the random pool')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'inline-flex' }}>
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass-card">
        <h3 style={{ margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: '8px' }}><Users size={18} /> Teams</h3>
        {teams.length === 0 ? (
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>{loading ? 'Loading…' : 'No teams yet. Members pick their teams on the Competitions tab of the portal.'}</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
            {teams.map((t) => (
              <div key={t.id} style={{ ...tile, padding: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px', marginBottom: '10px' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>{t.name}</div>
                    <span className={`badge ${t.ready ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '0.65rem', marginTop: '4px', display: 'inline-block' }}>
                      {t.ready ? `Ready · ${t.confirmed} players` : t.invited ? `Waiting on ${t.invited} invite${t.invited === 1 ? '' : 's'}` : 'Needs at least 2 players'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button type="button" className="btn btn-secondary" title="Rename team" aria-label={`Rename ${t.name}`} disabled={busy} onClick={() => rename(t)} style={{ padding: '6px 8px' }}><Pencil size={14} /></button>
                    <button type="button" className="btn btn-secondary" title="Disband team" aria-label={`Disband ${t.name}`} disabled={busy} onClick={() => disband(t)} style={{ padding: '6px 8px' }}><Trash2 size={14} /></button>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {t.entries.map((e) => {
                    const isCaptain = e.email === t.captain_email;
                    return (
                      <div key={e.email} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Avatar name={person(e.email).name} url={person(e.email).headshot} />
                        <div style={{ flex: 1, minWidth: 0, fontSize: '0.82rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {nameButton(e.email)}
                            {isCaptain && <Crown size={13} color="var(--warning)" aria-label="Captain" />}
                            {e.status === 'invited' && <span className="badge" style={{ fontSize: '0.6rem' }}>Invited</span>}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.email}</div>
                        </div>
                        {!isCaptain && (
                          <button type="button" aria-label={`Remove ${person(e.email).name} from ${t.name}`} title="Remove from team" disabled={busy} onClick={() => removeEntry(e.email, t.name)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'inline-flex' }}>
                            <X size={14} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
