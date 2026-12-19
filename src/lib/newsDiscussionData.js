// Emoji reactions and comments on Cyber News (supabase/124_cyber_news.sql).
// Everything goes through RPCs: the database decides who is acting and what
// they may do, so nothing sent from here is trusted.

import { supabase } from './supabase';

/** Must match the emoji CHECK in 124_cyber_news.sql. */
export const NEWS_EMOJI = [
  { emoji: '👍', label: 'Like' },
  { emoji: '🔥', label: 'Fire' },
  { emoji: '😱', label: 'Shocked' },
  { emoji: '🤔', label: 'Thinking' },
  { emoji: '💡', label: 'Learned something' },
  { emoji: '😂', label: 'Funny' },
];

export function groupEngagement(raw) {
  const reactions = {};
  (raw?.reactions || []).forEach((r) => { (reactions[r.news_id] ||= {})[r.emoji] = { count: Number(r.count), mine: !!r.mine }; });
  const comments = {};
  (raw?.comments || []).forEach((c) => { comments[c.news_id] = Number(c.count); });
  return { reactions, comments };
}

/** The reactions with one of mine set or cleared. Already there: no change. */
export function applyReaction(reactions, storyId, emoji, on) {
  const now = reactions[storyId]?.[emoji] || { count: 0, mine: false };
  if (now.mine === on) return reactions;
  return { ...reactions, [storyId]: { ...reactions[storyId], [emoji]: { count: Math.max(0, now.count + (on ? 1 : -1)), mine: on } } };
}

export async function fetchNewsEngagement(ids) {
  if (!ids.length) return groupEngagement(null);
  const { data, error } = await supabase.rpc('get_news_engagement', { p_ids: ids });
  if (error) throw error;
  return groupEngagement(data);
}

export async function setNewsReaction(storyId, emoji, on) {
  const { error } = await supabase.rpc('set_news_reaction', { p_news_id: storyId, p_emoji: emoji, p_on: on });
  if (error) throw error;
}

const mapComment = (row, myEmail) => ({
  id: row.id,
  authorEmail: row.author_email || '',
  authorName: row.author_name || '',
  body: row.body,
  createdAt: row.created_at,
  isMine: !!myEmail && row.author_email === myEmail.toLowerCase(),
  canDelete: !!row.can_delete,
});

export async function fetchNewsComments(storyId, myEmail) {
  const { data, error } = await supabase.rpc('get_news_comments', { p_news_id: storyId });
  if (error) throw error;
  return (data || []).map((row) => mapComment(row, myEmail));
}

export async function addNewsComment(storyId, body, myEmail) {
  const { data, error } = await supabase.rpc('add_news_comment', { p_news_id: storyId, p_body: body });
  if (error) throw error;
  return mapComment(Array.isArray(data) ? data[0] : data, myEmail);
}

export async function deleteNewsComment(id) {
  const { error } = await supabase.rpc('delete_news_comment', { p_id: id });
  if (error) throw error;
}
