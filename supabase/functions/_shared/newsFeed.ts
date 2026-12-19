// Cyber news feeds for the member dashboard: where stories come from, how a
// feed is read, and which stories are worth showing. Pure functions only, so
// they can be unit tested (src/lib/newsFeed.test.js). Used by
// fetch-cyber-news. Only headlines and links are kept, never article text.

export type Region = 'SA' | 'World' | 'Alert';
export type Story = { title: string; url: string; source: string; region: Region; published_at: string };
export type Feed = { name: string; url: string; region: Region; keep?: RegExp; local?: boolean };

const CYBER = /\b(cyber\w*|hack(s|ed|er|ers|ing)?|data (breach|leak)\w*|breach(es|ed)?|ransomware|malware|spyware|phish\w*|smish\w*|vulnerabilit\w+|zero[- ]day|infosec|information (security|regulator)|popia|botnet|ddos|deepfakes?|identity theft|banking trojan|sim[- ]swap\w*|stolen data|(it|data|cloud|network|software) security|(online|crypto|banking|whatsapp) (scams?|fraud))\b/i;
// "Security" of the wrong kind, and adverts.
const NOT_NEWS = /\b(burglar\w*|home security|security guards?|cctv|armed response|webinar|sponsored|black friday|gift guide|% off)\b/i;
const ALERT = /known exploited|emergency directive|urges?\b|warns?\b|\balert\b|joint (advisory|guidance)/i;

// General South African outlets (`local`) also carry foreign stories. One
// stays if its headline names something South African, or names nowhere else.
const SA_PLACES = /\b(south africa\w*|mzansi|johannesburg|joburg|cape town|durban|pretoria|gauteng|kwazulu|transnet|eskom|pick n pay|popia)\b/i;
// Case matters here: "SA" is a country and "MTN" a network, "sa" is neither.
const SA_NAMES = /\b(SA|Capitec|Absa|ABSA|Nedbank|Standard Bank|Shoprite|Checkers|Takealot|Vodacom|Telkom|Curro|Sasol|Prasa|PRASA|SARS|SASSA|FNB|MTN|PSG)\b/;
const ELSEWHERE = /\b(australia\w*|uk|britain|british|us|america\w*|trump|russia\w*|china|chinese|india\w*|nigeria\w*|kenya\w*|korea\w*|polish|poland|europe\w*|israel\w*|iran\w*|ukrain\w*)\b/i;

export function aboutSouthAfrica(title: string): boolean {
  if (SA_PLACES.test(title) || SA_NAMES.test(title)) return true;
  return !ELSEWHERE.test(title);
}

export const FEEDS: Feed[] = [
  // Left out because they refuse automated requests: MyBroadband,
  // BusinessTech, Daily Investor and Google News (checked 2026-12-19).
  // Tech and security outlets first: when two tell the same story, the
  // earlier one here is the one shown.
  { name: 'TechCentral', url: 'https://techcentral.co.za/feed/', region: 'SA', keep: CYBER },
  { name: 'ITWeb', url: 'https://www.itweb.co.za/rss', region: 'SA', keep: CYBER },
  { name: 'IT-Online', url: 'https://it-online.co.za/category/security/feed/', region: 'SA', keep: CYBER },
  { name: 'TechSabado', url: 'https://techsabado.com/feed/', region: 'SA', keep: CYBER, local: true },
  { name: 'Gadget', url: 'https://gadget.co.za/feed/', region: 'SA', keep: CYBER, local: true },
  { name: 'IOL', url: 'https://iol.co.za/rss/iol/technology/', region: 'SA', keep: CYBER, local: true },
  { name: 'eNCA', url: 'https://www.enca.com/rss.xml', region: 'SA', keep: CYBER, local: true },
  { name: 'The South African', url: 'https://www.thesouthafrican.com/feed/', region: 'SA', keep: CYBER, local: true },
  { name: 'Daily Maverick', url: 'https://www.dailymaverick.co.za/dmrss/', region: 'SA', keep: CYBER, local: true },
  { name: 'The Citizen', url: 'https://www.citizen.co.za/feed/', region: 'SA', keep: CYBER, local: true },
  { name: 'Moneyweb', url: 'https://www.moneyweb.co.za/feed/', region: 'SA', keep: CYBER, local: true },
  { name: 'Moonstone', url: 'https://www.moonstone.co.za/feed/', region: 'SA', keep: CYBER, local: true },
  { name: 'BleepingComputer', url: 'https://www.bleepingcomputer.com/feed/', region: 'World' },
  { name: 'The Hacker News', url: 'https://feeds.feedburner.com/TheHackersNews', region: 'World' },
  { name: 'SecurityWeek', url: 'https://www.securityweek.com/feed/', region: 'World' },
  { name: 'The Record', url: 'https://therecord.media/feed', region: 'World', keep: CYBER },
  // CISA also posts an advisory per industrial product; only the ones that
  // tell everyone to act are useful here.
  { name: 'CISA', url: 'https://www.cisa.gov/cybersecurity-advisories/all.xml', region: 'Alert', keep: ALERT },
];

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…' };

function decodeOnce(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] !== '#') return NAMED[code.toLowerCase()] ?? whole;
    const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
}

/** Feed text to plain text: CDATA, tags and (doubly) escaped entities. */
export function clean(s: string): string {
  const raw = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  return decodeOnce(decodeOnce(raw.replace(/<[^>]*>/g, ''))).replace(/\s+/g, ' ').trim();
}

const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))?.[1] || '';

/** Only http(s) links, without tracking parameters, so one story keeps one address. */
export function tidyUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    [...u.searchParams.keys()].filter((k) => /^(utm_|fbclid|gclid|mc_)/i.test(k)).forEach((k) => u.searchParams.delete(k));
    u.hash = '';
    return u.toString();
  } catch {
    return null;
  }
}

export const MAX_AGE_DAYS = 14;

/** The usable stories in one feed's XML, newest first. */
export function parseFeed(xml: string, feed: Feed, now: Date): Story[] {
  const stories: Story[] = [];
  for (const [item] of xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)) {
    let title = clean(tag(item, 'title'));
    // TechSabado puts its section name in front of the headline.
    title = title.replace(/^CYBERSECURITY \| /i, '');
    if (feed.local && !aboutSouthAfrica(title)) continue;
    const url = tidyUrl(clean(tag(item, 'link')));
    const when = new Date(clean(tag(item, 'pubDate')));
    if (!title || !url || Number.isNaN(when.getTime())) continue;
    if (now.getTime() - when.getTime() > MAX_AGE_DAYS * 86400000) continue;
    if (NOT_NEWS.test(title) || (feed.keep && !feed.keep.test(title))) continue;
    stories.push({
      title: title.slice(0, 300),
      url,
      source: feed.name,
      region: feed.region,
      // A feed with a wrong clock must not pin its story to the top.
      published_at: new Date(Math.min(when.getTime(), now.getTime())).toISOString(),
    });
  }
  return stories.sort((a, b) => b.published_at.localeCompare(a.published_at));
}

const STOP = new Set(['with', 'from', 'that', 'this', 'after', 'over', 'into', 'south', 'africa', 'african', 'says', 'have', 'their', 'were', 'been', 'more', 'than', 'data', 'cyber', 'security', 'breach', 'attack', 'cyberattack', 'cybersecurity']);
const keywords = (t: string) => new Set(t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w)));

/** Whether two headlines look like the same story told by two outlets. */
export function sameStory(a: string, b: string): boolean {
  if (a.toLowerCase() === b.toLowerCase()) return true;
  const ka = keywords(a);
  const kb = keywords(b);
  const shared = [...ka].filter((w) => kb.has(w)).length;
  return shared >= 2 && shared / Math.min(ka.size, kb.size) >= 0.5;
}

/**
 * Stories not already saved, one per event. The first outlet to tell a
 * story keeps it. Alerts are told apart by link only:
 * CISA gives different ones nearly the same title.
 */
export function newStories(found: Story[], saved: { title: string; url: string }[]): Story[] {
  const seen = [...saved];
  const fresh: Story[] = [];
  for (const s of found) {
    if (seen.some((x) => x.url === s.url || (s.region !== 'Alert' && sameStory(x.title, s.title)))) continue;
    seen.push(s);
    fresh.push(s);
  }
  return fresh;
}
