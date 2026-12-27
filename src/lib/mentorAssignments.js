// Mentor assignments (080_mentor_mentees.sql): which active member each
// mentor looks after, and how many each mentor can take. A member has one
// mentor; assigning them to another moves them. New members start with the
// founder for their first FOUNDER_MONTHS months (assigned automatically by
// a trigger in 080), then get handed over to another mentor.

export const MENTORS = [
  { email: 'siya@hackinghub.co.za', name: 'Siya', role: 'Founder', cap: 20 },
  { email: 'tsheponchabeng03@gmail.com', name: 'Tshepo', role: 'Cyber Security Supervisor at KPMG', cap: 4 },
  { email: 'nonhlanhlakamangethe@gmail.com', name: 'Nonhlanhla', role: 'Data Security & AI', cap: 2 },
];

/**
 * Splits active members by mentor.
 * rows: [{ mentorEmail, menteeEmail }]; members: [{ email, ... }] (active only).
 * Assignments to members who aren't active are left out, so they don't use
 * up a mentor's places. If a member somehow has two mentors, the first
 * listed in MENTORS wins.
 */
export function groupAssignments(rows, members) {
  const byEmail = new Map(members.map((m) => [m.email.toLowerCase(), m]));
  const mentorOf = {};
  for (const mentor of MENTORS) {
    for (const r of rows) {
      const mentee = r.menteeEmail.toLowerCase();
      if (r.mentorEmail.toLowerCase() === mentor.email && byEmail.has(mentee) && !mentorOf[mentee]) mentorOf[mentee] = mentor.email;
    }
  }
  const byMentor = Object.fromEntries(MENTORS.map((m) => [m.email, []]));
  const unassigned = [];
  for (const m of members) {
    const mentor = mentorOf[m.email.toLowerCase()];
    if (mentor) byMentor[mentor].push(m);
    else unassigned.push(m);
  }
  return { byMentor, unassigned, mentorOf };
}

/** True when this mentor has a place left. */
export function hasRoom(mentorEmail, byMentor) {
  const mentor = MENTORS.find((m) => m.email === mentorEmail);
  return !!mentor && (byMentor[mentorEmail]?.length || 0) < mentor.cap;
}

export const FOUNDER_EMAIL = 'siya@hackinghub.co.za';
export const FOUNDER_MONTHS = 2;

/**
 * When a member with the founder can be handed over: FOUNDER_MONTHS after
 * they were assigned (their join date for new members). Returns
 * { date, ready } or null when there's no assignment date.
 */
export function handover(addedAt, today = new Date()) {
  if (!addedAt) return null;
  const date = new Date(addedAt);
  if (Number.isNaN(date.getTime())) return null;
  date.setMonth(date.getMonth() + FOUNDER_MONTHS);
  return { date, ready: today >= date };
}
