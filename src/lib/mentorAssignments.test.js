import { describe, it, expect } from 'vitest';
import { MENTORS, groupAssignments, hasRoom } from './mentorAssignments';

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
