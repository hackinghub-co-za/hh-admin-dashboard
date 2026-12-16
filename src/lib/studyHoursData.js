// Study Hours - Phase 1 of the "Competitive Study Mode" plan (see the
// study-mode planning artifact). Only called for real (non-mock) sessions -
// Mock Member has no Supabase session, so the Study Hours card under the
// TryHackMe leaderboard uses local-only demo state instead.

import { supabase } from './supabase';

/** Fetch the opted-in leaderboard, most total minutes first. RLS scopes
 * this to signed-in, approved members only. */
export async function fetchStudyLeaderboard() {
  const { data, error } = await supabase
    .from('study_leaderboard')
    .select('email, member_name, total_minutes, sessions_count, current_streak, eliminated_at')
    .eq('opted_out', false)
    .order('total_minutes', { ascending: false });
  if (error) throw error;
  return (data || []).map((row) => ({
    email: row.email,
    member: row.member_name,
    minutes: row.total_minutes,
    sessions: row.sessions_count,
    streak: row.current_streak,
    eliminated: !!row.eliminated_at,
  }));
}

/** Study Marathon: minutes each member has logged this week (Monday to
 * Sunday, South African time), keyed by lowercased email. */
export async function fetchStudyWeekMinutes() {
  const { data, error } = await supabase.rpc('study_marathon_week_minutes');
  if (error) throw error;
  return Object.fromEntries((data || []).map((row) => [String(row.email).toLowerCase(), row.minutes]));
}

/** Joins (or rejoins after opting out) the current member for Study Hours.
 * Idempotent - re-calling for an already-joined member is a harmless no-op
 * server-side. */
export async function joinStudyHours(memberName) {
  const { error } = await supabase.rpc('join_study_hours', { p_member_name: memberName });
  if (error) throw error;
}

/** Opts the current member out. Soft: their row and every stat (total
 * minutes, streak, sessions) stay intact, just hidden from
 * fetchStudyLeaderboard until they join again. */
export async function optOutOfStudyHours() {
  const { error } = await supabase.rpc('opt_out_of_study_hours');
  if (error) throw error;
}

/** Logs one completed Pomodoro session (planned_minutes is the 25/45/60
 * preset or a free-typed custom length, 5-180 - the RPC itself re-validates
 * that range, so a spoofed value never reaches the leaderboard). Requires
 * having joined Study Hours first. cert is free text - same
 * CERT_CATALOG_BY_VENDOR vendor-then-cert picker Cert Calendar already
 * uses, "Other" included. */
export async function logStudySession(cert, plannedMinutes) {
  const call = () => supabase.rpc('log_study_session', { p_cert: cert || null, p_planned_minutes: plannedMinutes });
  // A session often ends in a background tab, where the browser slows the
  // sign-in refresh down, so the token can be stale by then. getSession()
  // refreshes an expired one first; an auth error still gets one retry
  // after a forced refresh.
  await supabase.auth.getSession();
  let { error } = await call();
  if (error && /jwt|token|expired|not authenticated|401/i.test(`${error.message} ${error.code}`)) {
    await supabase.auth.refreshSession();
    ({ error } = await call());
  }
  if (error) throw error;
}
