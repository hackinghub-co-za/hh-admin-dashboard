import { describe, it, expect } from 'vitest';
import { coreQuizStatus, bestCoreQuizScore, timeLeft, weakTopics, staffQuizStatus, topicBreakdown } from './coreQuiz';

const base = { eligible: true, passed: false, attemptsUsed: 0, attemptsAllowed: 2, nextOpenAt: null, live: null, attempts: [] };
const now = new Date('2027-01-05T10:00:00Z');

describe('coreQuizStatus', () => {
  it('hides the quiz until the member is eligible', () => {
    expect(coreQuizStatus(null)).toBe('hidden');
    expect(coreQuizStatus({ ...base, eligible: false })).toBe('hidden');
  });
  it('is ready with attempts left and no wait', () => {
    expect(coreQuizStatus(base, now)).toBe('ready');
  });
  it('shows a running attempt first', () => {
    expect(coreQuizStatus({ ...base, live: { id: 1 }, attemptsUsed: 1 }, now)).toBe('live');
  });
  it('waits a day after a fail', () => {
    expect(coreQuizStatus({ ...base, attemptsUsed: 1, nextOpenAt: '2027-01-06T09:00:00Z' }, now)).toBe('waiting');
    expect(coreQuizStatus({ ...base, attemptsUsed: 1, nextOpenAt: '2027-01-05T09:00:00Z' }, now)).toBe('ready');
  });
  it('locks after the allowed attempts, unless passed', () => {
    expect(coreQuizStatus({ ...base, attemptsUsed: 2 }, now)).toBe('locked');
    expect(coreQuizStatus({ ...base, attemptsUsed: 2, attemptsAllowed: 3 }, now)).toBe('ready');
    expect(coreQuizStatus({ ...base, attemptsUsed: 2, passed: true }, now)).toBe('passed');
  });
});

describe('bestCoreQuizScore', () => {
  it('returns the highest graded score', () => {
    expect(bestCoreQuizScore(base)).toBeNull();
    expect(bestCoreQuizScore({ attempts: [{ score: 18 }, { score: 24 }] })).toBe(24);
  });
});

describe('timeLeft', () => {
  it('formats minutes and seconds and stops at zero', () => {
    expect(timeLeft('2027-01-05T10:44:05Z', now)).toBe('44:05');
    expect(timeLeft('2027-01-05T09:00:00Z', now)).toBe('00:00');
  });
});

describe('weakTopics', () => {
  it('lists missed topics, weakest first', () => {
    const t = weakTopics({ Networking: [4, 4], Cryptography: [0, 2], 'AI security': [2, 3] });
    expect(t.map((x) => x.topic)).toEqual(['Cryptography', 'AI security']);
  });
});

describe('staffQuizStatus', () => {
  it('summarises a member row', () => {
    expect(staffQuizStatus(null)).toBe('not_started');
    expect(staffQuizStatus({ attemptsAllowed: 2, attempts: [] })).toBe('not_started');
    expect(staffQuizStatus({ attemptsAllowed: 2, attempts: [{ passed: false }] })).toBe('failed');
    expect(staffQuizStatus({ attemptsAllowed: 2, attempts: [{ passed: false }, { passed: false }] })).toBe('locked');
    expect(staffQuizStatus({ attemptsAllowed: 2, attempts: [{ passed: false }, { live: true, passed: null }] })).toBe('live');
    expect(staffQuizStatus({ attemptsAllowed: 2, attempts: [{ passed: false }, { passed: true }] })).toBe('passed');
  });
});

describe('topicBreakdown', () => {
  it('turns topic scores into percentages in the standard order', () => {
    const b = topicBreakdown({ 'AI security': [1, 3], Networking: [3, 4], Cryptography: [0, 2] });
    expect(b.map((t) => [t.topic, t.percent])).toEqual([['Networking', 75], ['Cryptography', 0], ['AI security', 33]]);
  });
});
