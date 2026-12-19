// Cyber news headlines (supabase/124_cyber_news.sql), saved every hour by
// the fetch-cyber-news Edge Function. RLS keeps hidden stories from members.

import { supabase } from './supabase';

export const NEWS_REGIONS = [
  { id: 'SA', label: 'South Africa' },
  { id: 'World', label: 'World' },
  { id: 'Alert', label: 'Alerts' },
];

const mapRow = (row) => ({
  id: row.id,
  title: row.title,
  url: row.url,
  source: row.source,
  region: row.region,
  publishedAt: row.published_at,
  hidden: !!row.hidden,
});

/** The latest stories for each region, newest first: { SA, World, Alert }. */
export async function fetchCyberNews({ perRegion = 20, includeHidden = false } = {}) {
  const lists = await Promise.all(NEWS_REGIONS.map(async ({ id }) => {
    let query = supabase.from('cyber_news').select('id, title, url, source, region, published_at, hidden').eq('region', id);
    if (!includeHidden) query = query.eq('hidden', false);
    const { data, error } = await query.order('published_at', { ascending: false }).limit(perRegion);
    if (error) throw error;
    return [id, (data || []).map(mapRow)];
  }));
  return Object.fromEntries(lists);
}

/** Staff only: takes a story off members' dashboards, or puts it back. */
export async function setCyberNewsHidden(id, hidden) {
  const { error } = await supabase.from('cyber_news').update({ hidden }).eq('id', id).select('id').single();
  if (error) throw error;
}

/** "12 min ago", "3h ago", "2 days ago". */
export function timeAgo(iso, now = new Date()) {
  const minutes = Math.max(0, Math.round((now - new Date(iso)) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'Yesterday' : `${days} days ago`;
}

const ago = (hours) => new Date(Date.now() - hours * 3600000).toISOString();

/** Made-up headlines for Mock Member and Mock Admin. */
export const mockCyberNews = () => ({
  SA: [
    { id: 1, title: 'Example: Retailer resets customer passwords after data breach', url: 'https://example.com/1', source: 'Demo News', region: 'SA', publishedAt: ago(2), hidden: false },
    { id: 2, title: 'Example: Information Regulator publishes new breach reporting rules', url: 'https://example.com/2', source: 'Demo News', region: 'SA', publishedAt: ago(30), hidden: false },
  ],
  World: [{ id: 3, title: 'Example: Ransomware group targets hospitals', url: 'https://example.com/3', source: 'Demo World', region: 'World', publishedAt: ago(5), hidden: false }],
  Alert: [{ id: 4, title: 'Example: Agency adds three known exploited vulnerabilities', url: 'https://example.com/4', source: 'Demo Alerts', region: 'Alert', publishedAt: ago(20), hidden: false }],
});
