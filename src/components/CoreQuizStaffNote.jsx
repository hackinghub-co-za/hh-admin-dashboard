import { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { staffQuizStatus, weakTopics } from '../lib/coreQuiz';

// Staff view of one member's Core Foundations quiz (Roadmaps tab): each
// attempt's score, the weakest topics on their latest attempt (for the
// 1-on-1) and a button to grant another attempt once they're out.
const LABEL = {
  passed: ['Passed', 'var(--success)'],
  live: ['Taking it now', 'var(--info)'],
  locked: ['Out of attempts', 'var(--danger)'],
  failed: ['Not passed yet', 'var(--warning)'],
  not_started: ['Not started', 'var(--text-muted)'],
};

export default function CoreQuizStaffNote({ row, onGrant }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const status = staffQuizStatus(row);
  const attempts = row?.attempts || [];
  const graded = attempts.filter((a) => typeof a.score === 'number');
  const latest = graded.at(-1);
  const weak = status === 'passed' ? [] : weakTopics(latest?.topics);
  const [label, color] = LABEL[status];

  const grant = async () => {
    setBusy(true); setError(null);
    try { await onGrant(); } catch (e) { setError(e.message || 'Could not grant an attempt.'); } finally { setBusy(false); }
  };

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.75rem', color: 'var(--text-secondary)', padding: '8px 10px', borderRadius: 'var(--border-radius-sm)', background: 'rgba(var(--overlay-rgb), 0.02)', border: '1px solid var(--border-color)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <ClipboardCheck size={13} />
        <strong style={{ color: 'var(--text-primary)' }}>Quiz</strong>
        <span style={{ color, fontWeight: 700 }}>{label}</span>
        {graded.map((a) => <span key={a.no}>Attempt {a.no}: {a.score}/30</span>)}
        <span style={{ color: 'var(--text-muted)' }}>{attempts.length} of {row?.attemptsAllowed ?? 2} used · pass mark 21</span>
        {status === 'locked' && onGrant && (
          <button type="button" className="btn btn-secondary" style={{ fontSize: '0.68rem', padding: '3px 10px' }} disabled={busy} onClick={grant}>
            {busy ? 'Granting...' : 'Grant another attempt'}
          </button>
        )}
      </div>
      {weak.length > 0 && (
        <div style={{ color: 'var(--text-muted)' }}>
          Weakest on their last attempt: {weak.slice(0, 4).map((t) => `${t.topic} ${t.right}/${t.asked}`).join(' · ')}
        </div>
      )}
      {error && <div style={{ color: 'var(--danger)' }}>{error}</div>}
    </div>
  );
}
