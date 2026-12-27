import { useEffect, useState } from 'react';
import { Users, X } from 'lucide-react';
import { MENTORS, FOUNDER_EMAIL, FOUNDER_MONTHS, groupAssignments, hasRoom, handover } from '../lib/mentorAssignments';
import { fetchAllMentorMentees, addMentee, removeMentee } from '../lib/mentorMenteesData';
import { friendlyErrorMessage } from '../lib/errorMessages';

// Members tab: which active member each mentor looks after, against each
// mentor's cap, plus the active members nobody is looking after yet.
// Assignments live in mentor_mentees (080), which also scopes what a mentor
// can see of their members' roadmaps.

const initials = (name) => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

function Face({ m, size = 32 }) {
  const url = m.profile?.headshotUrl;
  const common = { width: size, height: size, borderRadius: '50%', flexShrink: 0 };
  return url
    ? <img src={url} alt="" style={{ ...common, objectFit: 'cover' }} />
    : <span aria-hidden="true" style={{ ...common, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(var(--accent-rgb), 0.15)', color: 'var(--accent-cyan)', fontSize: size * 0.36, fontWeight: 700 }}>{initials(m.member)}</span>;
}

export default function MentorAssignments({ members, userEmail, isMockSession = false, onOpenMember }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(!isMockSession);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    fetchAllMentorMentees()
      .then((r) => { if (alive) setRows(r); })
      .catch((err) => { if (alive) setError(friendlyErrorMessage(err)); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [isMockSession]);

  const { byMentor, unassigned, mentorOf } = groupAssignments(rows, members);
  // When each of the founder's members finishes their first months with the founder.
  const founderHandover = (m) => {
    const row = rows.find((r) => r.mentorEmail.toLowerCase() === FOUNDER_EMAIL && r.menteeEmail.toLowerCase() === m.email.toLowerCase());
    return handover(m.profile?.manualStartDate || m.profile?.onboardedAt, row?.addedAt);
  };
  const shortDate = (d) => d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });
  const assignedCount = members.length - unassigned.length;

  // One mentor per member: clear any existing assignment, then add the new one.
  const assign = async (m, mentorEmail) => {
    const email = m.email.toLowerCase();
    setBusy(email);
    setError(null);
    try {
      const current = rows.filter((r) => r.menteeEmail.toLowerCase() === email);
      for (const r of current) if (!isMockSession) await removeMentee(r.mentorEmail, email);
      if (mentorEmail && !isMockSession) await addMentee(mentorEmail, email, userEmail);
      setRows((prev) => [...prev.filter((r) => r.menteeEmail.toLowerCase() !== email), ...(mentorEmail ? [{ mentorEmail, menteeEmail: email, addedAt: new Date().toISOString() }] : [])]);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const picker = (m, current) => (
    <select
      aria-label={`${current ? 'Move' : 'Assign'} ${m.member}`}
      className="form-input"
      value=""
      disabled={busy === m.email.toLowerCase()}
      onChange={(e) => e.target.value && assign(m, e.target.value)}
      style={{ fontSize: '0.78rem', padding: '4px 8px', width: 'auto', minHeight: 0 }}
    >
      <option value="">{busy === m.email.toLowerCase() ? 'Saving…' : current ? 'Move to…' : 'Assign to…'}</option>
      {MENTORS.filter((t) => t.email !== current).map((t) => {
        const full = !hasRoom(t.email, byMentor);
        return <option key={t.email} value={t.email} disabled={full}>{t.name}{full ? ' (full)' : ''}</option>;
      })}
    </select>
  );

  const nameButton = (m) => (
    <button type="button" onClick={() => onOpenMember?.(m.email)} style={{ background: 'none', border: 0, padding: 0, color: 'var(--text-primary)', font: 'inherit', fontWeight: 600, cursor: 'pointer', textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.member}</button>
  );

  const sortedUnassigned = [...unassigned].sort((a, b) => (a.member || '').localeCompare(b.member || ''));
  const visibleUnassigned = showAll ? sortedUnassigned : sortedUnassigned.slice(0, 12);

  return (
    <div className="glass-card" style={{ marginBottom: '32px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap', marginBottom: '6px' }}>
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}><Users size={20} color="var(--accent-cyan)" /> Mentor assignments</h3>
        <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{loading ? 'Loading…' : `${assignedCount} of ${members.length} active members have a mentor`}</span>
      </div>
      <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0 0 18px' }}>Each member has one mentor. A mentor sees their own members’ roadmaps and exam bookings. New members start with Siya automatically for their first {FOUNDER_MONTHS} months, then move to another mentor.</p>
      {error && <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginBottom: '12px' }}>{error}</p>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        {MENTORS.map((t) => {
          const list = [...(byMentor[t.email] || [])].sort((a, b) => (a.member || '').localeCompare(b.member || ''));
          const pct = Math.min(100, Math.round((list.length / t.cap) * 100));
          const full = list.length >= t.cap;
          return (
            <div key={t.email} style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius-md)', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{t.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t.role}</div>
                </div>
                <div style={{ fontWeight: 800, fontSize: '1.1rem', color: full ? 'var(--warning)' : 'var(--text-primary)', whiteSpace: 'nowrap' }}>{list.length} / {t.cap}</div>
              </div>
              <div style={{ height: '6px', borderRadius: '3px', background: 'var(--bg-tertiary)', overflow: 'hidden' }} aria-label={`${list.length} of ${t.cap} places used`}>
                <div style={{ height: '100%', width: `${pct}%`, background: full ? 'var(--warning)' : 'var(--accent-cyan)' }} />
              </div>
              {full && <div style={{ fontSize: '0.75rem', color: 'var(--warning)' }}>Full</div>}
              {list.length === 0 ? (
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>No members yet. Assign someone from the list below.</p>
              ) : (
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '360px', overflowY: 'auto' }}>
                  {list.map((m) => (
                    <li key={m.email} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', minWidth: 0 }}>
                      <Face m={m} size={28} />
                      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                        {nameButton(m)}
                        {t.email === FOUNDER_EMAIL && (() => {
                          const h = founderHandover(m);
                          if (!h) return null;
                          return h.ready
                            ? <span style={{ fontSize: '0.72rem', color: 'var(--warning)', fontWeight: 600 }}>Ready to hand over</span>
                            : <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>With you until {shortDate(h.date)}</span>;
                        })()}
                      </span>
                      {picker(m, t.email)}
                      <button type="button" aria-label={`Unassign ${m.member}`} title="Unassign" disabled={busy === m.email.toLowerCase()} onClick={() => assign(m, null)} style={{ background: 'none', border: 0, color: 'var(--text-muted)', cursor: 'pointer', display: 'inline-flex', padding: 4 }}><X size={15} /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)', marginBottom: '10px' }}>
        Not assigned yet ({unassigned.length})
      </div>
      {!loading && unassigned.length === 0 ? (
        <p style={{ fontSize: '0.85rem', color: 'var(--success)', margin: 0 }}>Every active member has a mentor.</p>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '8px 16px' }}>
            {visibleUnassigned.map((m) => (
              <div key={m.email} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', padding: '6px 0', borderBottom: '1px solid rgba(var(--overlay-rgb), 0.04)', minWidth: 0 }}>
                <Face m={m} size={28} />
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  {nameButton(m)}
                  {m.profile?.specialty && m.profile.specialty !== 'Not Set' && <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{m.profile.specialty}</span>}
                </span>
                {picker(m, mentorOf[m.email.toLowerCase()])}
              </div>
            ))}
          </div>
          {sortedUnassigned.length > 12 && (
            <button type="button" className="btn btn-secondary" onClick={() => setShowAll((v) => !v)} style={{ marginTop: '12px', fontSize: '0.8rem' }}>
              {showAll ? 'Show fewer' : `Show all ${sortedUnassigned.length}`}
            </button>
          )}
        </>
      )}
    </div>
  );
}
