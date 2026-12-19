import { describe, it, expect } from 'vitest';
import { aboutSouthAfrica, clean, newStories, parseFeed, sameStory, tidyUrl } from '../../supabase/functions/_shared/newsFeed.ts';
import { FEEDS } from '../../supabase/functions/_shared/newsFeed.ts';
import { timeAgo } from './cyberNewsData';
import { applyReaction, groupEngagement, NEWS_EMOJI } from './newsDiscussionData';
import migration from '../../supabase/124_cyber_news.sql?raw';

const now = new Date('2026-12-19T06:00:00Z');
const feed = (name) => FEEDS.find((f) => f.name === name);
const item = (title, link, date = 'Fri, 18 Dec 2026 10:00:00 +0200', extra = '') => `<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate>${extra}</item>`;

describe('parseFeed', () => {
  it('reads CDATA, entities and dates, and strips tracking', () => {
    const [s] = parseFeed(item('<![CDATA[Curro parents&#8217; banking details exposed in cyber-attack]]>', 'https://a.co.za/x?utm_source=rss&amp;id=4'), feed('ITWeb'), now);
    expect(s).toEqual({ title: 'Curro parents’ banking details exposed in cyber-attack', url: 'https://a.co.za/x?id=4', source: 'ITWeb', region: 'SA', published_at: '2026-12-18T08:00:00.000Z' });
  });

  it('keeps cyber stories and drops other kinds of security', () => {
    const xml = item('One home security gadget South Africans must install to stop burglars', 'https://a/1') + item('Pick n Pay launches a new app', 'https://a/2') + item('Hackers steal personal data of parents', 'https://a/3');
    expect(parseFeed(xml, feed('TechCentral'), now).map((s) => s.url)).toEqual(['https://a/3']);
  });

  it('drops foreign stories from general South African outlets', () => {
    const xml = item('Hacker targets Australian grocer', 'https://i/1') + item('CYBERSECURITY | Ransomware hits local hospital', 'https://i/2');
    expect(parseFeed(xml, feed('TechSabado'), now)).toEqual([expect.objectContaining({ url: 'https://i/2', title: 'Ransomware hits local hospital' })]);
  });

  it('skips old, undated and unsafe items, and never dates a story in the future', () => {
    const xml = item('Ransomware a', 'https://a/1', 'Mon, 02 Nov 2026 10:00:00 GMT') + item('Ransomware b', 'https://a/2', 'nonsense') + item('Ransomware c', 'javascript:alert(1)') + item('Ransomware d', 'https://a/4', 'Sat, 19 Dec 2026 23:00:00 GMT');
    expect(parseFeed(xml, feed('SecurityWeek'), now)).toEqual([expect.objectContaining({ title: 'Ransomware d', published_at: now.toISOString() })]);
  });

  it('keeps only CISA notices that ask people to act, with two-digit years', () => {
    const xml = item('Lantronix Inc. EDS5000', 'https://c/1', 'Fri, 18 Dec 26 12:00:00 +0000') + item('CISA Adds 10 Known Exploited Vulnerabilities to Catalog', 'https://c/2', 'Fri, 18 Dec 26 12:00:00 +0000');
    expect(parseFeed(xml, feed('CISA'), now)).toEqual([expect.objectContaining({ url: 'https://c/2', region: 'Alert', published_at: '2026-12-18T12:00:00.000Z' })]);
  });
});

describe('aboutSouthAfrica', () => {
  it('drops a headline that only names somewhere else', () => {
    expect(aboutSouthAfrica('Cybersecurity researcher warns of rising SIM-swap scams')).toBe(true);
    expect(aboutSouthAfrica('PSG hit by the same gang as UK bank')).toBe(true);
    expect(aboutSouthAfrica('Cyberattack leaves Woolworths shelves in Australia empty')).toBe(false);
  });
});

describe('newStories', () => {
  const s = (title, url) => ({ title, url, source: 'x', region: 'SA', published_at: '' });
  it('drops saved links and the same story from a second outlet', () => {
    const found = [s('Sportsmans Warehouse customers caught in Yotpo data breach', 'u1'), s('Yotpo breach hits Sportsmans Warehouse customers', 'u2'), s('PSG back online after outage', 'u3'), s('Old one', 'u4')];
    expect(newStories(found, [{ title: 'Renamed', url: 'u4' }]).map((x) => x.url)).toEqual(['u1', 'u3']);
  });
  it('keeps separate alerts that have the same wording', () => {
    const a = (n, url) => ({ ...s(`CISA Adds ${n} Known Exploited Vulnerabilities to Catalog`, url), region: 'Alert' });
    expect(newStories([a('Ten', 'c1'), a('Three', 'c2')], [])).toHaveLength(2);
  });
  it('does not merge different events that share common words', () => {
    expect(sameStory('Transnet cyberattack delays ports', 'Curro cyberattack exposes parents')).toBe(false);
  });
});

describe('helpers', () => {
  it('decodes twice-escaped text without leaving tags', () => expect(clean('A &amp;#8217;s <b>bold</b> &amp;amp; claim')).toBe('A ’s bold & claim'));
  it('refuses links that are not web pages', () => expect(tidyUrl('data:text/html,x')).toBeNull());
  it('says how long ago', () => {
    expect(timeAgo('2026-12-19T05:48:00Z', now)).toBe('12 min ago');
    expect(timeAgo('2026-12-19T01:00:00Z', now)).toBe('5h ago');
    expect(timeAgo('2026-12-18T05:00:00Z', now)).toBe('Yesterday');
  });
});

describe('reactions', () => {
  it('counts a reaction once however often it is sent', () => {
    const on = applyReaction({}, 7, '🔥', true);
    expect(on[7]['🔥']).toEqual({ count: 1, mine: true });
    expect(applyReaction(on, 7, '🔥', true)).toEqual(on);
    expect(applyReaction(on, 7, '🔥', false)[7]['🔥']).toEqual({ count: 0, mine: false });
  });
  it('groups what the database returns by story', () => {
    expect(groupEngagement({ reactions: [{ news_id: 1, emoji: '👍', count: 2, mine: true }], comments: [{ news_id: 1, count: 3 }] }))
      .toEqual({ reactions: { 1: { '👍': { count: 2, mine: true } } }, comments: { 1: 3 } });
  });
  it('offers only emoji the database accepts', () => {
    const allowed = migration.match(/emoji IN \(([^)]*)\)/)[1];
    NEWS_EMOJI.forEach(({ emoji }) => expect(allowed).toContain(`'${emoji}'`));
  });
});
