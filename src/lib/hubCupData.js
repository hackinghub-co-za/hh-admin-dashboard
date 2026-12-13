// The Hub Cup (supabase/120_hub_cup.sql): opt-in team building. Every write
// goes through an RPC that enforces the rules (team size, one entry each,
// invitees must accept). Only called for real (non-mock) sessions.

import { supabase } from './supabase';

/** { teams: [{ id, name, captain, members: [{ email, name, status }] }], pool, me } */
export async function fetchHubCupOverview() {
  const { data, error } = await supabase.rpc('get_hub_cup_overview');
  if (error) throw error;
  return { teams: data?.teams || [], pool: Number(data?.pool) || 0, me: data?.me || null };
}

/** Pick my team: name it and invite 1-3 members by email. */
export async function createHubCupTeam(name, teammateEmails) {
  const { error } = await supabase.rpc('hub_cup_create_team', { p_name: name, p_teammates: teammateEmails });
  if (error) throw error;
}

/** Captain: invite one more member. */
export async function inviteToHubCupTeam(email) {
  const { error } = await supabase.rpc('hub_cup_invite', { p_email: email });
  if (error) throw error;
}

/** Randomise me: join the pool to be placed in a team. */
export async function joinHubCupRandom() {
  const { error } = await supabase.rpc('hub_cup_join_random');
  if (error) throw error;
}

/** Accept (true) or decline (false) a team invite. */
export async function respondToHubCupInvite(accept) {
  const { error } = await supabase.rpc('hub_cup_respond_invite', { p_accept: accept });
  if (error) throw error;
}

/** Leave the Hub Cup. A captain leaving disbands their team. */
export async function leaveHubCup() {
  const { error } = await supabase.rpc('hub_cup_leave');
  if (error) throw error;
}
