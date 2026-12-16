// Best Newcomer of the Month (supabase/119_year_end_awards.sql): members who
// joined this month, voted on by every current member in its final week.

import { supabase } from './supabase';

/** { month, opensOn, closesOn, phase: 'upcoming'|'open', canVote,
 *   nominees: [{ key, name, headshot, joined, me }], myVote: { key, reason } | null,
 *   previous: { month, winners: [{ name, headshot, votes }] } } */
export async function fetchNewcomerBallot() {
  const { data, error } = await supabase.rpc('get_newcomer_ballot');
  if (error) throw error;
  return {
    month: data?.month,
    opensOn: data?.opens_on,
    closesOn: data?.closes_on,
    phase: data?.phase || 'upcoming',
    canVote: !!data?.can_vote,
    nominees: data?.nominees || [],
    myVote: data?.my_vote || null,
    previous: { month: data?.previous?.month, winners: data?.previous?.winners || [] },
  };
}

export async function castNewcomerVote(nomineeKey, reason) {
  const { error } = await supabase.rpc('cast_newcomer_vote', { p_nominee_key: nomineeKey, p_reason: reason || null });
  if (error) throw error;
}

/** Admin: a month's nominees, vote counts, reasons and turnout. */
export async function fetchNewcomerResults(month) {
  const { data, error } = await supabase.rpc('get_newcomer_results', { p_month: month || null });
  if (error) throw error;
  return data;
}
