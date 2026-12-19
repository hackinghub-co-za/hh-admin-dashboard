import { useEffect, useState } from 'react';
import WinComments from './WinComments';
import { addNewsComment, deleteNewsComment, fetchNewsComments } from '../lib/newsDiscussionData';
import { friendlyMemberErrorMessage } from '../lib/errorMessages';

/** The comments under one Cyber News story, loaded when it's opened. */
export default function NewsComments({ storyId, isMockSession = false, headshotFor, myEmail = '', myName = 'You', onCount }) {
  const [comments, setComments] = useState(isMockSession ? [] : null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    fetchNewsComments(storyId, myEmail)
      .then((list) => { if (alive) setComments(list); })
      .catch((err) => { if (alive) setError(friendlyMemberErrorMessage(err)); });
    return () => { alive = false; };
  }, [storyId, isMockSession, myEmail]);

  // Keeps the count on the story's button in step with the open thread.
  useEffect(() => {
    if (comments) onCount?.(storyId, comments.length);
  }, [comments, storyId, onCount]);

  const add = async (body) => {
    let comment;
    if (isMockSession) {
      comment = { id: `mock-${Date.now()}`, authorEmail: myEmail, authorName: myName, body, createdAt: new Date().toISOString(), isMine: true, canDelete: true };
    } else {
      try {
        comment = await addNewsComment(storyId, body, myEmail);
      } catch (err) {
        throw new Error(friendlyMemberErrorMessage(err), { cause: err });
      }
    }
    setComments((prev) => [...prev, comment]);
  };

  const remove = async (id) => {
    setError(null);
    try {
      if (!isMockSession) await deleteNewsComment(id);
      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(friendlyMemberErrorMessage(err));
    }
  };

  return (
    <>
      {error && <p role="alert" style={{ fontSize: '0.8rem', color: 'var(--danger)', marginTop: '10px' }}>{error}</p>}
      {!comments && !error && <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '10px' }}>Loading comments...</p>}
      {comments && <WinComments comments={comments} headshotFor={headshotFor} onAdd={add} onDelete={remove} placeholder="What do you think?" />}
    </>
  );
}
