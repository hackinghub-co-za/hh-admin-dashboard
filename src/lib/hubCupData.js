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

// ---- Staff (admin Hub Cup tab). Admins and community managers read and
// change the tables directly (RLS), and form the pool into teams by RPC.

const SEASON = '2027-Q1';

/** Every team and entry this season. */
export async function fetchHubCupAdmin() {
  const [{ data: teams, error: teamsError }, { data: entries, error: entriesError }] = await Promise.all([
    supabase.from('hub_cup_teams').select('id, name, captain_email, created_at').eq('season', SEASON).order('created_at'),
    supabase.from('hub_cup_entries').select('email, mode, team_id, status, invited_by, created_at').eq('season', SEASON).order('created_at'),
  ]);
  if (teamsError) throw teamsError;
  if (entriesError) throw entriesError;
  return { teams: teams || [], entries: entries || [] };
}

/** Puts everyone in the random pool into teams of 2-4. Returns teams made. */
export async function formHubCupPoolTeams() {
  const { data, error } = await supabase.rpc('hub_cup_form_pool_teams');
  if (error) throw error;
  return Number(data) || 0;
}

export async function renameHubCupTeam(id, name) {
  const { error } = await supabase.from('hub_cup_teams').update({ name: name.trim() }).eq('id', id);
  if (error) throw error;
}

/** Disbanding removes the team and every entry on it. */
export async function disbandHubCupTeam(id) {
  const { error } = await supabase.from('hub_cup_teams').delete().eq('id', id);
  if (error) throw error;
}

export async function removeHubCupEntry(email) {
  const { error } = await supabase.from('hub_cup_entries').delete().eq('season', SEASON).eq('email', email);
  if (error) throw error;
}
