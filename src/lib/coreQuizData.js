import { supabase } from './supabase';

// Core Foundations quiz (125_core_quiz.sql). Members only ever get the
// questions and options; grading and the answer key stay in the database.

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

/** The caller's quiz state: eligibility, attempts, score history and any running attempt. */
export const fetchMyCoreQuiz = () => rpc('get_my_core_quiz');
/** Starts the next attempt (or returns the one already running). */
export const startMyCoreQuiz = () => rpc('start_my_core_quiz');
/** Saves one answer. Returns false once the attempt has ended. */
export const saveMyCoreQuizAnswer = (attemptId, index, choice) => rpc('save_my_core_quiz_answer', { p_attempt: attemptId, p_index: index, p_choice: choice });
/** Submits and grades the attempt; returns the new state. */
export const submitMyCoreQuiz = (attemptId) => rpc('submit_my_core_quiz', { p_attempt: attemptId });

/** Staff: every member who can take the quiz or has, keyed by lower-case email. */
export async function fetchCoreQuizOverview() {
  const rows = (await rpc('get_core_quiz_overview')) || [];
  return Object.fromEntries(rows.map((r) => [r.email.toLowerCase(), r]));
}
/** Staff: one more attempt for a member, open straight away. */
export const grantCoreQuizAttempt = (email) => rpc('grant_core_quiz_attempt', { p_email: email.toLowerCase() });
