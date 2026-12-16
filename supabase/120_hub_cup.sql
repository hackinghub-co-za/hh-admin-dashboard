-- Hacking Hub Admin Dashboard - The Hub Cup (2026-12-13)
-- Run in the Supabase SQL Editor. Safe to re-run: every statement is idempotent.
--
-- The Hub Cup is a quarterly team capture-the-flag knockout tournament:
-- teams of 2 to 4, a random round 1 draw, one challenge per round played
-- on a fixed Wednesday evening, R6,000 for the champions. Season 1 starts
-- Monday 18 January 2027 (teams lock and the draw happens that day).
--
-- Phase 1: opt-in team building on the Competitions tab. A member opts in
-- one of two ways:
--   * Pick my team: they name a team and invite 1 to 3 other members. They
--     become its captain. Each invitee must accept before they're on it,
--     so nobody is entered without opting in themselves.
--   * Randomise me: they join a pool and are placed in a balanced team
--     (and name it together) before the draw.
-- Every signed-in member can see the teams and how many are in the pool.
-- All writes go through the functions below, which enforce the rules.
--
-- (Replaces the hub_cup_interest table from the first draft of this file.)

DROP FUNCTION IF EXISTS public.get_hub_cup_interest_count();
DROP TABLE IF EXISTS public.hub_cup_interest;

CREATE TABLE IF NOT EXISTS public.hub_cup_teams (
  id BIGSERIAL PRIMARY KEY,
  season TEXT NOT NULL DEFAULT '2027-Q1',
  name TEXT NOT NULL,
  captain_email TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE UNIQUE INDEX IF NOT EXISTS hub_cup_teams_season_name ON public.hub_cup_teams (season, lower(name));

-- One row per member per season: confirmed on a team, invited to a team,
-- or confirmed in the random pool (team_id NULL).
CREATE TABLE IF NOT EXISTS public.hub_cup_entries (
  season TEXT NOT NULL DEFAULT '2027-Q1',
  email TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('team', 'random')),
  team_id BIGINT REFERENCES public.hub_cup_teams(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'invited')),
  invited_by TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (season, email),
  CHECK ((mode = 'team') = (team_id IS NOT NULL))
);

ALTER TABLE public.hub_cup_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hub_cup_entries ENABLE ROW LEVEL SECURITY;
-- No member policies: members read through get_hub_cup_overview() and
-- write through the functions below. Admins and community managers (the
-- admin Hub Cup tab, which replaced Room Logs) can read and fix anything.
DROP POLICY IF EXISTS "admins manage hub cup teams" ON public.hub_cup_teams;
CREATE POLICY "admins manage hub cup teams" ON public.hub_cup_teams
  FOR ALL USING (public.is_admin(auth.uid()) OR public.is_community_manager(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()) OR public.is_community_manager(auth.uid()));
DROP POLICY IF EXISTS "admins manage hub cup entries" ON public.hub_cup_entries;
CREATE POLICY "admins manage hub cup entries" ON public.hub_cup_entries
  FOR ALL USING (public.is_admin(auth.uid()) OR public.is_community_manager(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()) OR public.is_community_manager(auth.uid()));

CREATE OR REPLACE FUNCTION public._hub_cup_season() RETURNS TEXT
LANGUAGE sql IMMUTABLE AS $$ SELECT '2027-Q1'::text $$;

-- The caller's email, checked to be an allowed member.
CREATE OR REPLACE FUNCTION public._hub_cup_me() RETURNS TEXT
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(auth.jwt() ->> 'email');
BEGIN
  IF v_email IS NULL OR NOT public.is_member_allowed(v_email) THEN
    RAISE EXCEPTION 'Only Hacking Hub members can enter the Hub Cup.';
  END IF;
  RETURN v_email;
END;
$$;
REVOKE EXECUTE ON FUNCTION public._hub_cup_me() FROM PUBLIC, anon, authenticated;

-- Pick my team: create a named team, captain = caller, and invite 1-3 members.
CREATE OR REPLACE FUNCTION public.hub_cup_create_team(p_name TEXT, p_teammates TEXT[])
RETURNS BIGINT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_me TEXT := public._hub_cup_me();
  v_season TEXT := public._hub_cup_season();
  v_name TEXT := btrim(regexp_replace(COALESCE(p_name, ''), '\s+', ' ', 'g'));
  v_mates TEXT[];
  v_mate TEXT;
  v_team BIGINT;
BEGIN
  IF length(v_name) < 2 OR length(v_name) > 30 THEN
    RAISE EXCEPTION 'Team names must be 2 to 30 characters.';
  END IF;
  SELECT COALESCE(array_agg(DISTINCT lower(btrim(m))), '{}') INTO v_mates
  FROM unnest(COALESCE(p_teammates, '{}')) m WHERE btrim(m) <> '' AND lower(btrim(m)) <> v_me;
  IF cardinality(v_mates) < 1 OR cardinality(v_mates) > 3 THEN
    RAISE EXCEPTION 'Pick 1 to 3 teammates (teams are 2 to 4 people).';
  END IF;
  IF EXISTS (SELECT 1 FROM public.hub_cup_entries WHERE season = v_season AND email = v_me AND status = 'confirmed') THEN
    RAISE EXCEPTION 'You''re already entered. Leave your current entry first.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.hub_cup_teams WHERE season = v_season AND lower(name) = lower(v_name)) THEN
    RAISE EXCEPTION 'That team name is taken. Pick another.';
  END IF;
  FOREACH v_mate IN ARRAY v_mates LOOP
    IF NOT public.is_member_allowed(v_mate) THEN
      RAISE EXCEPTION '% isn''t an active member.', v_mate;
    END IF;
    IF EXISTS (SELECT 1 FROM public.hub_cup_entries WHERE season = v_season AND email = v_mate) THEN
      RAISE EXCEPTION '% is already entered or invited to another team.', COALESCE((SELECT NULLIF(btrim(full_name), '') FROM public.member_profiles WHERE email = v_mate), v_mate);
    END IF;
  END LOOP;

  -- A pending invite the caller had to someone else's team is replaced.
  DELETE FROM public.hub_cup_entries WHERE season = v_season AND email = v_me;
  INSERT INTO public.hub_cup_teams (season, name, captain_email) VALUES (v_season, v_name, v_me) RETURNING id INTO v_team;
  INSERT INTO public.hub_cup_entries (season, email, mode, team_id, status) VALUES (v_season, v_me, 'team', v_team, 'confirmed');
  INSERT INTO public.hub_cup_entries (season, email, mode, team_id, status, invited_by)
  SELECT v_season, m, 'team', v_team, 'invited', v_me FROM unnest(v_mates) m;
  RETURN v_team;
END;
$$;

-- Captain: invite one more member (team still under 4, counting invites).
CREATE OR REPLACE FUNCTION public.hub_cup_invite(p_email TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_me TEXT := public._hub_cup_me();
  v_season TEXT := public._hub_cup_season();
  v_mate TEXT := lower(btrim(COALESCE(p_email, '')));
  v_team BIGINT;
BEGIN
  SELECT id INTO v_team FROM public.hub_cup_teams WHERE season = v_season AND captain_email = v_me;
  IF v_team IS NULL THEN RAISE EXCEPTION 'Only a team captain can invite.'; END IF;
  IF (SELECT count(*) FROM public.hub_cup_entries WHERE team_id = v_team) >= 4 THEN
    RAISE EXCEPTION 'Teams are at most 4 people, invites included.';
  END IF;
  IF NOT public.is_member_allowed(v_mate) THEN RAISE EXCEPTION 'That isn''t an active member.'; END IF;
  IF EXISTS (SELECT 1 FROM public.hub_cup_entries WHERE season = v_season AND email = v_mate) THEN
    RAISE EXCEPTION 'They''re already entered or invited to another team.';
  END IF;
  INSERT INTO public.hub_cup_entries (season, email, mode, team_id, status, invited_by)
  VALUES (v_season, v_mate, 'team', v_team, 'invited', v_me);
END;
$$;

-- Randomise me: join the pool.
CREATE OR REPLACE FUNCTION public.hub_cup_join_random()
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_me TEXT := public._hub_cup_me();
  v_season TEXT := public._hub_cup_season();
BEGIN
  IF EXISTS (SELECT 1 FROM public.hub_cup_entries WHERE season = v_season AND email = v_me AND status = 'confirmed') THEN
    RAISE EXCEPTION 'You''re already entered. Leave your current entry first.';
  END IF;
  DELETE FROM public.hub_cup_entries WHERE season = v_season AND email = v_me;
  INSERT INTO public.hub_cup_entries (season, email, mode, status) VALUES (v_season, v_me, 'random', 'confirmed');
END;
$$;

-- Accept or decline a team invite.
CREATE OR REPLACE FUNCTION public.hub_cup_respond_invite(p_accept BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_me TEXT := public._hub_cup_me();
  v_season TEXT := public._hub_cup_season();
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.hub_cup_entries WHERE season = v_season AND email = v_me AND status = 'invited') THEN
    RAISE EXCEPTION 'You don''t have a pending invite.';
  END IF;
  IF p_accept THEN
    UPDATE public.hub_cup_entries SET status = 'confirmed' WHERE season = v_season AND email = v_me;
  ELSE
    DELETE FROM public.hub_cup_entries WHERE season = v_season AND email = v_me;
  END IF;
END;
$$;

-- Leave: a captain leaving disbands the team (everyone on it, and every
-- invite, is removed); anyone else just leaves.
CREATE OR REPLACE FUNCTION public.hub_cup_leave()
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_me TEXT := public._hub_cup_me();
  v_season TEXT := public._hub_cup_season();
BEGIN
  DELETE FROM public.hub_cup_teams WHERE season = v_season AND captain_email = v_me;
  DELETE FROM public.hub_cup_entries WHERE season = v_season AND email = v_me;
END;
$$;

-- Everything the teaser shows: every team with its members (names and
-- whether each has accepted), the pool size, and the caller's own entry.
CREATE OR REPLACE FUNCTION public.get_hub_cup_overview()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_me TEXT := public._hub_cup_me();
  v_season TEXT := public._hub_cup_season();
BEGIN
  RETURN jsonb_build_object(
    'teams', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', t.id, 'name', t.name, 'captain', t.captain_email,
        'members', (SELECT jsonb_agg(jsonb_build_object(
            'email', e.email,
            'name', COALESCE(NULLIF(btrim(m.full_name), ''), split_part(e.email, '@', 1)),
            'status', e.status) ORDER BY e.email <> t.captain_email, e.created_at)
          FROM public.hub_cup_entries e LEFT JOIN public.member_profiles m ON m.email = e.email
          WHERE e.team_id = t.id)
      ) ORDER BY t.created_at), '[]'::jsonb)
      FROM public.hub_cup_teams t WHERE t.season = v_season),
    'pool', (SELECT count(*) FROM public.hub_cup_entries WHERE season = v_season AND mode = 'random'),
    'me', (SELECT jsonb_build_object('mode', e.mode, 'status', e.status, 'teamId', e.team_id,
                                     'captain', t.captain_email = v_me, 'teamName', t.name)
           FROM public.hub_cup_entries e LEFT JOIN public.hub_cup_teams t ON t.id = e.team_id
           WHERE e.season = v_season AND e.email = v_me)
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.hub_cup_create_team(TEXT, TEXT[]) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.hub_cup_invite(TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.hub_cup_join_random() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.hub_cup_respond_invite(BOOLEAN) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.hub_cup_leave() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_hub_cup_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hub_cup_create_team(TEXT, TEXT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hub_cup_invite(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hub_cup_join_random() TO authenticated;
GRANT EXECUTE ON FUNCTION public.hub_cup_respond_invite(BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hub_cup_leave() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_hub_cup_overview() TO authenticated;

-- -------------------------------------------------------------------------
-- Invite emails (2026-12-13). hub-cup-invite-email runs every 2 minutes
-- and emails each new invitee once: who invited them, the team, and a
-- link to accept on the Competitions tab. invite_emailed_at records the
-- send so nobody gets the same invite twice.
ALTER TABLE public.hub_cup_entries ADD COLUMN IF NOT EXISTS invite_emailed_at TIMESTAMP WITH TIME ZONE;

-- Service role (the email cron): invites not yet emailed.
CREATE OR REPLACE FUNCTION public.get_hub_cup_invites_to_email()
RETURNS TABLE (season TEXT, email TEXT, invitee_name TEXT, team_name TEXT, captain_name TEXT, teammates TEXT[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT e.season, e.email,
         NULLIF(btrim(mi.full_name), ''),
         t.name,
         COALESCE(NULLIF(btrim(mc.full_name), ''), split_part(t.captain_email, '@', 1)),
         ARRAY(SELECT COALESCE(NULLIF(btrim(m2.full_name), ''), split_part(o.email, '@', 1))
               FROM public.hub_cup_entries o LEFT JOIN public.member_profiles m2 ON m2.email = o.email
               WHERE o.team_id = t.id AND o.email <> e.email ORDER BY o.created_at)
  FROM public.hub_cup_entries e
  JOIN public.hub_cup_teams t ON t.id = e.team_id
  LEFT JOIN public.member_profiles mi ON mi.email = e.email
  LEFT JOIN public.member_profiles mc ON mc.email = t.captain_email
  WHERE e.status = 'invited' AND e.invite_emailed_at IS NULL
  ORDER BY e.created_at
  LIMIT 25;
$$;
REVOKE EXECUTE ON FUNCTION public.get_hub_cup_invites_to_email() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_hub_cup_invites_to_email() TO service_role;

-- Every 2 minutes. Built from the already-scheduled overdue-1on1-digest-daily
-- job with only the function name swapped, so the cron secret is never
-- pasted here (same trick as 118_job_placement_email.sql).
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
DO $$
DECLARE
  v_template TEXT;
BEGIN
  SELECT command INTO v_template FROM cron.job WHERE jobname = 'overdue-1on1-digest-daily';
  IF v_template IS NULL OR position('/functions/v1/overdue-1on1-digest' in v_template) = 0 THEN
    RAISE EXCEPTION 'overdue-1on1-digest-daily cron job not found (or its URL changed) - schedule 072 first, or write this job by hand.';
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'hub-cup-invite-email-2min') THEN
    PERFORM cron.unschedule('hub-cup-invite-email-2min');
  END IF;
  PERFORM cron.schedule(
    'hub-cup-invite-email-2min',
    '*/2 * * * *',
    replace(v_template, '/functions/v1/overdue-1on1-digest', '/functions/v1/hub-cup-invite-email')
  );
END $$;

-- -------------------------------------------------------------------------
-- Admin: put the random pool into teams (2026-12-16). Shuffles everyone in
-- the pool and splits them into as few teams as possible of 2 to 4, sizes
-- as even as can be (5 -> 3+2, 6 -> 3+3, 9 -> 3+3+3). Teams are named
-- "Random Team 1", "Random Team 2", ... (renamable by an admin later) and
-- the first member drawn is captain. A pool of one stays put. Returns the
-- number of teams made. Run from the Hub Cup tab before the draw.
CREATE OR REPLACE FUNCTION public.hub_cup_form_pool_teams()
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_season TEXT := public._hub_cup_season();
  v_pool TEXT[];
  v_n INT;
  v_teams INT;
  v_size INT;
  v_start INT := 1;
  v_team_id BIGINT;
  v_num INT;
  i INT;
BEGIN
  IF auth.role() = 'authenticated' AND NOT (public.is_admin(auth.uid()) OR public.is_community_manager(auth.uid())) THEN
    RAISE EXCEPTION 'Only staff can form teams.';
  END IF;
  SELECT array_agg(email ORDER BY random()) INTO v_pool
  FROM public.hub_cup_entries WHERE season = v_season AND mode = 'random';
  v_n := COALESCE(array_length(v_pool, 1), 0);
  IF v_n < 2 THEN RETURN 0; END IF;
  v_teams := ceil(v_n / 4.0)::int;
  SELECT COALESCE(max((regexp_match(name, '^Random Team (\d+)$'))[1]::int), 0) INTO v_num
  FROM public.hub_cup_teams WHERE season = v_season;
  FOR i IN 1..v_teams LOOP
    -- spread the remainder over the first teams
    v_size := v_n / v_teams + CASE WHEN i <= v_n % v_teams THEN 1 ELSE 0 END;
    v_num := v_num + 1;
    INSERT INTO public.hub_cup_teams (season, name, captain_email)
    VALUES (v_season, 'Random Team ' || v_num, v_pool[v_start]) RETURNING id INTO v_team_id;
    UPDATE public.hub_cup_entries SET mode = 'team', team_id = v_team_id, status = 'confirmed'
    WHERE season = v_season AND email = ANY (v_pool[v_start:v_start + v_size - 1]);
    v_start := v_start + v_size;
  END LOOP;
  RETURN v_teams;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.hub_cup_form_pool_teams() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hub_cup_form_pool_teams() TO authenticated;
