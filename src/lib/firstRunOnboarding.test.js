import { describe, it, expect } from 'vitest';
import { emptyAnswers, screenReady, isStudying, progressFor, GOALS, SCREENS } from './firstRunOnboarding';
import { SPECIALTIES, AGES, EMPLOYMENT_STATUSES } from './memberOptions';
import { WORK_OPTIONS } from './firstRunOnboarding';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';

const answers = (over) => ({ ...emptyAnswers(), ...over });

describe('screenReady', () => {
  it('needs a goal, and "not sure yet" counts as one', () => {
    expect(screenReady('goal', answers())).toBe(false);
    expect(screenReady('goal', answers({ goal: 'Not Set' }))).toBe(true);
  });

  it('asks the employed for a job title and a salary or "prefer not to say"', () => {
    expect(screenReady('work', answers({ employmentStatus: 'Unemployed' }))).toBe(true);
    expect(screenReady('work', answers({ employmentStatus: 'Employed', jobTitle: 'IT support' }))).toBe(false);
    expect(screenReady('work', answers({ employmentStatus: 'Employed', jobTitle: 'IT support', salaryDeclined: true }))).toBe(true);
    expect(screenReady('work', answers({ employmentStatus: 'Employed', jobTitle: 'IT support', monthlySalary: '18000' }))).toBe(true);
  });

  it('needs age, gender and city on the about-you screen', () => {
    expect(screenReady('about', answers({ gender: 'Female', location: 'Durban' }))).toBe(false);
    expect(screenReady('about', answers({ age: '24-27', gender: 'Female', location: 'Durban' }))).toBe(true);
  });

  it('adds year of study for anyone still studying, except at school', () => {
    const base = { qualificationLevel: 'Diploma', qualificationName: 'IT', qualificationInstitution: 'CPUT', qualificationYear: '2027', qualificationStatus: 'In Progress' };
    expect(isStudying(answers(base))).toBe(true);
    expect(screenReady('study', answers(base))).toBe(false);
    expect(screenReady('study', answers({ ...base, qualificationStudyYear: '2', qualificationFinalYear: 'no' }))).toBe(true);
    expect(isStudying(answers({ ...base, qualificationLevel: 'Matric' }))).toBe(false);
    expect(screenReady('study', answers({ ...base, qualificationStatus: 'Completed' }))).toBe(true);
  });

  it('lets the intro and first-week screens through', () => {
    ['welcome', 'roadmap', 'week', 'done'].forEach((s) => expect(screenReady(s, answers())).toBe(true));
  });
});

describe('options', () => {
  it('only offers values the profile accepts', () => {
    GOALS.forEach((g) => expect(SPECIALTIES).toContain(g.value));
    WORK_OPTIONS.forEach((w) => expect(EMPLOYMENT_STATUSES).toContain(w.value));
  });

  it('matches the lists in save_my_onboarding_answers', () => {
    const sql = readFileSync(resolve(process.cwd(), 'supabase/006_onboarding.sql'), 'utf8');
    const fn = sql.slice(sql.indexOf('FUNCTION public.save_my_onboarding_answers'));
    SPECIALTIES.forEach((s) => expect(fn).toContain(`'${s}'`));
    AGES.forEach((a) => expect(fn).toContain(`'${a}'`));
  });

  it('runs the progress bar from 0 to 1', () => {
    expect(progressFor('welcome')).toBe(0);
    expect(progressFor('done')).toBe(1);
    expect(SCREENS).toHaveLength(11);
  });
});
