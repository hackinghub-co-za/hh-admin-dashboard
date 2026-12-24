import { useCallback, useEffect, useState } from 'react';
import { Mail, MessageCircle, Newspaper, SmilePlus } from 'lucide-react';
import { fetchCyberNews, mockCyberNews, NEWS_REGIONS, timeAgo } from '../lib/cyberNewsData';
import { applyReaction, fetchNewsEngagement, NEWS_EMOJI, setNewsReaction } from '../lib/newsDiscussionData';
import NewsComments from './NewsComments';

// Member wins, new videos, a career tip and events, once a month.
const NEWSLETTER_URL = 'https://siyacybersecurity.substack.com';
const REFRESH_MS = 10 * 60 * 1000;
const FIRST = 6;
const pill = {
  display: 'inline-flex', alignItems: 'center', gap: '5px', minHeight: '30px', padding: '4px 10px', borderRadius: '999px',
  border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer',
};
const isNew = (iso) => Date.now() - new Date(iso).getTime() < 24 * 3600000;

/**
 * Cyber News on the member dashboard: headlines linking out to the
 * publisher, South Africa first. New stories are saved hourly
 * (124_cyber_news.sql); an open dashboard checks every ten minutes.
 * Members can react with an emoji and comment on each story.
 */
export default function CyberNews({ isMockSession = false, headshotFor, myEmail = '', myName = 'You' }) {
  const [news, setNews] = useState(() => (isMockSession ? mockCyberNews() : null));
  const [failed, setFailed] = useState(false);
  const [region, setRegion] = useState('SA');
  const [showAll, setShowAll] = useState(false);
  const [reactions, setReactions] = useState({}); // storyId -> { emoji: { count, mine } }
  const [commentCounts, setCommentCounts] = useState({});
  const [openId, setOpenId] = useState(null);
  const [pickerId, setPickerId] = useState(null);

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    const load = () => fetchCyberNews()
      .then((data) => {
        if (!alive) return;
        setNews(data);
        setFailed(false);
        // The headlines still work if the reactions can't be read.
        fetchNewsEngagement(Object.values(data).flat().map((s) => s.id))
          .then((e) => { if (alive) { setReactions(e.reactions); setCommentCounts(e.comments); } })
          .catch(() => {});
      })
      // A failed refresh keeps the headlines already on screen.
      .catch(() => { if (alive) setFailed(true); });
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => { alive = false; clearInterval(timer); };
  }, [isMockSession]);

  const react = async (storyId, emoji) => {
    const on = !reactions[storyId]?.[emoji]?.mine;
    setPickerId(null);
    setReactions((prev) => applyReaction(prev, storyId, emoji, on));
    if (isMockSession) return;
    try {
      await setNewsReaction(storyId, emoji, on);
    } catch {
      setReactions((prev) => applyReaction(prev, storyId, emoji, !on));
    }
  };
  const setCount = useCallback((storyId, count) => setCommentCounts((prev) => ({ ...prev, [storyId]: count })), []);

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
            onClick={() => { setRegion(r.id); setShowAll(false); setOpenId(null); setPickerId(null); }}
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
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', marginTop: '8px' }}>
                {NEWS_EMOJI.filter(({ emoji }) => reactions[s.id]?.[emoji]?.count > 0).map(({ emoji, label }) => {
                  const { count, mine } = reactions[s.id][emoji];
                  return (
                    <button key={emoji} type="button" aria-pressed={mine} aria-label={`${label}, ${count}`} onClick={() => react(s.id, emoji)} style={{ ...pill, borderColor: mine ? 'var(--accent-cyan)' : 'var(--border-color)', background: mine ? 'rgba(var(--accent-rgb), 0.12)' : 'transparent' }}>
                      <span aria-hidden="true">{emoji}</span> {count}
                    </button>
                  );
                })}
                <button type="button" aria-label="Add a reaction" aria-expanded={pickerId === s.id} title="React" onClick={() => setPickerId((id) => (id === s.id ? null : s.id))} style={pill}>
                  <SmilePlus size={15} />
                </button>
                <button type="button" aria-expanded={openId === s.id} onClick={() => setOpenId((id) => (id === s.id ? null : s.id))} style={pill}>
                  <MessageCircle size={14} /> {commentCounts[s.id] ? `${commentCounts[s.id]} comment${commentCounts[s.id] === 1 ? '' : 's'}` : 'Comment'}
                </button>
              </div>
              {pickerId === s.id && (
                <div role="group" aria-label="Choose a reaction" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '8px' }}>
                  {NEWS_EMOJI.map(({ emoji, label }) => (
                    <button key={emoji} type="button" aria-label={label} title={label} aria-pressed={!!reactions[s.id]?.[emoji]?.mine} onClick={() => react(s.id, emoji)} style={{ ...pill, fontSize: '1.15rem', padding: '4px 9px' }}>{emoji}</button>
                  ))}
                </div>
              )}
              {openId === s.id && <NewsComments storyId={s.id} isMockSession={isMockSession} headshotFor={headshotFor} myEmail={myEmail} myName={myName} onCount={setCount} />}
            </li>
          ))}
        </ul>
      )}
      {stories.length > FIRST && (
        <button type="button" className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center', marginTop: '16px' }} onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show less' : `Show ${stories.length - FIRST} more`}
        </button>
      )}
      <a href={NEWSLETTER_URL} target="_blank" rel="noopener noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '16px', fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent-cyan)', textDecoration: 'none' }}>
        <Mail size={15} /> Get Siya's monthly newsletter
      </a>
    </section>
  );
}
