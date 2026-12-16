import { ArrowRight, CheckSquare, Square, ExternalLink, Timer, Milestone, Flag, PartyPopper } from 'lucide-react';

// "Your next step" (member dashboard, 2026-12-16). Most members open the
// portal but rarely move their roadmap forward, so the dashboard leads with
// the one thing to do next: their next unfinished roadmap item (the same
// order My Roadmap and the deadlines popup use), its steps to tick off right
// here, a link to the resource, a button to study it with the timer, and how
// close they are to unlocking Specialization. Everything it changes goes
// through the same handlers as My Roadmap.

const dayDiff = (iso) => {
  if (!iso) return null;
  const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Johannesburg' }));
  return Math.round((new Date(iso) - today) / 86400000);
};

export default function NextStepCard({
  item,
  allDone,
  steps,
  doneKeys,
  busyKey,
  description,
  resourceLink,
  coreDone,
  unlockMin,
  specializationUnlocked,
  specializationEligible,
  onToggleStep,
  onMarkDone,
  onStudy,
  onOpenRoadmap,
}) {
  const card = { marginBottom: '28px', padding: '22px 24px', borderRadius: 'var(--border-radius-lg)', border: '1px solid rgba(var(--accent-rgb), 0.45)', background: 'linear-gradient(135deg, rgba(var(--accent-rgb), 0.10), rgba(var(--overlay-rgb), 0.02))' };
  const eyebrow = { fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' };

  if (allDone) {
    return (
      <div style={card}>
        <div style={eyebrow}><PartyPopper size={14} /> Your next step</div>
        <h2 style={{ fontSize: '1.3rem', margin: '0 0 6px' }}>Every item on your roadmap is done.</h2>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Book a 1-on-1 to plan what comes next.</p>
      </div>
    );
  }
  if (!item) return null;

  const stepsDone = steps ? steps.filter((s) => doneKeys.has(s.key)).length : 0;
  const nextStep = steps ? steps.find((s) => !doneKeys.has(s.key)) : null;
  const due = dayDiff(item.dueDate);
  const isProject = item.phase === 'Projects';
  const showUnlock = !specializationUnlocked && item.phase === 'Core Foundations';

  return (
    <div style={card} aria-labelledby="next-step-title">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0, flex: '1 1 380px' }}>
          <div style={eyebrow}><Flag size={14} /> Your next step · {item.phase}</div>
          <h2 id="next-step-title" style={{ fontSize: '1.45rem', margin: '0 0 4px' }}>{item.title}</h2>
          {description && <p style={{ margin: '0 0 6px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{description}</p>}
          <p style={{ margin: 0, fontSize: '0.82rem', color: due !== null && due < 0 ? 'var(--warning)' : 'var(--text-muted)' }}>
            {due === null ? 'No deadline yet. Set one on My Roadmap.'
              : due < 0 ? `Your deadline was ${-due} day${due === -1 ? '' : 's'} ago. Pick it up today, or move the date on My Roadmap.`
                : due === 0 ? 'Due today.'
                  : `Due in ${due} day${due === 1 ? '' : 's'}.`}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {!isProject && (
            <button type="button" className="btn btn-primary" onClick={onStudy} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Timer size={15} /> Study this now
            </button>
          )}
          {resourceLink && (
            <a href={resourceLink} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }}>
              <ExternalLink size={15} /> Open resource
            </a>
          )}
        </div>
      </div>

      {steps ? (
        <div style={{ marginTop: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{stepsDone} of {steps.length} steps done</span>
            <span style={{ flex: 1, height: '6px', borderRadius: '3px', background: 'var(--bg-tertiary)', overflow: 'hidden', maxWidth: '260px' }}>
              <span style={{ display: 'block', height: '100%', width: `${(stepsDone / steps.length) * 100}%`, background: 'var(--accent-cyan)' }} />
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '6px' }}>
            {steps.map((s) => {
              const done = doneKeys.has(s.key);
              const isNext = nextStep?.key === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => onToggleStep(s.key)}
                  disabled={busyKey === s.key}
                  aria-pressed={done}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '8px', textAlign: 'left', font: 'inherit', cursor: 'pointer',
                    padding: '8px 10px', borderRadius: 'var(--border-radius-sm)', fontSize: '0.85rem',
                    color: done ? 'var(--text-muted)' : 'var(--text-primary)',
                    background: isNext ? 'rgba(var(--accent-rgb), 0.10)' : 'rgba(var(--overlay-rgb), 0.02)',
                    border: '1px solid ' + (isNext ? 'rgba(var(--accent-rgb), 0.5)' : 'var(--border-color)'),
                  }}
                >
                  {done ? <CheckSquare size={16} color="var(--success)" style={{ flexShrink: 0 }} /> : <Square size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />}
                  <span style={{ textDecoration: done ? 'line-through' : 'none' }}>{s.label}</span>
                  {isNext && <span style={{ marginLeft: 'auto', fontSize: '0.68rem', fontWeight: 700, color: 'var(--accent-cyan)', whiteSpace: 'nowrap' }}>UP NEXT</span>}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div style={{ marginTop: '16px' }}>
          {isProject ? (
            <button type="button" className="btn btn-secondary" onClick={onOpenRoadmap}>Submit your proof on My Roadmap</button>
          ) : (
            <button type="button" className="btn btn-secondary" onClick={onMarkDone} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <CheckSquare size={15} /> I've finished this
            </button>
          )}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginTop: '18px', paddingTop: '14px', borderTop: '1px solid var(--border-color)' }}>
        {showUnlock ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            <Milestone size={15} color="var(--accent-cyan)" />
            {specializationEligible
              ? <span><strong style={{ color: 'var(--text-primary)' }}>{coreDone} done.</strong> You've reached Specialization. Siya will approve it with you.</span>
              : <span><strong style={{ color: 'var(--text-primary)' }}>{coreDone} of {unlockMin}</strong> Core Foundations done to unlock Specialization.</span>}
            {!specializationEligible && (
              <span style={{ display: 'inline-flex', gap: '3px' }} aria-hidden="true">
                {Array.from({ length: unlockMin }).map((_, i) => (
                  <span key={i} style={{ width: 14, height: 6, borderRadius: 3, background: i < coreDone ? 'var(--accent-cyan)' : 'var(--bg-tertiary)' }} />
                ))}
              </span>
            )}
          </div>
        ) : <span />}
        <button type="button" onClick={onOpenRoadmap} style={{ font: 'inherit', fontSize: '0.82rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: '4px', padding: 0 }}>
          See my whole roadmap <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}
