// Hacking Hub Admin Dashboard - Cyber news for the member dashboard
//
// Deploy with: supabase functions deploy fetch-cyber-news --no-verify-jwt
// Uses CRON_SECRET, already set for the other scheduled functions.
// (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are injected automatically.)
//
// Called every hour by pg_cron (supabase/124_cyber_news.sql). Reads the
// public RSS feeds in _shared/newsFeed.ts and saves new headlines to
// cyber_news. One feed being down never stops the others.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { FEEDS, newStories, parseFeed, type Feed, type Story } from '../_shared/newsFeed.ts';

const MAX_BYTES = 5_000_000;
// Longer than newsFeed's MAX_AGE_DAYS, so a pruned story can't come back.
const KEEP_DAYS = 30;

async function readFeed(feed: Feed, now: Date): Promise<Story[]> {
  const res = await fetch(feed.url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RSS reader)', Accept: 'application/rss+xml, application/xml, text/xml' },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();
  if (xml.length > MAX_BYTES) throw new Error('Feed too large');
  if (!/<(rss|rdf|feed)\b/i.test(xml)) throw new Error('Not a feed');
  return parseFeed(xml, feed, now);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const cronSecret = Deno.env.get('CRON_SECRET');
  if (!cronSecret || req.headers.get('x-cron-secret') !== cronSecret) return new Response('Unauthorized', { status: 401 });

  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) return json({ error: 'Not configured.' }, 500);

  try {
    const now = new Date();
    const admin = createClient(supabaseUrl, serviceRoleKey);
    const results = await Promise.allSettled(FEEDS.map((f) => readFeed(f, now)));
    const found: Story[] = [];
    const failed: string[] = [];
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') found.push(...r.value);
      else {
        failed.push(FEEDS[i].name);
        console.error(`fetch-cyber-news: ${FEEDS[i].name} failed`, r.reason?.message || r.reason);
      }
    });
    if (failed.length === FEEDS.length) return json({ error: 'Every feed failed.', failed }, 502);

    const { data: saved, error: readError } = await admin
      .from('cyber_news')
      .select('title, url')
      .order('published_at', { ascending: false })
      .limit(1000);
    if (readError) throw new Error(readError.message);

    const fresh = newStories(found, saved || []);
    if (fresh.length) {
      const { error } = await admin.from('cyber_news').upsert(fresh, { onConflict: 'url', ignoreDuplicates: true });
      if (error) throw new Error(error.message);
    }
    const { error: pruneError } = await admin.from('cyber_news').delete().lt('published_at', new Date(now.getTime() - KEEP_DAYS * 86400000).toISOString());
    if (pruneError) console.error('fetch-cyber-news: prune failed', pruneError.message);

    return json({ found: found.length, added: fresh.length, failed });
  } catch (err) {
    console.error('fetch-cyber-news failed', err);
    return json({ error: 'Could not update the news.' }, 500);
  }
});
