// Persisted Job Board data - roles members and Hacking Hub's network post.
// Only called for real (non-mock) sessions - Mock Member has no Supabase
// session, so the Job Board tab uses local-only demo state instead.

import { supabase } from './supabase';

/** Fetch every job listing, most recently posted first. RLS scopes this to
 * signed-in, approved members only. */
export async function fetchJobBoard() {
  const { data, error } = await supabase
    .from('job_board')
    .select('id, title, company, location, type, salary, description, tags, track, link, posted_date, created_by')
    .order('posted_date', { ascending: false });
  if (error) throw error;
  return (data || []).map((row) => ({
    id: row.id,
    title: row.title,
    company: row.company,
    location: row.location || '',
    type: row.type,
    salary: row.salary || '',
    description: row.description || '',
    tags: row.tags ? row.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
    track: row.track || null,
    link: row.link || '',
    posted: row.posted_date,
    createdBy: row.created_by || '',
  }));
}

/** Adds a new job listing, self-attributed to the current member (RLS
 * enforces created_by can only ever be the caller's own email). */
export async function addJobListing({ title, company, location, type, salary, description, tags, track, link, createdBy }) {
  const { data, error } = await supabase
    .from('job_board')
    .insert({
      title,
      company,
      location: location || null,
      type,
      salary: salary || null,
      description: description || null,
      tags: Array.isArray(tags) ? tags.join(',') : (tags || null),
      track: track || null,
      link: link || null,
      created_by: createdBy.toLowerCase(),
    })
    .select()
    .single();
  if (error) throw error;
  return {
    id: data.id,
    title: data.title,
    company: data.company,
    location: data.location || '',
    type: data.type,
    salary: data.salary || '',
    description: data.description || '',
    tags: data.tags ? data.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
    track: data.track || null,
    link: data.link || '',
    posted: data.posted_date,
    createdBy: data.created_by || '',
  };
}

/** Admins and community managers: permanently deletes a job listing. RLS
 * ("admins manage job board", widened in 067_permission_scopes.sql to
 * is_admin() OR is_community_manager()) rejects this for everyone else -
 * members have no delete policy on job_board at all, matching the "member
 * owns their own submission but can't remove it themselves" pattern already
 * used for reviews/events. */
export async function deleteJobListing(jobId) {
  const { error } = await supabase.from('job_board').delete().eq('id', jobId);
  if (error) throw error;
}

/** Notifies every member whose roadmap track matches this listing's track
 * (job-recommendation-email Edge Function) - fire-and-forget, called right
 * after a job is successfully posted. A listing with no track is a no-op
 * server-side, so this is safe to call unconditionally. Callers should
 * .catch() this the same way logPortalEvent already is - a failed
 * notification email should never block or surface an error on the post
 * itself. */
export async function notifyJobRecommendationMatches(jobId) {
  const { error } = await supabase.functions.invoke('job-recommendation-email', { body: { job_id: jobId } });
  if (error) throw error;
}

/** Admins and community managers: deletes every listing posted more than
 * `days` days ago. Returns how many were removed. */
export async function deleteJobListingsOlderThan(days = 90) {
  const cutoff = new Date(Date.now() - days * 86400000).toLocaleDateString('en-CA', { timeZone: 'Africa/Johannesburg' });
  const { data, error } = await supabase.from('job_board').delete().lt('posted_date', cutoff).select('id');
  if (error) throw error;
  return (data || []).length;
}
