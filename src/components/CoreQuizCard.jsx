import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ClipboardCheck, Clock, Lock, Trophy, X } from 'lucide-react';
import { fetchMyCoreQuiz, startMyCoreQuiz, saveMyCoreQuizAnswer, submitMyCoreQuiz } from '../lib/coreQuizData';
import { coreQuizStatus, bestCoreQuizScore, timeLeft, topicBreakdown } from '../lib/coreQuiz';
import { friendlyMemberErrorMessage } from '../lib/errorMessages';

// The Core Foundations quiz on My Roadmap (125_core_quiz.sql): a card once
// the member has 4 of 7 done, and a full-screen quiz when they start.
// Members see their score and a percentage per topic, never which answers
// were right.

const longDate = (iso) => new Date(iso).toLocaleString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// Demo mode has no database: a few sample questions, graded nowhere.
const MOCK_STATE = { eligible: true, coreDone: 4, approved: false, total: 30, passMark: 21, minutes: 45, attemptsAllowed: 2, attemptsUsed: 0, passed: false, nextOpenAt: null, attempts: [], live: null };
const MOCK_QUESTIONS = [
  { topic: 'Networking', question: 'Demo question: which port does HTTPS use by default?', options: ['80', '443', '22', '3389'] },
  { topic: 'Cloud concepts and Azure', question: 'Demo question: Microsoft 365 is an example of which cloud model?', options: ['IaaS', 'PaaS', 'SaaS', 'On-premises'] },
];

const MOCK_TOPICS = { Networking: [2, 3], 'Linux, Windows and Active Directory': [3, 4], 'Web and how attacks work': [2, 3], Cryptography: [0, 2], 'Threats, architecture and operations': [4, 5], 'Cloud concepts and Azure': [1, 3], 'Identity and Microsoft security': [2, 3], 'Governance, risk and compliance': [2, 4], 'AI security': [2, 3] };

// Percentage per topic, as bars. Weak topics (under 70%) show in amber.
function Breakdown({ topics }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', marginTop: '8px' }}>
      {topicBreakdown(topics).map((t) => (
        <div key={t.topic} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 46px', gap: '4px 10px', alignItems: 'center', fontSize: '0.82rem' }}>
          <span style={{ color: 'var(--text-secondary)' }}>{t.topic}</span>
          <strong style={{ textAlign: 'right' }}>{t.percent}%</strong>
          <div style={{ gridColumn: '1 / -1', height: '6px', borderRadius: '99px', background: 'var(--bg-tertiary)', overflow: 'hidden' }}>
            <div style={{ width: `${t.percent}%`, height: '100%', borderRadius: '99px', background: t.percent >= 70 ? 'var(--success)' : 'var(--warning)' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

const panel = { padding: '18px 20px', borderRadius: 'var(--border-radius-md)', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' };

export default function CoreQuizCard({ isMockSession, onBookMeeting, onPassedChange }) {
  const [state, setState] = useState(isMockSession ? MOCK_STATE : null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (isMockSession) return;
    fetchMyCoreQuiz().then(setState).catch((e) => setError(friendlyMemberErrorMessage(e)));
  }, [isMockSession]);

  useEffect(() => { if (state) onPassedChange?.(!!state.passed); }, [state, onPassedChange]);

  const status = coreQuizStatus(state);
  if (status === 'hidden') return error ? <p style={{ color: 'var(--danger)', fontSize: '0.85rem' }}>{error}</p> : null;

  const start = async () => {
    setBusy(true); setError(null);
    try {
      if (isMockSession) {
        setState((s) => ({ ...s, attemptsUsed: s.attemptsUsed + 1, live: { id: 0, no: s.attemptsUsed + 1, expiresAt: new Date(Date.now() + 45 * 60000).toISOString(), questions: MOCK_QUESTIONS, answers: {}, position: 0 } }));
      } else {
        setState(await startMyCoreQuiz());
      }
      setResult(null);
      setOpen(true);
    } catch (e) {
      setError(friendlyMemberErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const finished = (next) => {
    const graded = (next.attempts || []).at(-1);
    setState(next);
    setResult(graded || null);
  };

  const left = state.attemptsAllowed - state.attemptsUsed;
  const best = bestCoreQuizScore(state);
  const btn = { fontSize: '0.85rem', padding: '9px 16px' };

  return (
    <div style={{ ...panel, borderColor: status === 'passed' ? 'rgba(var(--success-rgb), 0.35)' : 'rgba(var(--accent-rgb), 0.35)' }}>
      <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
        {status === 'passed' ? <Trophy size={22} color="var(--success)" /> : status === 'locked' ? <Lock size={22} color="var(--danger)" /> : <ClipboardCheck size={22} color="var(--accent-cyan)" />}
        <div style={{ flex: '1 1 260px' }}>
          <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>Core Foundations quiz</div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
            {status === 'ready' && state.attemptsUsed === 0 && `You've hit 4 Core Foundations. Before your coach approves Specialisation, take a ${state.total}-question quiz on all 7. You need ${state.passMark}/${state.total} (70%), you have ${state.minutes} minutes once you start, and you get ${state.attemptsAllowed} attempts. Questions come one at a time and you can't go back, so take each one seriously. You'll see your score and how you did per topic, but not which answers were right.`}
            {status === 'ready' && state.attemptsUsed > 0 && `Best so far: ${best}/${state.total}. You need ${state.passMark}. You have ${left} attempt${left === 1 ? '' : 's'} left, ${state.minutes} minutes each.`}
            {status === 'waiting' && `You scored ${best}/${state.total}; you need ${state.passMark}. Your next attempt opens ${longDate(state.nextOpenAt)}. Use the time to revisit the Core Foundations you haven't finished.`}
            {status === 'live' && `Attempt ${state.live.no} is running. ${timeLeft(state.live.expiresAt)} left. You'll pick up where you left off.`}
            {status === 'passed' && `Passed with ${best}/${state.total}. ${state.approved ? 'Nice work.' : 'Book your 1-on-1 so your coach can approve your Foundations and unlock Specialisation.'}`}
            {status === 'locked' && `You've used all ${state.attemptsAllowed} attempts (best ${best}/${state.total}). That's okay. Book a 1-on-1 with your coach to go over what to brush up on, and they can open another attempt for you.`}
          </div>
          {error && <div style={{ color: 'var(--danger)', fontSize: '0.82rem', marginTop: '8px' }}>{error}</div>}
          {(status === 'waiting' || status === 'locked' || (status === 'ready' && state.attemptsUsed > 0)) && state.attempts.at(-1)?.topics && (
            <details style={{ marginTop: '10px', fontSize: '0.82rem' }}>
              <summary style={{ cursor: 'pointer', color: 'var(--text-secondary)' }}>Your last attempt by topic</summary>
              <Breakdown topics={state.attempts.at(-1).topics} />
            </details>
          )}
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {status === 'ready' && <button type="button" className="btn btn-primary" style={btn} disabled={busy} onClick={start}>{busy ? 'Starting...' : `Start attempt ${state.attemptsUsed + 1}`}</button>}
          {status === 'live' && <button type="button" className="btn btn-primary" style={btn} onClick={() => { setResult(null); setOpen(true); }}>Continue</button>}
          {(status === 'locked' || (status === 'passed' && !state.approved)) && onBookMeeting && <button type="button" className="btn btn-secondary" style={btn} onClick={onBookMeeting}>Book a 1-on-1</button>}
          {status === 'waiting' && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'var(--text-muted)' }}><Clock size={14} /> Opens {longDate(state.nextOpenAt)}</span>}
        </div>
      </div>
      {open && (state.live || result) && (
        <QuizScreen
          state={state}
          result={result}
          isMockSession={isMockSession}
          onFinished={finished}
          onAdvanced={(i, c) => setState((s) => (s.live ? { ...s, live: { ...s.live, position: i + 1, answers: c == null ? s.live.answers : { ...s.live.answers, [i]: c } } } : s))}
          onBookMeeting={onBookMeeting}
          onClose={() => { setOpen(false); setResult(null); }}
        />
      )}
    </div>
  );
}

function QuizScreen({ state, result, isMockSession, onFinished, onAdvanced, onBookMeeting, onClose }) {
  const live = state.live;
  // Questions go one way: answering or skipping moves on, with no going back.
  const [answered, setAnswered] = useState(() => Object.keys(live?.answers || {}).length);
  const [cur, setCur] = useState(() => live?.position || 0);
  const [choice, setChoice] = useState(null);
  const [askSkip, setAskSkip] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [, tick] = useState(0);
  const submittedRef = useRef(false);

  const submit = useCallback(async () => {
    if (submittedRef.current || !live) return;
    submittedRef.current = true;
    setSubmitting(true);
    try {
      if (isMockSession) {
        onFinished({ ...state, live: null, nextOpenAt: new Date(Date.now() + 86400000).toISOString(), attempts: [...state.attempts, { no: live.no, score: 18, passed: false, submittedAt: new Date().toISOString(), topics: MOCK_TOPICS }] });
      } else {
        onFinished(await submitMyCoreQuiz(live.id));
      }
    } catch (e) {
      submittedRef.current = false;
      setSaveError(friendlyMemberErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }, [live, isMockSession, onFinished, state]);

  // The clock: once a second, and submit when time runs out.
  useEffect(() => {
    if (!live) return undefined;
    const id = setInterval(() => {
      tick((n) => n + 1);
      if (new Date(live.expiresAt) <= new Date()) submit();
    }, 1000);
    return () => clearInterval(id);
  }, [live, submit]);

  // Rendered on <body> so it covers the whole screen, not just the roadmap card.
  const shell = (children) => createPortal(
    <div role="dialog" aria-modal="true" aria-label="Core Foundations quiz" style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'var(--modal-backdrop)', backdropFilter: 'blur(8px)', overflowY: 'auto', padding: '24px 16px' }}>
      <div style={{ ...panel, background: 'var(--bg-primary)', maxWidth: '760px', margin: '0 auto', padding: 'clamp(20px, 4vw, 32px)', position: 'relative' }}>
        <button type="button" onClick={onClose} aria-label="Close" style={{ position: 'absolute', top: '14px', right: '14px', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
        {children}
      </div>
    </div>,
    document.body,
  );

  if (result) {
    const passed = result.passed;
    const left = state.attemptsAllowed - state.attemptsUsed;
    return shell(
      <div style={{ textAlign: 'center', padding: '20px 0' }}>
        <div style={{ fontSize: 'clamp(3rem, 9vw, 4rem)', fontWeight: 800, lineHeight: 1, color: passed ? 'var(--success)' : left > 0 ? 'var(--warning)' : 'var(--danger)' }}>{result.score}/{state.total}</div>
        <p style={{ fontWeight: 700, margin: '14px 0 6px' }}>
          {passed ? 'Passed. Core Foundations quiz cleared.' : left > 0 ? `Not quite. You needed ${state.passMark}.` : "You've used all your attempts."}
        </p>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: '520px', margin: '0 auto 20px' }}>
          {passed
            ? (state.approved ? 'Nice work.' : 'Next, book your 1-on-1 so your coach can approve your Foundations and you can pick your Specialisation track.')
            : left > 0
              ? `You have ${left} attempt${left === 1 ? '' : 's'} left. It opens ${state.nextOpenAt ? longDate(state.nextOpenAt) : 'now'}. Use the time to revisit the Core Foundations you haven't finished; your coach can help if you're not sure where to focus.`
              : "That's okay, plenty of people need another go. Book a 1-on-1 with your coach. You'll go over what to brush up on, and they can open another attempt for you."}
        </p>
        {result.topics && (
          <div style={{ textAlign: 'left', maxWidth: '520px', margin: '0 auto 22px' }}>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '4px' }}>How you did per topic</div>
            <Breakdown topics={result.topics} />
          </div>
        )}
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Back to roadmap</button>
          {((!passed && left <= 0) || (passed && !state.approved)) && onBookMeeting && <button type="button" className="btn btn-primary" onClick={() => { onClose(); onBookMeeting(); }}>Book a 1-on-1</button>}
        </div>
      </div>
    );
  }

  if (!live) return null;
  const qs = live.questions || [];
  const total = qs.length;

  // Saves the answer (or a skip, when c is null) and moves to the next question.
  const advance = async (c) => {
    setSaving(true); setSaveError(null);
    try {
      if (!isMockSession) {
        const ok = await saveMyCoreQuizAnswer(live.id, cur, c);
        if (!ok) { submit(); return; }
      }
      if (c != null) setAnswered((n) => n + 1);
      onAdvanced(cur, c);
      setCur((n) => n + 1);
      setChoice(null);
      setAskSkip(false);
    } catch (e) {
      setSaveError(`That didn't save: ${friendlyMemberErrorMessage(e)} Try again.`);
    } finally {
      setSaving(false);
    }
  };

  const remaining = timeLeft(live.expiresAt);
  const lowTime = new Date(live.expiresAt) - new Date() < 5 * 60000;
  const header = (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', fontSize: '0.85rem', color: 'var(--text-muted)', paddingRight: '28px' }}>
        <span>{cur < total ? `Question ${cur + 1} of ${total}` : `All ${total} questions done`}</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: lowTime ? 'var(--warning)' : undefined, fontWeight: lowTime ? 700 : 400 }}><Clock size={14} /> {remaining} left</span>
      </div>
      <div style={{ height: '6px', background: 'var(--bg-tertiary)', borderRadius: '99px', overflow: 'hidden', margin: '10px 0 20px' }}>
        <div style={{ width: `${(Math.min(cur, total) / total) * 100}%`, height: '100%', background: 'var(--accent-cyan)' }} />
      </div>
    </>
  );

  // Through every question: all that's left is to submit.
  if (cur >= total) {
    const skipped = total - answered;
    return shell(
      <div>
        {header}
        <h2 style={{ fontSize: '1.4rem', marginBottom: '10px' }}>Submit attempt {live.no}</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '20px' }}>
          You answered {answered} of {total}{skipped > 0 ? <>, and <strong style={{ color: 'var(--warning)' }}>skipped {skipped}</strong>, which count as wrong</> : ''}. Submit to see your score and how you did per topic.
        </p>
        {saveError && <p style={{ color: 'var(--danger)', fontSize: '0.85rem' }}>{saveError}</p>}
        <button type="button" className="btn btn-primary" onClick={submit} disabled={submitting}>{submitting ? 'Submitting...' : 'Submit'}</button>
      </div>
    );
  }

  const q = qs[cur];
  const last = cur === total - 1;
  return shell(
    <div>
      {header}
      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent-cyan)' }}>{q.topic}</div>
      <div style={{ fontSize: '1.12rem', fontWeight: 700, margin: '6px 0 16px', lineHeight: 1.4 }}>{q.question}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {q.options.map((o, k) => {
          const on = choice === k;
          return (
            <label key={k} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', padding: '12px 14px', borderRadius: 'var(--border-radius-sm)', cursor: 'pointer', background: 'var(--bg-secondary)', border: `1px solid ${on ? 'var(--accent-cyan)' : 'var(--border-color)'}` }}>
              <input type="radio" name={`core-quiz-q${cur}`} checked={on} disabled={saving} onChange={() => { setChoice(k); setAskSkip(false); }} style={{ marginTop: '3px', accentColor: 'var(--accent-cyan)', width: '17px', height: '17px', flexShrink: 0 }} />
              <span style={{ fontSize: '0.95rem' }}>{o}</span>
            </label>
          );
        })}
      </div>
      {saveError && <p style={{ color: 'var(--danger)', fontSize: '0.82rem', marginTop: '10px' }}>{saveError}</p>}
      {askSkip ? (
        <div style={{ marginTop: '18px', padding: '12px 14px', borderRadius: 'var(--border-radius-sm)', background: 'rgba(var(--warning-rgb), 0.08)', border: '1px solid rgba(var(--warning-rgb), 0.3)' }}>
          <div style={{ fontSize: '0.9rem', marginBottom: '10px' }}>Skip this question? It counts as wrong, and you can't come back to it.</div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => setAskSkip(false)}>Answer it</button>
            <button type="button" className="btn btn-primary" disabled={saving} onClick={() => advance(null)}>{saving ? 'Saving...' : 'Skip'}</button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginTop: '18px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => setAskSkip(true)}>Skip</button>
          <button type="button" className="btn btn-primary" disabled={saving || choice == null} onClick={() => advance(choice)}>{saving ? 'Saving...' : last ? 'Finish' : 'Next'}</button>
        </div>
      )}
      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '14px' }}>You can't go back once you move on. Closing this keeps your place, but the clock keeps running.</p>
    </div>
  );
}
