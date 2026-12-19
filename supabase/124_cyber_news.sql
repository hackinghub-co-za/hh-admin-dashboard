-- Hacking Hub Admin Dashboard - Cyber news feed (2026-12-19)
-- Safe to re-run. Headlines and links for the Cyber News tile on the member
-- dashboard, filled every hour by the fetch-cyber-news Edge Function (deploy
-- that first). Only the headline, outlet, time and link are kept; the
-- article stays on the publisher's site. Old stories go after 30 days, or 90
-- if members commented on them (prune_cyber_news).

CREATE TABLE IF NOT EXISTS public.cyber_news (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE CHECK (url ~ '^https?://'),
  source TEXT NOT NULL,
  region TEXT NOT NULL CHECK (region IN ('SA', 'World', 'Alert')),
  published_at TIMESTAMPTZ NOT NULL,
  -- Set from Community Content to take a story off members' dashboards.
  hidden BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_cyber_news_region_published ON public.cyber_news(region, published_at DESC);

ALTER TABLE public.cyber_news ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "members read cyber news" ON public.cyber_news;
CREATE POLICY "members read cyber news" ON public.cyber_news
  FOR SELECT TO authenticated
  USING (NOT hidden AND public.is_member_allowed(auth.jwt() ->> 'email'));

-- is_community_manager() is true for admins too (067_permission_scopes.sql).
DROP POLICY IF EXISTS "staff read all cyber news" ON public.cyber_news;
CREATE POLICY "staff read all cyber news" ON public.cyber_news
  FOR SELECT TO authenticated USING (public.is_community_manager(auth.uid()));
DROP POLICY IF EXISTS "staff hide cyber news" ON public.cyber_news;
CREATE POLICY "staff hide cyber news" ON public.cyber_news
  FOR UPDATE TO authenticated
  USING (public.is_community_manager(auth.uid()))
  WITH CHECK (public.is_community_manager(auth.uid()));

-- Every hour at :10. The secret is copied from a job that already has it,
-- so it never appears in this file.
DO $$
DECLARE
  v_command TEXT;
BEGIN
  SELECT replace(command, 'cert-pass-email', 'fetch-cyber-news') INTO v_command
  FROM cron.job WHERE jobname = 'cert-pass-email-15min';
  -- Reading every feed takes longer than pg_net's default 5 seconds; waiting
  -- for the answer keeps failed feeds visible in net._http_response.
  v_command := regexp_replace(v_command, '\)\s*;\s*$', ', timeout_milliseconds:=60000);');
  IF v_command IS NULL OR v_command NOT LIKE '%/fetch-cyber-news%' THEN
    RAISE EXCEPTION 'cert-pass-email-15min not found, so there is no cron secret to copy';
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'fetch-cyber-news-hourly') THEN
    PERFORM cron.unschedule('fetch-cyber-news-hourly');
  END IF;
  PERFORM cron.schedule('fetch-cyber-news-hourly', '10 * * * *', v_command);
END $$;

-- =========================================================================
-- COMMENTS AND EMOJI REACTIONS (2026-12-19)
-- =========================================================================
-- Same shape as comments on wins (044): no direct table access, only RPCs,
-- gated on _can_use_win_comments() (an allowed member or staff). The author
-- is always the signed-in person, never what the browser sends. Authors
-- delete their own comments; admins and community managers delete any.
CREATE TABLE IF NOT EXISTS public.cyber_news_comments (
  id BIGSERIAL PRIMARY KEY,
  news_id BIGINT NOT NULL REFERENCES public.cyber_news(id) ON DELETE CASCADE,
  author_email TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_cyber_news_comments_news ON public.cyber_news_comments(news_id, created_at);
ALTER TABLE public.cyber_news_comments ENABLE ROW LEVEL SECURITY;

-- The emoji list matches NEWS_EMOJI in src/lib/newsDiscussionData.js.
CREATE TABLE IF NOT EXISTS public.cyber_news_reactions (
  news_id BIGINT NOT NULL REFERENCES public.cyber_news(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  emoji TEXT NOT NULL CHECK (emoji IN ('👍', '🔥', '😱', '🤔', '💡', '😂')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (news_id, email, emoji)
);
ALTER TABLE public.cyber_news_reactions ENABLE ROW LEVEL SECURITY;

-- Reaction counts (and which are mine) and comment counts for these stories.
CREATE OR REPLACE FUNCTION public.get_news_engagement(p_ids BIGINT[])
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public STABLE
AS $$
DECLARE
  v_email TEXT := lower(auth.jwt() ->> 'email');
BEGIN
  IF NOT COALESCE(public._can_use_win_comments(), false) THEN
    RAISE EXCEPTION 'Not allowed.';
  END IF;
  RETURN jsonb_build_object(
    'reactions', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('news_id', r.news_id, 'emoji', r.emoji, 'count', r.n, 'mine', r.mine))
      FROM (SELECT x.news_id, x.emoji, count(*) AS n, bool_or(x.email = v_email) AS mine
            FROM public.cyber_news_reactions x WHERE x.news_id = ANY (p_ids) GROUP BY x.news_id, x.emoji) r), '[]'::jsonb),
    'comments', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('news_id', c.news_id, 'count', c.n))
      FROM (SELECT x.news_id, count(*) AS n FROM public.cyber_news_comments x WHERE x.news_id = ANY (p_ids) GROUP BY x.news_id) c), '[]'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.get_news_comments(p_news_id BIGINT)
RETURNS TABLE (id BIGINT, author_email TEXT, author_name TEXT, body TEXT, created_at TIMESTAMPTZ, can_delete BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public STABLE
AS $$
BEGIN
  IF NOT COALESCE(public._can_use_win_comments(), false) THEN
    RAISE EXCEPTION 'Not allowed.';
  END IF;
  RETURN QUERY
    SELECT c.id, c.author_email, c.author_name, c.body, c.created_at,
           c.author_email = lower(auth.jwt() ->> 'email') OR COALESCE(public.is_community_manager(auth.uid()), false)
    FROM public.cyber_news_comments c
    JOIN public.cyber_news n ON n.id = c.news_id
    WHERE c.news_id = p_news_id AND (NOT n.hidden OR public.is_community_manager(auth.uid()))
    ORDER BY c.created_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.add_news_comment(p_news_id BIGINT, p_body TEXT)
RETURNS TABLE (id BIGINT, author_email TEXT, author_name TEXT, body TEXT, created_at TIMESTAMPTZ, can_delete BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(auth.jwt() ->> 'email');
  v_name TEXT;
  v_body TEXT := btrim(COALESCE(p_body, ''));
BEGIN
  IF NOT COALESCE(public._can_use_win_comments(), false) THEN
    RAISE EXCEPTION 'Not allowed.';
  END IF;
  IF char_length(v_body) = 0 THEN
    RAISE EXCEPTION 'Write a comment first.';
  END IF;
  IF char_length(v_body) > 500 THEN
    RAISE EXCEPTION 'Comments can be up to 500 characters.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.cyber_news n WHERE n.id = p_news_id AND NOT n.hidden) THEN
    RAISE EXCEPTION 'That story is no longer up.';
  END IF;
  SELECT NULLIF(btrim(mp.full_name), '') INTO v_name FROM public.member_profiles mp WHERE mp.email = v_email;
  v_name := COALESCE(v_name, split_part(v_email, '@', 1));
  RETURN QUERY
    INSERT INTO public.cyber_news_comments AS c (news_id, author_email, author_name, body)
    VALUES (p_news_id, v_email, v_name, v_body)
    RETURNING c.id, c.author_email, c.author_name, c.body, c.created_at, true;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_news_comment(p_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  DELETE FROM public.cyber_news_comments c
  WHERE c.id = p_id
    AND (c.author_email = lower(auth.jwt() ->> 'email') OR public.is_community_manager(auth.uid()));
  IF NOT FOUND THEN
    RAISE EXCEPTION 'You can only delete your own comments.';
  END IF;
END;
$$;

-- Sets or clears one of the caller's reactions. Takes the wanted state, not
-- a toggle, so a double tap or a retry can't undo itself.
CREATE OR REPLACE FUNCTION public.set_news_reaction(p_news_id BIGINT, p_emoji TEXT, p_on BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(auth.jwt() ->> 'email');
BEGIN
  IF NOT COALESCE(public._can_use_win_comments(), false) THEN
    RAISE EXCEPTION 'Not allowed.';
  END IF;
  IF p_on THEN
    IF NOT EXISTS (SELECT 1 FROM public.cyber_news n WHERE n.id = p_news_id AND NOT n.hidden) THEN
      RAISE EXCEPTION 'That story is no longer up.';
    END IF;
    INSERT INTO public.cyber_news_reactions (news_id, email, emoji) VALUES (p_news_id, v_email, p_emoji) ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.cyber_news_reactions r WHERE r.news_id = p_news_id AND r.email = v_email AND r.emoji = p_emoji;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_news_engagement(BIGINT[]) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_news_comments(BIGINT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.add_news_comment(BIGINT, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.delete_news_comment(BIGINT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_news_reaction(BIGINT, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_news_engagement(BIGINT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_news_comments(BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_news_comment(BIGINT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_news_comment(BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_news_reaction(BIGINT, TEXT, BOOLEAN) TO authenticated;

-- Longer than the 14 days newsFeed.ts reads back, so a pruned story can't
-- come back. Service role only (fetch-cyber-news).
CREATE OR REPLACE FUNCTION public.prune_cyber_news()
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  DELETE FROM public.cyber_news n
  WHERE n.published_at < now() - interval '90 days'
     OR (n.published_at < now() - interval '30 days'
         AND NOT EXISTS (SELECT 1 FROM public.cyber_news_comments c WHERE c.news_id = n.id));
$$;
REVOKE EXECUTE ON FUNCTION public.prune_cyber_news() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_cyber_news() TO service_role;
