// Pure helpers for the Core Foundations quiz (see 125_core_quiz.sql).

/**
 * Where a member is with the quiz:
 * 'hidden' (not eligible), 'live' (an attempt is running), 'passed',
 * 'locked' (out of attempts), 'waiting' (the 1-day gap after a fail) or 'ready'.
 */
export function coreQuizStatus(state, now = new Date()) {
  if (!state || !state.eligible) return 'hidden';
  if (state.live) return 'live';
  if (state.passed) return 'passed';
  if (state.attemptsUsed >= state.attemptsAllowed) return 'locked';
  if (state.nextOpenAt && new Date(state.nextOpenAt) > now) return 'waiting';
  return 'ready';
}

/** The best score so far, or null before any attempt is graded. */
export function bestCoreQuizScore(state) {
  const scores = (state?.attempts || []).map((a) => a.score).filter((s) => typeof s === 'number');
  return scores.length ? Math.max(...scores) : null;
}

/** "mm:ss" left until the deadline, never negative. */
export function timeLeft(expiresAt, now = new Date()) {
  const ms = Math.max(0, new Date(expiresAt) - now);
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Topics a staff member should go over: weakest first, from an attempt's topic scores. */
export function weakTopics(topics) {
  return Object.entries(topics || {})
    .map(([topic, [right, asked]]) => ({ topic, right, asked, ratio: asked ? right / asked : 1 }))
    .filter((t) => t.right < t.asked)
    .sort((a, b) => a.ratio - b.ratio || a.topic.localeCompare(b.topic));
}

/** Staff summary of one member's quiz row: 'passed', 'live', 'locked', 'failed' (attempts left) or 'not_started'. */
export function staffQuizStatus(row) {
  if (!row) return 'not_started';
  const attempts = row.attempts || [];
  if (attempts.some((a) => a.passed)) return 'passed';
  if (attempts.some((a) => a.live)) return 'live';
  if (attempts.length >= row.attemptsAllowed) return 'locked';
  if (attempts.length) return 'failed';
  return 'not_started';
}

// The order topics appear in on the member's breakdown (same as the quiz quotas).
export const CORE_QUIZ_TOPICS = [
  'Networking', 'Linux, Windows and Active Directory', 'Web and how attacks work', 'Cryptography',
  'Threats, architecture and operations', 'Cloud concepts and Azure',
  'Identity and Microsoft security', 'Governance, risk and compliance', 'AI security',
];

/** An attempt's per-topic score as whole percentages, in the standard topic order. */
export function topicBreakdown(topics) {
  const rank = (t) => { const i = CORE_QUIZ_TOPICS.indexOf(t); return i < 0 ? 99 : i; };
  return Object.entries(topics || {})
    .map(([topic, [right, asked]]) => ({ topic, right, asked, percent: asked ? Math.round((right / asked) * 100) : 0 }))
    .sort((a, b) => rank(a.topic) - rank(b.topic));
}
