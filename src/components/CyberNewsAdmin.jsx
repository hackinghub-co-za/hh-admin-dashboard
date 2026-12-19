import { useCallback, useEffect, useState } from 'react';
import { Newspaper } from 'lucide-react';
import { fetchCyberNews, mockCyberNews, NEWS_REGIONS, setCyberNewsHidden, timeAgo } from '../lib/cyberNewsData';
import { fetchNewsEngagement } from '../lib/newsDiscussionData';
import { friendlyErrorMessage } from '../lib/errorMessages';
import NewsComments from './NewsComments';

const flatten = (byRegion) => NEWS_REGIONS.flatMap((r) => byRegion[r.id] || []).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
const regionLabel = (id) => NEWS_REGIONS.find((r) => r.id === id)?.label || id;

/** Cyber News on Community Content: hide a story, or read and remove comments. */
export default function CyberNewsAdmin({ isMockSession = false, myEmail = '' }) {
  const [stories, setStories] = useState(() => (isMockSession ? flatten(mockCyberNews()) : null));
  const [error, setError] = useState(null);
  const [counts, setCounts] = useState({});
  const [openId, setOpenId] = useState(null);
  const setCount = useCallback((id, n) => setCounts((prev) => ({ ...prev, [id]: n })), []);

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    fetchCyberNews({ perRegion: 25, includeHidden: true })
      .then(async (data) => {
        if (!alive) return;
        const list = flatten(data);
        setStories(list);
        const { comments } = await fetchNewsEngagement(list.map((s) => s.id));
        if (alive) setCounts(comments);
      })
      .catch((err) => { if (alive) setError(friendlyErrorMessage(err)); });
    return () => { alive = false; };
  }, [isMockSession]);

  const toggle = async (story) => {
    const set = (hidden) => setStories((prev) => prev.map((s) => (s.id === story.id ? { ...s, hidden } : s)));
    setError(null);
    set(!story.hidden);
    if (isMockSession) return;
    try {
      await setCyberNewsHidden(story.id, !story.hidden);
    } catch (err) {
      setError(friendlyErrorMessage(err));
      set(story.hidden);
    }
  };

  return (
    <div className="glass-card" style={{ marginTop: '28px' }}>
      <h3 style={{ marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Newspaper size={18} color="var(--accent-cyan)" /> Cyber News
      </h3>
      <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>New headlines arrive every hour. Hide any that aren't right for members, and open the comments to reply or remove one.</p>
      {error && <p role="alert" style={{ color: 'var(--danger)', fontSize: '0.85rem', marginBottom: '16px' }}>{error}</p>}
      {!stories && !error && <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Loading...</p>}
      {stories?.length === 0 && <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No stories yet.</p>}
      {stories?.length > 0 && (
        <div style={{ maxHeight: '520px', overflowY: 'auto' }}>
          {stories.map((s) => (
            <div key={s.id} style={{ padding: '12px 8px 12px 0', borderBottom: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
              <div style={{ minWidth: 0, opacity: s.hidden ? 0.55 : 1 }}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)', textDecoration: 'none' }}>{s.title}</a>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '3px' }}>{regionLabel(s.region)} · {s.source} · {timeAgo(s.publishedAt)}{s.hidden && ' · Hidden from members'}</div>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
              <button type="button" className="btn btn-secondary" aria-expanded={openId === s.id} style={{ fontSize: '0.75rem', padding: '6px 14px' }} onClick={() => setOpenId((id) => (id === s.id ? null : s.id))}>
                Comments ({counts[s.id] || 0})
              </button>
              <button type="button" className="btn btn-secondary" aria-label={`${s.hidden ? 'Show' : 'Hide'}: ${s.title}`} style={{ fontSize: '0.75rem', padding: '6px 14px', flexShrink: 0 }} onClick={() => toggle(s)}>
                {s.hidden ? 'Show' : 'Hide'}
              </button>
              </div>
            </div>
            {openId === s.id && <NewsComments storyId={s.id} isMockSession={isMockSession} myEmail={myEmail} onCount={setCount} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
