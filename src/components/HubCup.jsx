import { useEffect, useMemo, useState } from 'react';
import { Trophy, Shuffle, Users, Flag, CalendarDays, Swords, Check, X, UserPlus, Crown } from 'lucide-react';
import { fetchHubCupOverview, createHubCupTeam, inviteToHubCupTeam, joinHubCupRandom, respondToHubCupInvite, leaveHubCup } from '../lib/hubCupData';

// The Hub Cup (supabase/120_hub_cup.sql): a quarterly team CTF knockout.
// Phase 1 is this teaser on the Competitions tab - what it is, a bracket
// members can shuffle, and opt-in team building: name a team and invite
// teammates (who must accept), or join the random pool. Teams show here. Season 1 starts Monday 18 January 2027.

const NAVY = '#12132b';
const NAVY_2 = '#1b1d3f';
const GREEN = '#5ee37a';

const EXAMPLE_TEAMS = ['Packet Sniffers', 'Root Access', 'Blue Shield', 'Null Byte', 'Log Hunters', 'Zero Day', 'Phish Fryers', 'Cipher Squad', 'Port 443', 'SOC Stars', 'Firewall Five', 'The Exploiters', 'Hash Browns', 'Kernel Panic', 'Red Herrings', 'Sudo Crew'];

const FACTS = [
  { big: '2–4', label: 'members per team' },
  { big: '16', label: 'teams in the bracket' },
  { big: '4', label: 'rounds, one challenge each' },
  { big: 'R6,000', label: 'for the champions' },
];

const STEPS = [
  { icon: Users, title: 'Form a team', body: 'Bring 1 to 3 friends, or sign up solo and we’ll place you in a balanced team.' },
  { icon: Shuffle, title: 'Random draw', body: 'Round 1 matchups are drawn live, at random. Nobody picks their opponent.' },
  { icon: Swords, title: 'Wednesday showdowns', body: 'Each round, every team plays the same challenge at the same time, head to head.' },
  { icon: Trophy, title: 'Four wins', body: 'Win your match to go through. Four wins and your team takes the Hub Cup.' },
];

const SEASON = [
  { week: 'Now – 17 Jan', what: 'Opt in and form your team' },
  { week: 'Mon 18 Jan', what: 'Teams locked, live random draw' },
  { week: 'Wed 20 Jan', what: 'Practice challenge', when: '19:00–20:30' },
  { week: 'Wed 27 Jan', what: 'Round of 16', when: '19:00–20:30' },
  { week: 'Wed 3 Feb', what: 'Quarter-finals', when: '19:00–20:30' },
  { week: 'Wed 10 Feb', what: 'Semi-finals', when: '19:00–21:00' },
  { week: 'Wed 17 Feb', what: 'Live final', when: '19:00–22:00', final: true },
];

const RULES = [
  'Work only with your own team. Sharing flags with another team disqualifies both.',
  'AI tools and internet searches are allowed. Asking people outside your team isn’t.',
  'Only attack the targets you’re given, never the portal or another team.',
  'Every team writes a short write-up of its solves after each round.',
];

const shuffle = (list) => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const initials = (name) => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
const safeImg = (url) => (typeof url === 'string' && /^https:\/\//i.test(url) ? url : '');

function Avatar({ name, url, size = 32 }) {
  const src = safeImg(url);
  const box = { width: size, height: size, borderRadius: '50%', flex: 'none', objectFit: 'cover' };
  return src
    ? <img src={src} alt="" style={box} />
    : <span aria-hidden="true" style={{ ...box, display: 'grid', placeItems: 'center', background: '#2c2f57', color: GREEN, fontWeight: 800, fontSize: size * 0.38 }}>{initials(name)}</span>;
}

// Search box with a dropdown of matching members: headshot, name and email.
function MemberSearch({ id, options, placeholder, onPick, style }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const term = q.trim().toLowerCase();
  const matches = term
    ? options.filter((d) => (d.fullName || '').toLowerCase().includes(term) || d.email.toLowerCase().includes(term)).slice(0, 8)
    : [];
  const choose = (d) => { onPick(d); setQ(''); setOpen(false); setActive(0); };
  const onKey = (e) => {
    if (!matches.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % matches.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a - 1 + matches.length) % matches.length); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(matches[active] || matches[0]); }
    else if (e.key === 'Escape') setOpen(false);
  };
  return (
    <div style={{ position: 'relative', ...style }}>
      <input
        id={id}
        role="combobox"
        aria-expanded={open && matches.length > 0}
        aria-controls={`${id}-list`}
        autoComplete="off"
        placeholder={placeholder}
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKey}
        style={{ width: '100%', minHeight: '44px', padding: '10px 12px', borderRadius: '10px', border: '1px solid #33376a', background: '#20234a', color: '#eef0f8', fontSize: '16px' }}
      />
      {open && term && (
        <div id={`${id}-list`} role="listbox" style={{ position: 'absolute', zIndex: 20, left: 0, right: 0, top: 'calc(100% + 4px)', background: NAVY_2, border: '1px solid #33376a', borderRadius: '10px', boxShadow: '0 12px 28px rgba(0,0,0,0.35)', maxHeight: '320px', overflowY: 'auto' }}>
          {matches.length === 0 ? (
            <div style={{ padding: '12px', fontSize: '0.85rem', color: '#a9aecb' }}>No available members match "{q}".</div>
          ) : matches.map((d, i) => (
            <button
              key={d.email}
              type="button"
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(d)}
              onMouseEnter={() => setActive(i)}
              style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 12px', minHeight: '48px', border: 'none', background: i === active ? '#2c2f57' : 'transparent', color: '#eef0f8', cursor: 'pointer', textAlign: 'left' }}
            >
              <Avatar name={d.fullName || d.email} url={d.headshotUrl} />
              <span style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 700, fontSize: '0.9rem' }}>{d.fullName || d.email}</span>
                <span style={{ display: 'block', fontSize: '0.75rem', color: '#a9aecb', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.email}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Match({ top, bottom, final }) {
  const row = (name) => (
    <div style={{ padding: '5px 9px', fontSize: '0.74rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: name ? '#dfe2f3' : '#7d82a8' }}>
      {name || 'Winner'}
    </div>
  );
  return (
    <div style={{ background: '#20234a', border: `1px solid ${final ? GREEN : '#33376a'}`, borderRadius: '9px' }}>
      {row(top)}
      <div style={{ borderTop: '1px solid #33376a' }}>{row(bottom)}</div>
    </div>
  );
}

function Bracket({ order }) {
  const cols = [['Round of 16', 8], ['Quarter-finals', 4], ['Semi-finals', 2], ['Final', 1]];
  return (
    <div style={{ overflowX: 'auto' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(112px, 1fr))', gap: '14px', minWidth: '620px' }}>
        {cols.map(([name, n], ci) => (
          <div key={name} style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#a9aecb', marginBottom: '8px' }}>{name}</div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-around', gap: '8px' }}>
              {Array.from({ length: n }, (_, i) => (
                <Match key={i} top={ci === 0 ? order[2 * i] : ''} bottom={ci === 0 ? order[2 * i + 1] : ''} final={ci === 3} />
              ))}
            </div>
          </div>
        ))}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#a9aecb', marginBottom: '8px' }}>Champions</div>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
            <div style={{ width: '100%', background: GREEN, color: NAVY, borderRadius: '10px', padding: '14px 8px', textAlign: 'center', fontWeight: 800 }}>
              <Trophy size={18} style={{ display: 'block', margin: '0 auto 4px' }} />
              Hub Cup
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HubCup({ user, isMockSession = false, directory = [] }) {
  const [order, setOrder] = useState(EXAMPLE_TEAMS);
  const [overview, setOverview] = useState({ teams: [], pool: 0, me: null });
  const [flow, setFlow] = useState(null); // null | 'team'
  const [teamName, setTeamName] = useState('');
  const [mates, setMates] = useState([]); // [{ email, name }]
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const email = (user?.email || '').toLowerCase();

  const reload = async () => setOverview(await fetchHubCupOverview());

  useEffect(() => {
    if (isMockSession || !email) return undefined;
    let alive = true;
    fetchHubCupOverview().then((o) => { if (alive) setOverview(o); }).catch(() => {});
    return () => { alive = false; };
  }, [isMockSession, email]);

  const taken = useMemo(() => new Set(overview.teams.flatMap((t) => (t.members || []).map((m) => m.email.toLowerCase()))), [overview.teams]);
  const pickable = directory.filter((d) => d.email && d.email.toLowerCase() !== email && !taken.has(d.email.toLowerCase()) && !mates.some((m) => m.email === d.email.toLowerCase()));
  const me = overview.me;
  const myTeam = me?.teamId ? overview.teams.find((t) => t.id === me.teamId) : null;

  const run = async (fn) => {
    setError(null);
    if (isMockSession) { setError('Sign in with a real member account to enter.'); return; }
    setSaving(true);
    try {
      await fn();
      await reload();
      return true;
    } catch (err) {
      setError(err.message || 'Something went wrong. Try again.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const addMate = (d) => {
    if (mates.length >= 3) return;
    setMates([...mates, { email: d.email.toLowerCase(), name: d.fullName || d.email, headshotUrl: d.headshotUrl }]);
  };
  const headshotOf = (mail) => directory.find((d) => d.email?.toLowerCase() === mail.toLowerCase())?.headshotUrl;

  const createTeam = async (e) => {
    e.preventDefault();
    if (teamName.trim().length < 2) { setError('Give your team a name.'); return; }
    if (mates.length < 1) { setError('Pick at least one teammate.'); return; }
    const ok = await run(() => createHubCupTeam(teamName.trim(), mates.map((m) => m.email)));
    if (ok) { setFlow(null); setTeamName(''); setMates([]); }
  };

  const leave = () => {
    const msg = me?.captain ? 'Leave and disband your team? Everyone on it, and every invite, is removed.' : 'Leave the Hub Cup?';
    if (window.confirm(msg)) run(leaveHubCup);
  };

  const btn = (primary) => ({ minHeight: '44px', padding: '10px 18px', borderRadius: '10px', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px', border: primary ? 'none' : `1px solid ${GREEN}`, background: primary ? GREEN : 'transparent', color: primary ? NAVY : GREEN });
  const input = { width: '100%', minHeight: '44px', padding: '10px 12px', borderRadius: '10px', border: '1px solid #33376a', background: '#20234a', color: '#eef0f8', fontSize: '16px' };
  const confirmedCount = (t) => (t.members || []).filter((m) => m.status === 'confirmed').length;

  const card = { background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius-sm)', padding: '16px' };

  return (
    <div className="glass-card" style={{ marginBottom: '32px', padding: 0, overflow: 'hidden', border: `1px solid ${GREEN}` }}>
      {/* Hero: always Hacking Hub navy, in both themes */}
      <div style={{ background: `radial-gradient(60% 90% at 90% 20%, rgba(94,227,122,0.16), transparent 70%), ${NAVY}`, color: '#eef0f8', padding: 'clamp(20px, 4vw, 36px)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '28px', alignItems: 'center' }}>
          <div>
            <span style={{ display: 'inline-block', background: 'rgba(94,227,122,0.15)', color: GREEN, border: `1px solid ${GREEN}`, borderRadius: '999px', padding: '4px 12px', fontSize: '0.75rem', fontWeight: 700 }}>
              Starts Monday 18 January 2027
            </span>
            <h2 style={{ fontSize: 'clamp(2rem, 5vw, 2.8rem)', fontWeight: 800, margin: '14px 0 0', lineHeight: 1.05, color: '#fff' }}>
              The Hub <span style={{ color: GREEN }}>Cup</span>
            </h2>
            <p style={{ color: '#c3c7e0', margin: '12px 0 0', fontSize: '0.98rem', maxWidth: '46ch' }}>
              Our first team capture-the-flag tournament. Teams go head to head on the same challenge every Wednesday. First to capture every flag goes through, until one team lifts the cup.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px', marginTop: '20px' }}>
              {FACTS.map((f) => (
                <div key={f.label} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fff', lineHeight: 1.1 }}>{f.big}</div>
                  <div style={{ fontSize: '0.75rem', color: '#a9aecb' }}>{f.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background: 'rgba(10,11,30,0.55)', border: '1px solid rgba(94,227,122,0.25)', borderRadius: '16px', padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
              <span style={{ fontSize: '0.8rem', color: '#a9aecb' }}>Round 1 is a random draw. Try it:</span>
              <button type="button" onClick={() => setOrder(shuffle(EXAMPLE_TEAMS))} style={{ minHeight: '40px', padding: '8px 14px', borderRadius: '9px', border: 'none', background: GREEN, color: NAVY, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Shuffle size={15} /> Draw matchups
              </button>
            </div>
            <Bracket order={order} />
            <div style={{ fontSize: '0.7rem', color: '#8d92b8', marginTop: '10px' }}>Example team names.</div>
          </div>
        </div>

        <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          {!me && !flow && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, color: '#fff' }}>Want in? It's opt-in and free.</span>
              <button type="button" style={btn(true)} disabled={saving} onClick={() => { setError(null); setFlow('team'); }}><Users size={16} /> Pick my team</button>
              <button type="button" style={btn(false)} disabled={saving} onClick={() => run(joinHubCupRandom)}><Shuffle size={16} /> Randomise me</button>
              <span style={{ fontSize: '0.8rem', color: '#a9aecb' }}>Randomise puts you in a balanced team before the draw.</span>
            </div>
          )}

          {!me && flow === 'team' && (
            <form onSubmit={createTeam} style={{ display: 'grid', gap: '12px', maxWidth: '560px' }}>
              <div>
                <label htmlFor="hubcup-team-name" style={{ display: 'block', fontSize: '0.8rem', color: '#a9aecb', marginBottom: '4px' }}>Team name</label>
                <input id="hubcup-team-name" style={input} maxLength={30} placeholder="e.g. Packet Sniffers" value={teamName} onChange={(e) => setTeamName(e.target.value)} />
              </div>
              <div>
                <label htmlFor="hubcup-mates" style={{ display: 'block', fontSize: '0.8rem', color: '#a9aecb', marginBottom: '4px' }}>Teammates (1 to 3)</label>
                {mates.length < 3 && (
                  <MemberSearch id="hubcup-mates" options={pickable} placeholder="Search members by name" onPick={addMate} />
                )}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                  {mates.map((m) => (
                    <span key={m.email} title={m.email} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(94,227,122,0.15)', color: '#eef0f8', borderRadius: '999px', padding: '4px 6px 4px 4px', fontSize: '0.82rem' }}>
                      <Avatar name={m.name} url={m.headshotUrl} size={28} />
                      <span><strong>{m.name}</strong> <span style={{ color: '#a9aecb' }}>{m.email}</span></span>
                      <button type="button" aria-label={`Remove ${m.name}`} onClick={() => setMates(mates.filter((x) => x.email !== m.email))} style={{ background: 'none', border: 'none', color: '#a9aecb', cursor: 'pointer', display: 'grid', placeItems: 'center', width: '28px', height: '28px' }}><X size={14} /></button>
                    </span>
                  ))}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#8d92b8', marginTop: '6px' }}>Each teammate gets an invite here and must accept before they're on your team.</div>
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button type="submit" style={btn(true)} disabled={saving}>{saving ? 'Creating…' : 'Create team'}</button>
                <button type="button" style={btn(false)} onClick={() => { setFlow(null); setError(null); }}>Cancel</button>
              </div>
            </form>
          )}

          {me?.status === 'invited' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <span style={{ color: '#fff' }}>You've been invited to join <strong style={{ color: GREEN }}>{me.teamName}</strong>.</span>
              <button type="button" style={btn(true)} disabled={saving} onClick={() => run(() => respondToHubCupInvite(true))}><Check size={16} /> Accept</button>
              <button type="button" style={btn(false)} disabled={saving} onClick={() => run(() => respondToHubCupInvite(false))}>Decline</button>
            </div>
          )}

          {me?.status === 'confirmed' && me.mode === 'random' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <span style={{ color: '#fff' }}><Check size={16} color={GREEN} style={{ verticalAlign: '-3px' }} /> You're in the random pool. We'll place you in a balanced team before the draw.</span>
              <button type="button" style={btn(false)} disabled={saving} onClick={leave}>Leave</button>
            </div>
          )}

          {me?.status === 'confirmed' && me.mode === 'team' && myTeam && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <span style={{ color: '#fff' }}><Check size={16} color={GREEN} style={{ verticalAlign: '-3px' }} /> You're on <strong style={{ color: GREEN }}>{myTeam.name}</strong>{me.captain ? ' (captain)' : ''}.</span>
              {me.captain && (myTeam.members || []).length < 4 && (
                <MemberSearch id="hubcup-invite" options={pickable} placeholder="Invite another teammate" onPick={(d) => run(() => inviteToHubCupTeam(d.email))} style={{ width: '280px', maxWidth: '100%' }} />
              )}
              <button type="button" style={btn(false)} disabled={saving} onClick={leave}>{me.captain ? 'Disband team' : 'Leave team'}</button>
            </div>
          )}

          {error && <div style={{ fontSize: '0.85rem', color: '#ff8a80', marginTop: '10px' }}>{error}</div>}
        </div>
      </div>

      {/* Teams so far */}
      <div style={{ padding: 'clamp(18px, 3vw, 28px)', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
          <h3 style={{ margin: 0 }}>Teams so far</h3>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            {overview.teams.length} team{overview.teams.length === 1 ? '' : 's'} · {overview.pool} in the random pool
          </span>
        </div>
        {overview.teams.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>No teams yet. Be the first: pick your team above and claim your name.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            {overview.teams.map((t) => {
              const ready = confirmedCount(t) >= 2;
              return (
                <div key={t.id} style={{ ...card, ...(me?.teamId === t.id ? { borderColor: 'var(--accent-cyan)' } : {}) }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <strong style={{ fontSize: '1rem' }}>{t.name}</strong>
                    <span className={`badge ${ready ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '0.65rem' }}>{ready ? 'Ready' : 'Waiting on invites'}</span>
                  </div>
                  <div style={{ display: 'grid', gap: '4px' }}>
                    {(t.members || []).map((m) => (
                      <div key={m.email} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: m.status === 'confirmed' ? 'var(--text-primary)' : 'var(--text-muted)', opacity: m.status === 'confirmed' ? 1 : 0.75 }}>
                        <Avatar name={m.name} url={headshotOf(m.email)} size={26} />
                        <span style={{ flex: 1, minWidth: 0 }}>{m.name}{m.status === 'invited' ? ' (invited)' : ''}</span>
                        {m.email === t.captain ? <Crown size={13} color="var(--warning)" aria-label="Captain" /> : m.status === 'confirmed' ? <Check size={13} color="var(--accent-cyan)" /> : <UserPlus size={13} />}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* How it works */}
      <div style={{ padding: 'clamp(18px, 3vw, 28px)' }}>
        <h3 style={{ margin: '0 0 14px' }}>How it works</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            return (
              <div key={s.title} style={card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <span style={{ width: '28px', height: '28px', borderRadius: '50%', background: NAVY_2, color: GREEN, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '0.8rem' }}>{i + 1}</span>
                  <Icon size={16} color="var(--accent-cyan)" />
                  <strong>{s.title}</strong>
                </div>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{s.body}</p>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', marginTop: '20px' }}>
          <div style={card}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <Flag size={16} color="var(--accent-cyan)" /><strong>First to every flag wins</strong>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Each challenge is one scenario with 5 to 8 flags. If neither team finishes in time, more points wins. Early flags are beginner-friendly, so everyone on the team can score.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '6px', textAlign: 'center' }}>
              {[['100', 'easy'], ['200', 'medium'], ['300', 'hard'], ['500', 'expert']].map(([pts, lvl]) => (
                <div key={pts} style={{ background: 'rgba(var(--accent-rgb), 0.1)', borderRadius: '8px', padding: '8px 4px' }}>
                  <div style={{ fontWeight: 800, color: 'var(--accent-cyan)' }}>{pts}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{lvl}</div>
                </div>
              ))}
            </div>
            <p style={{ margin: '10px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>One hint per flag, at half points. No penalty for wrong flags.</p>
          </div>

          <div style={card}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <Trophy size={16} color="var(--accent-cyan)" /><strong>R6,000 for the champions</strong>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Split equally between the winning team, plus a trophy badge on your profile and Hub Score points.</p>
            {[[2, 3000], [3, 2000], [4, 1500]].map(([n, each]) => (
              <div key={n} style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px', fontSize: '0.82rem' }}>
                <span style={{ width: '78px', color: 'var(--text-secondary)' }}>Team of {n}</span>
                <div style={{ flex: 1, background: 'rgba(var(--accent-rgb), 0.1)', borderRadius: '6px', overflow: 'hidden' }}>
                  <div style={{ width: `${(each / 3000) * 100}%`, background: 'var(--accent-cyan)', color: 'var(--accent-ink, #12132b)', fontWeight: 800, padding: '4px 8px', whiteSpace: 'nowrap' }}>R{each.toLocaleString('en-ZA').replace(/\s/g, ',')} each</div>
                </div>
              </div>
            ))}
            <p style={{ margin: '8px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>Runners-up get a badge and Hub Score points. Every team earns points for each round played.</p>
          </div>
        </div>

        <h3 style={{ margin: '24px 0 4px', display: 'flex', alignItems: 'center', gap: '8px' }}><CalendarDays size={18} color="var(--accent-cyan)" /> Season 1, from 18 January</h3>
        <p style={{ margin: '0 0 12px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Teams lock and the draw happens on Monday 18 January. Then one round each Wednesday evening, with every match in a round playing at the same time. A new season every quarter after that.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
          {SEASON.map((s) => (
            <div key={s.week} style={{ ...card, padding: '12px', ...(s.final ? { background: NAVY, borderColor: GREEN, color: '#eef0f8' } : {}) }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: s.final ? GREEN : 'var(--accent-cyan)' }}>{s.week}</div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', marginTop: '2px' }}>{s.what}</div>
              {s.when && <div style={{ fontSize: '0.75rem', color: s.final ? '#a9aecb' : 'var(--text-secondary)', marginTop: '2px' }}>{s.when}</div>}
            </div>
          ))}
        </div>

        <h3 style={{ margin: '24px 0 10px' }}>The rules, in short</h3>
        <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.88rem', color: 'var(--text-secondary)', display: 'grid', gap: '6px' }}>
          {RULES.map((r) => <li key={r}>{r}</li>)}
        </ul>
        <p style={{ margin: '14px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>Free for every Hacking Hub member. Opt in above any time before Sunday 17 January.</p>
      </div>
    </div>
  );
}
