import { describe, it, expect } from 'vitest';
import { MENTORS, groupAssignments, hasRoom, handover } from './mentorAssignments';

const [siya, tshepo, nonhlanhla] = MENTORS.map((m) => m.email);
const member = (email) => ({ email, member: email });

describe('groupAssignments', () => {
  it('puts each active member under their mentor and lists the rest as unassigned', () => {
    const members = [member('a@x.com'), member('B@x.com'), member('c@x.com')];
    const rows = [{ mentorEmail: tshepo, menteeEmail: 'a@x.com' }, { mentorEmail: siya, menteeEmail: 'b@x.com' }];
    const { byMentor, unassigned } = groupAssignments(rows, members);
    expect(byMentor[tshepo].map((m) => m.email)).toEqual(['a@x.com']);
    expect(byMentor[siya].map((m) => m.email)).toEqual(['B@x.com']);
    expect(byMentor[nonhlanhla]).toEqual([]);
    expect(unassigned.map((m) => m.email)).toEqual(['c@x.com']);
  });

  it('ignores assignments to members who are not active', () => {
    const { byMentor } = groupAssignments([{ mentorEmail: tshepo, menteeEmail: 'left@x.com' }], [member('a@x.com')]);
    expect(byMentor[tshepo]).toEqual([]);
  });

  it('gives a member with two mentors to the first mentor listed only', () => {
    const rows = [{ mentorEmail: nonhlanhla, menteeEmail: 'a@x.com' }, { mentorEmail: siya, menteeEmail: 'a@x.com' }];
    const { byMentor, mentorOf } = groupAssignments(rows, [member('a@x.com')]);
    expect(mentorOf['a@x.com']).toBe(siya);
    expect(byMentor[nonhlanhla]).toEqual([]);
  });
});

describe('hasRoom', () => {
  it('is false once a mentor reaches their cap', () => {
    expect(hasRoom(nonhlanhla, { [nonhlanhla]: [member('a'), member('b')] })).toBe(false);
    expect(hasRoom(nonhlanhla, { [nonhlanhla]: [member('a')] })).toBe(true);
    expect(hasRoom('nobody@x.com', {})).toBe(false);
  });
});

describe('handover', () => {
  it('is 2 months after joining', () => {
    const h = handover('2026-12-01', '2026-12-01T00:00:00Z', new Date('2027-01-15T00:00:00Z'));
    expect(h.date.getMonth()).toBe(1);
    expect(h.ready).toBe(false);
  });
  it('is ready once 2 months have passed', () => {
    expect(handover('2026-10-01', '2026-10-01T00:00:00Z', new Date('2026-12-27T00:00:00Z')).ready).toBe(true);
  });
  it('has no date for a long-standing member taken on later', () => {
    expect(handover('2026-08-30', '2026-12-25T00:00:00Z')).toBeNull();
  });
  it('is null without a join date', () => {
    expect(handover('', '2026-12-25T00:00:00Z')).toBeNull();
    expect(handover('not a date')).toBeNull();
  });
});
