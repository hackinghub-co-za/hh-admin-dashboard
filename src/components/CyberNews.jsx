import { useEffect, useState } from 'react';
import { Newspaper } from 'lucide-react';
import { fetchCyberNews, mockCyberNews, NEWS_REGIONS, timeAgo } from '../lib/cyberNewsData';

const REFRESH_MS = 10 * 60 * 1000;
const FIRST = 6;
const isNew = (iso) => Date.now() - new Date(iso).getTime() < 24 * 3600000;

/**
 * Cyber News on the member dashboard: headlines linking out to the
 * publisher, South Africa first. New stories are saved hourly
 * (124_cyber_news.sql); an open dashboard checks every ten minutes.
 */
export default function CyberNews({ isMockSession = false }) {
  const [news, setNews] = useState(() => (isMockSession ? mockCyberNews() : null));
  const [failed, setFailed] = useState(false);
  const [region, setRegion] = useState('SA');
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    const load = () => fetchCyberNews()
      .then((data) => { if (alive) { setNews(data); setFailed(false); } })
      // A failed refresh keeps the headlines already on screen.
      .catch(() => { if (alive) setFailed(true); });
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => { alive = false; clearInterval(timer); };
  }, [isMockSession]);

  const stories = news?.[region] || [];
  const shown = showAll ? stories : stories.slice(0, FIRST);

  return (
    <section className="glass-card" aria-label="Cyber News">
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '14px' }}>
        <Newspaper size={20} color="var(--accent-cyan)" />
        <h4 style={{ fontSize: '1rem', fontWeight: 600 }}>Cyber News</h4>
      </div>

      <div role="group" aria-label="Filter news" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
        {NEWS_REGIONS.map((r) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={region === r.id}
            onClick={() => { setRegion(r.id); setShowAll(false); }}
            style={{
              padding: '6px 12px', borderRadius: '999px', fontSize: '0.78rem', fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer',
              border: `1px solid ${region === r.id ? 'var(--accent-cyan)' : 'var(--border-color)'}`,
              background: region === r.id ? 'var(--accent-cyan)' : 'transparent',
              color: region === r.id ? 'var(--accent-ink)' : 'var(--text-secondary)',
            }}
          >
            {r.label}
          </button>
        ))}
      </div>

      {!news && (
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '12px' }}>
          {failed ? "The news couldn't load. Refresh the page to try again." : 'Loading the latest news...'}
        </p>
      )}
      {news && stories.length === 0 && <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '12px' }}>Nothing new here in the past few weeks.</p>}

      {shown.length > 0 && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, maxHeight: showAll ? '560px' : 'none', overflowY: showAll ? 'auto' : 'visible' }}>
          {shown.map((s) => (
            <li key={s.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--border-color)' }}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ display: 'block', fontSize: '0.88rem', fontWeight: 600, lineHeight: 1.4, color: 'var(--text-primary)', textDecoration: 'none', overflowWrap: 'anywhere' }}>
                {s.title}
              </a>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginTop: '5px', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                <span>{s.source} · {timeAgo(s.publishedAt)}</span>
                {isNew(s.publishedAt) && <span className="badge badge-success" style={{ fontSize: '0.62rem' }}>New</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {stories.length > FIRST && (
        <button type="button" className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center', marginTop: '16px' }} onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show less' : `Show ${stories.length - FIRST} more`}
        </button>
      )}
    </section>
  );
}
