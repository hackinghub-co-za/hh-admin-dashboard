// Supabase-backed "has this member seen the onboarding sequence" check. Only called
// for real (non-mock) sessions - Mock Member has no Supabase session for these RPCs
// to act on, so it just shows the sequence locally instead (see App.jsx).

import { supabase } from './supabase';

/** True if this email has already completed onboarding. */
export async function checkOnboardingStatus(email) {
  const { data, error } = await supabase.rpc('has_completed_onboarding', { check_email: email });
  if (error) throw error;
  return data === true;
}

/** Marks the current signed-in user's own row as onboarded. */
export async function markOnboardingComplete() {
  const { error } = await supabase.rpc('mark_onboarding_complete');
  if (error) throw error;
}

/** When this member's Getting Started grace period started (see
 * 006_onboarding.sql PART 3) - null if they haven't completed the one-time
 * intro yet. Used by App.jsx to compute whether the hard gate should be
 * active. */
export async function getMyGettingStartedGraceStartedAt() {
  const { data, error } = await supabase.rpc('get_my_getting_started_grace_started_at');
  if (error) throw error;
  return data;
}

/** The fixed set of checklist steps a new member works through, in display order. */
export const ONBOARDING_STEPS = [
  { key: 'watch_video', label: 'Watch the onboarding video' },
  { key: 'book_1on1', label: 'Book your first 1-on-1' },
  { key: 'join_whatsapp', label: 'Join the WhatsApp community' },
  { key: 'install_calendar', label: 'Install Google Calendar' },
  { key: 'setup_profile', label: 'Set up your profile' },
  { key: 'portal_tour', label: 'Take the portal tour' },
];

/** Fetches the current signed-in member's own completed step keys. */
export async function fetchMyOnboardingSteps() {
  const { data, error } = await supabase.from('member_onboarding_steps').select('step_key, completed_at');
  if (error) throw error;
  return (data || []).reduce((byKey, row) => {
    byKey[row.step_key] = row.completed_at;
    return byKey;
  }, {});
}

/** Marks one checklist step complete for the current signed-in member. Idempotent. */
export async function markMyOnboardingStepComplete(stepKey) {
  const { error } = await supabase.rpc('mark_my_onboarding_step_complete', { p_step_key: stepKey });
  if (error) throw error;
}

/** True if there's real evidence (a staff-logged session or a synced
 * calendar entry) that this member has actually had a 1-on-1 - lets the
 * "Book your first 1-on-1" checklist step auto-complete itself instead of
 * relying on the member remembering to come back and tick the box after
 * the fact (073_admin_calendar_sync.sql PART 4). */
export async function haveIHadA1on1() {
  const { data, error } = await supabase.rpc('have_i_had_a_1on1');
  if (error) throw error;
  return data === true;
}

/**
 * Admin-only: every member's checklist progress in one call, so the admin
 * dashboard can compute each member's completion without a per-member
 * fetch. Relies on member_onboarding_steps' "admins manage onboarding
 * steps" RLS policy (is_admin(auth.uid())) rather than a wrapped RPC, same
 * as fetchAllRoadmapItems().
 */
export async function fetchAllOnboardingSteps() {
  const { data, error } = await supabase.from('member_onboarding_steps').select('member_email, step_key, completed_at');
  if (error) throw error;
  return data || [];
}

// ============================================================================
// WELCOME EMAIL AND THE STEPS LESEDI OWNS (supabase/006_onboarding.sql PART 4)
// ============================================================================

export const WHATSAPP_COMMUNITY_URL = 'https://chat.whatsapp.com/JjJxnaHruvu8EYdgcUOyz1';
// Lesedi's WhatsApp number, opening a chat with "Hi Lesedi" ready to send.
export const LESEDI_WHATSAPP_URL = 'https://wa.me/27820984319?text=Hi%20Lesedi';
export const LESEDI_PHONE_DISPLAY = '+27 82 098 4319';

/** Steps Lesedi (or an admin) ticks for a member, never the member themselves. */
export const STAFF_ONBOARDING_STEPS = ['linkedin_reviewed', 'intro_approved'];

/** Emails a member the welcome message. A member who already got it is skipped unless `force` is set. */
export async function sendMemberWelcomeEmail(email, { force = false } = {}) {
  const { data, error } = await supabase.functions.invoke('welcome-email', { body: { email, force } });
  if (error) throw error;
  return data || {};
}

/** Staff: tick or untick "LinkedIn reviewed" or "Intro approved" for a member. */
export async function setMemberOnboardingStep(email, stepKey, done) {
  const { error } = await supabase.rpc('set_member_onboarding_step', { p_email: email, p_step_key: stepKey, p_done: done });
  if (error) throw error;
}

/** Staff: members who started in the last `days` days, with their checklist progress. */
export async function fetchNewMembersOnboarding(days = 30) {
  const { data, error } = await supabase.rpc('get_new_members_onboarding', { p_days: days });
  if (error) throw error;
  return (data || []).map((row) => ({
    email: row.email,
    name: row.full_name || '',
    startDate: row.start_date,
    steps: row.steps || {},
  }));
}

/** First-run onboarding (FirstRunOnboarding.jsx): the role the member is
 * aiming for and their age range. A null leaves that field as it is. */
export async function saveMyOnboardingAnswers({ goal, age }) {
  const { error } = await supabase.rpc('save_my_onboarding_answers', { p_specialty: goal || null, p_age: age || null });
  if (error) throw error;
}
