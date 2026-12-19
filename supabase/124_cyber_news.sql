-- Hacking Hub Admin Dashboard - Cyber news feed (2026-12-19)
-- Safe to re-run. Headlines and links for the Cyber News tile on the member
-- dashboard, filled every hour by the fetch-cyber-news Edge Function (deploy
-- that first). Only the headline, outlet, time and link are kept; the
-- article stays on the publisher's site. Stories are pruned after 30 days.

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
  IF v_command IS NULL OR v_command NOT LIKE '%/fetch-cyber-news%' THEN
    RAISE EXCEPTION 'cert-pass-email-15min not found, so there is no cron secret to copy';
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'fetch-cyber-news-hourly') THEN
    PERFORM cron.unschedule('fetch-cyber-news-hourly');
  END IF;
  PERFORM cron.schedule('fetch-cyber-news-hourly', '10 * * * *', v_command);
END $$;
