// The first-run onboarding flow (FirstRunOnboarding.jsx): its screens, the
// choices they offer and what each needs before Continue works. Kept free of
// React and Supabase so the rules can be unit tested.

import { computeGateStatus } from './profileGateData';

export const SCREENS = ['welcome', 'roadmap', 'together', 'coaches', 'goal', 'work', 'about', 'study', 'hours', 'week', 'done'];
export const INTRO_SCREENS = ['roadmap', 'together', 'coaches'];

/** Roles to aim for, in SPECIALTIES' words. 'Not Set' is "not sure yet". */
export const GOALS = [
  { value: 'Cybersecurity Analyst', hint: 'Defend and respond' },
  { value: 'Cloud Security', hint: 'Secure Azure and AWS' },
  { value: 'DevSecOps', hint: 'Security in the pipeline' },
  { value: 'IAM', hint: 'Who gets access to what' },
  { value: 'AI Security', hint: 'Secure AI systems' },
  { value: 'GRC', hint: 'Risk, policy and audit' },
  { value: 'Network Security', hint: 'Firewalls and traffic' },
  { value: 'Not Set', label: 'Not sure yet', hint: 'We’ll help you choose' },
];

export const WORK_OPTIONS = [
  { value: 'Employed', hint: 'Working, in tech or not' },
  { value: 'Unemployed', hint: 'Looking for work' },
  { value: 'Student', label: 'Studying', hint: 'At school, college or university' },
];

export const HOURS = [3, 4, 6, 8, 10, 12];
export const USUAL_HOURS = 6;

export const emptyAnswers = () => ({
  goal: '', age: '', gender: '', location: '',
  employmentStatus: '', jobTitle: '', monthlySalary: '', salaryDeclined: false,
  qualificationLevel: '', qualificationName: '', qualificationInstitution: '', qualificationStatus: '',
  qualificationYear: '', qualificationStudyYear: '', qualificationFinalYear: '',
  weeklyHours: USUAL_HOURS,
});

/** Whether a screen has what it needs. Screens with nothing to answer are always ready. */
export function screenReady(screen, a) {
  const gate = computeGateStatus(a);
  if (screen === 'goal') return !!a.goal;
  if (screen === 'work') return gate.employment;
  if (screen === 'about') return !!a.age && gate.gender && gate.location;
  if (screen === 'study') return gate.qualification;
  if (screen === 'hours') return HOURS.includes(a.weeklyHours);
  return true;
}

/** Whether someone is still studying, which adds the year-of-study questions. */
export const isStudying = (a) => a.qualificationStatus === 'In Progress' && a.qualificationLevel !== 'Matric';

/** Where the progress bar sits, 0 to 1, for screens after the welcome. */
export const progressFor = (screen) => Math.max(0, SCREENS.indexOf(screen)) / (SCREENS.length - 1);
