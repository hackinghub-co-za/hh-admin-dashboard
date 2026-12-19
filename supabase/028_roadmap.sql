-- Hacking Hub Admin Dashboard - Role-Specific Roadmap Checklists
-- Run this in the Supabase SQL Editor after 002-027 have already been applied.
-- Safe to re-run: every statement is idempotent.
--
-- Replaces the hardcoded, blurred "My Roadmap" dashboard tile with a real,
-- coach-curated checklist per member. Each member is assigned a track
-- (roadmap_track on member_profiles - SOC, Offensive Security, Cloud
-- Security, DevSecOps) and a set of roadmap_items, grouped into a "Core
-- Foundations" phase and a "Specialization" phase, further grouped by a
-- free-text category (e.g. "Certifications", "Networking", "Red Teaming").
--
-- Admins fully author the checklist (title, phase, category, ordering) - a
-- member can mark their own items done/not done and self-report progress
-- (detail) and a due_date on them, but never touch the plan itself (title,
-- phase, category, or anyone else's row). A member's row-level UPDATE policy
-- can't express "these columns only" - authenticated already has full table
-- privileges by Supabase's own default, same as every other table in this
-- project, so a plain RLS UPDATE policy here would let a member rewrite
-- their own title/phase/category too, not just completed/detail/due_date.
-- Instead both writes go through SECURITY DEFINER functions below
-- (toggle_my_roadmap_item, update_my_roadmap_item_progress), the same
-- explicit-ownership-check pattern already used for rsvp_for_event() and
-- submit_exit_feedback() - each only ever touches its own specific columns,
-- no matter what a client sends.
--
-- member_profiles.specialty (a member's self-described "about me" badge,
-- SPECIALTIES in src/lib/memberOptions.js) is kept in the same vocabulary as
-- roadmap_track below, so assigning one always matches the other - it used
-- to diverge (Red Team/Blue Team there vs Offensive Security/SOC here). Any
-- already-stored 'Red Team'/'Blue Team' rows are renamed below so no
-- existing member's profile silently shows a value that's no longer a valid
-- dropdown option.

ALTER TABLE public.member_profiles
  ADD COLUMN IF NOT EXISTS roadmap_track TEXT;

UPDATE public.member_profiles SET specialty = 'Cybersecurity Analyst' WHERE specialty = 'Red Team';
UPDATE public.member_profiles SET specialty = 'SOC' WHERE specialty = 'Blue Team';

CREATE TABLE IF NOT EXISTS public.roadmap_items (
  id BIGSERIAL PRIMARY KEY,
  member_email TEXT NOT NULL,
  phase TEXT NOT NULL CHECK (phase IN ('Core Foundations', 'Specialization', 'Projects', 'Advanced')),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT,
  due_date DATE,
  completed BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Adds due_date to a database where this table already existed - the inline
-- column above only takes effect on a fresh CREATE TABLE.
ALTER TABLE public.roadmap_items ADD COLUMN IF NOT EXISTS due_date DATE;

-- When an item was actually completed - distinct from updated_at, which
-- moves on ANY edit (progress notes, due date, proof link). Before this,
-- "completed this month" (Monthly Recap) and the My Journey timeline dated
-- completions by updated_at, so editing an old item's progress made it
-- look newly completed. NULL whenever completed is false.
ALTER TABLE public.roadmap_items ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP WITH TIME ZONE;

-- Stamped by a trigger rather than in each write path, since completion is
-- written from several places (toggle_my_roadmap_item, project review
-- approval, admin edits/inserts) and any one of them forgetting would
-- silently leave a completed item with no date.
CREATE OR REPLACE FUNCTION public._stamp_roadmap_item_completed_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.completed AND (TG_OP = 'INSERT' OR NOT OLD.completed) THEN
    NEW.completed_at := timezone('utc'::text, now());
  ELSIF NOT NEW.completed THEN
    NEW.completed_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stamp_roadmap_item_completed_at ON public.roadmap_items;
CREATE TRIGGER trg_stamp_roadmap_item_completed_at
  BEFORE INSERT OR UPDATE OF completed ON public.roadmap_items
  FOR EACH ROW EXECUTE FUNCTION public._stamp_roadmap_item_completed_at();

-- Backfill: items already completed before this column existed get their
-- updated_at - the closest real timestamp there is for them. Only touches
-- rows still missing a value, so re-running is a no-op.
UPDATE public.roadmap_items
SET completed_at = updated_at
WHERE completed AND completed_at IS NULL;

-- Widens the phase CHECK for a database where this table already existed
-- before 'Projects' was added (2026-09) - the inline CHECK above only takes
-- effect on a fresh CREATE TABLE, same reasoning as 026_resources.sql's
-- category-widening ALTER. Without this, every real (non-mock) "Add
-- Standard Projects" insert from the admin Roadmaps tab would fail outright
-- with a constraint violation - PROJECT_CATALOGS/ROADMAP_PHASES in
-- src/lib/memberOptions.js already assume 'Projects' is a valid phase.
--
-- Widened again (2026-09) to add 'Advanced' - the Tier 1 -> Tier 2/senior
-- phase for members already working the job (ADVANCED_CATALOGS in
-- memberOptions.js, SOC only for now), unlocked once a member's own
-- track's Projects checklist is fully done (ADVANCED_UNLOCK_PERCENT).
ALTER TABLE public.roadmap_items DROP CONSTRAINT IF EXISTS roadmap_items_phase_check;
ALTER TABLE public.roadmap_items ADD CONSTRAINT roadmap_items_phase_check
  CHECK (phase IN ('Core Foundations', 'Specialization', 'Projects', 'Advanced'));

-- Proof-of-work fields for the Projects phase specifically (unused/NULL for
-- Core Foundations and Specialization items, which stay pure self-toggle).
-- Unlike a cert, a Project has no external body that can confirm a member
-- actually did it, so it needs its own review step - same Pending ->
-- Approved/Rejected trust model as daily_room_logs
-- (031_daily_room_logs.sql), just with a proof link instead of a WhatsApp-
-- photo checkbox. `completed` only ever flips to true on admin approval
-- (see review_project_submission() below) - a member submitting proof does
-- NOT mark their own item done.
ALTER TABLE public.roadmap_items ADD COLUMN IF NOT EXISTS proof_url TEXT;
ALTER TABLE public.roadmap_items ADD COLUMN IF NOT EXISTS review_status TEXT NOT NULL DEFAULT 'Not Submitted';
ALTER TABLE public.roadmap_items DROP CONSTRAINT IF EXISTS roadmap_items_review_status_check;
ALTER TABLE public.roadmap_items ADD CONSTRAINT roadmap_items_review_status_check
  CHECK (review_status IN ('Not Submitted', 'Pending', 'Approved', 'Rejected'));
ALTER TABLE public.roadmap_items ADD COLUMN IF NOT EXISTS review_note TEXT;
ALTER TABLE public.roadmap_items ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.roadmap_items ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.roadmap_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "members read own roadmap" ON public.roadmap_items;
CREATE POLICY "members read own roadmap"
  ON public.roadmap_items FOR SELECT
  TO authenticated
  USING (
    member_email = lower(auth.jwt() ->> 'email')
    AND public.is_member_allowed(auth.jwt() ->> 'email')
  );

-- No member INSERT/UPDATE/DELETE policy - the plan is admin-authored only.
-- Members mark items done via toggle_my_roadmap_item() below, not a direct
-- table write.
DROP POLICY IF EXISTS "admins manage roadmap" ON public.roadmap_items;
CREATE POLICY "admins manage roadmap"
  ON public.roadmap_items FOR ALL
  USING (public.is_admin(auth.uid()));

-- Lets a member flip completion on exactly one of their own items - never
-- the title, detail, phase, or anyone else's row, regardless of what a
-- crafted request tries to pass.
-- Re-defined 2026-09 (Projects phase) to refuse self-toggling a Projects
-- item's completion - never trust the client on this one, since the
-- Projects UI itself won't call this for that phase, but nothing server-
-- side previously stopped a direct RPC call (or an old cached client) from
-- doing it anyway. A Project's `completed` may only ever be set by an
-- admin's review_project_submission() approval below.
CREATE OR REPLACE FUNCTION public.toggle_my_roadmap_item(p_item_id BIGINT, p_completed BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_phase TEXT;
BEGIN
  SELECT phase INTO v_phase FROM public.roadmap_items
  WHERE id = p_item_id AND member_email = lower(auth.jwt() ->> 'email');

  IF v_phase = 'Projects' THEN
    RAISE EXCEPTION 'Projects are marked done by an admin, after you submit proof - see submit_my_project_proof().';
  END IF;

  UPDATE public.roadmap_items
  SET completed = p_completed, updated_at = timezone('utc'::text, now())
  WHERE id = p_item_id AND member_email = lower(auth.jwt() ->> 'email');
END;
$$;
GRANT EXECUTE ON FUNCTION public.toggle_my_roadmap_item(BIGINT, BOOLEAN) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.toggle_my_roadmap_item(BIGINT, BOOLEAN) FROM PUBLIC, anon;

-- Same pattern as toggle_my_roadmap_item() above, widened to also let a
-- member self-report how far along one of their own items is (a number or
-- percentage, e.g. "3/6" or "45%" - reuses the existing `detail` column
-- rather than adding a second free-text field for the same idea) and set its
-- due date. Still never touches title/phase/category/completed, and still
-- only ever the caller's own row.
CREATE OR REPLACE FUNCTION public.update_my_roadmap_item_progress(p_item_id BIGINT, p_detail TEXT, p_due_date DATE)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.roadmap_items
  SET detail = p_detail, due_date = p_due_date, updated_at = timezone('utc'::text, now())
  WHERE id = p_item_id AND member_email = lower(auth.jwt() ->> 'email');
END;
$$;
GRANT EXECUTE ON FUNCTION public.update_my_roadmap_item_progress(BIGINT, TEXT, DATE) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.update_my_roadmap_item_progress(BIGINT, TEXT, DATE) FROM PUBLIC, anon;

-- Submits proof for one of the caller's own Projects items - a GitHub repo
-- with a write-up and screenshots, a Google Drive link, or any other URL.
-- Deliberately does NOT set completed - unlike a real certification, a
-- Project has no external body that can confirm it actually happened, so
-- completion only ever flips on admin approval (review_project_submission()
-- below), same trust boundary as daily_room_logs. Re-submitting while
-- Pending or after a Rejected note just resets the clock; the previous
-- proof_url is simply overwritten, not versioned.
CREATE OR REPLACE FUNCTION public.submit_my_project_proof(p_item_id BIGINT, p_proof_url TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(auth.jwt() ->> 'email');
  v_phase TEXT;
BEGIN
  IF p_proof_url IS NULL OR trim(p_proof_url) = '' OR p_proof_url !~* '^https?://' THEN
    RAISE EXCEPTION 'Add a real link (GitHub, Google Drive, or any URL) starting with http:// or https://.';
  END IF;

  SELECT phase INTO v_phase FROM public.roadmap_items
  WHERE id = p_item_id AND member_email = v_email;

  IF v_phase IS NULL THEN
    RAISE EXCEPTION 'Item not found.';
  END IF;
  IF v_phase != 'Projects' THEN
    RAISE EXCEPTION 'Proof submission only applies to Projects items.';
  END IF;

  UPDATE public.roadmap_items
  SET proof_url = trim(p_proof_url),
      review_status = 'Pending',
      submitted_at = timezone('utc'::text, now()),
      review_note = NULL,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_item_id AND member_email = v_email;
END;
$$;
GRANT EXECUTE ON FUNCTION public.submit_my_project_proof(BIGINT, TEXT) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.submit_my_project_proof(BIGINT, TEXT) FROM PUBLIC, anon;

-- Admin review of a Project proof submission - same Approved/Rejected
-- pattern as review_daily_room_log() in 031_daily_room_logs.sql. Approving
-- is the only way a Projects item's `completed` ever becomes true; a
-- rejection leaves proof_url in place (so the admin's note has something
-- concrete to react to) but resets review_status to 'Rejected' so the
-- member sees it needs another look, and can resubmit via
-- submit_my_project_proof() above to set it back to 'Pending'.
CREATE OR REPLACE FUNCTION public.review_project_submission(p_item_id BIGINT, p_approved BOOLEAN, p_note TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_member_email TEXT;
  v_phase TEXT;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only admins can review Project submissions.';
  END IF;

  SELECT member_email, phase INTO v_member_email, v_phase
  FROM public.roadmap_items WHERE id = p_item_id;

  IF v_member_email IS NULL THEN
    RAISE EXCEPTION 'Item not found.';
  END IF;
  IF v_phase != 'Projects' THEN
    RAISE EXCEPTION 'This item is not a Projects submission.';
  END IF;

  UPDATE public.roadmap_items
  SET review_status = CASE WHEN p_approved THEN 'Approved' ELSE 'Rejected' END,
      completed = p_approved,
      review_note = p_note,
      reviewed_at = timezone('utc'::text, now()),
      updated_at = timezone('utc'::text, now())
  WHERE id = p_item_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.review_project_submission(BIGINT, BOOLEAN, TEXT) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.review_project_submission(BIGINT, BOOLEAN, TEXT) FROM PUBLIC, anon;

-- member_profiles has no member-facing SELECT policy at all (see
-- 010_member_directory.sql's get_member_directory() for why - the table
-- holds money_owed, phone, offboarding notes, etc. that a member should
-- never read even about themselves via a broad policy). This is the same
-- narrow-exposure pattern as has_completed_onboarding(): one column, one
-- row, the caller's own.
CREATE OR REPLACE FUNCTION public.get_my_roadmap_track()
RETURNS TEXT
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE
AS $$
  SELECT roadmap_track FROM public.member_profiles WHERE email = lower(auth.jwt() ->> 'email');
$$;
GRANT EXECUTE ON FUNCTION public.get_my_roadmap_track() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.get_my_roadmap_track() FROM PUBLIC, anon;

-- =========================================================================
-- "GONE QUIET" EMAIL REMINDER (Feature C of the roadmap accountability
-- plan) - reaches a member who's stopped opening the portal entirely, which
-- the in-app banner above structurally can't do. Sent by
-- supabase/functions/roadmap-reminder-email, triggered daily by pg_cron
-- (see 047_roadmap_reminder_cron.sql).
-- =========================================================================

-- sent_at now just gates against sending more than once on the same
-- calendar day (the checkpoint logic below already decides *which* days
-- qualify) - not a fixed N-day cooldown like the first version of this
-- feature had. disengagement_alert_sent_at is the same idea for the
-- separate admin-facing alert. opted_out is a one-click, no-login-required
-- unsubscribe.
ALTER TABLE public.member_profiles
  ADD COLUMN IF NOT EXISTS roadmap_reminder_sent_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS roadmap_reminder_opted_out BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS roadmap_disengagement_alert_sent_at TIMESTAMP WITH TIME ZONE;

-- Anonymous, no-token unsubscribe - has to work from a cold click in an
-- email client with no Supabase session at all, unlike every other write in
-- this project.
--
-- SECURITY: this used to skip the ownership-token dance on the reasoning
-- that unsubscribing a member you don't own was low-stakes. That undersold
-- it - profiles.email is publicly readable (schema.sql's "Allow public
-- read-access to profile metadata"), so this was actually a no-auth way for
-- anyone to mass-mute every member's roadmap accountability nudges at once,
-- not a one-off annoyance. Ownership is now proven one layer up:
-- roadmap-reminder-unsubscribe (the edge function) verifies an HMAC token
-- over the email (unsubscribeToken.ts) before ever calling this RPC via the
-- service role, so this function itself is service-role-only now, like
-- every other internal-only function here.
CREATE OR REPLACE FUNCTION public.unsubscribe_from_roadmap_reminders(p_email TEXT)
RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  UPDATE public.member_profiles
  SET roadmap_reminder_opted_out = true
  WHERE email = lower(p_email);
$$;
REVOKE EXECUTE ON FUNCTION public.unsubscribe_from_roadmap_reminders(TEXT) FROM PUBLIC, anon, authenticated;

-- Everything the reminder function needs to decide who to email, computed
-- server-side rather than joined client-side in Deno - much cheaper than
-- fetching every member_profiles row plus every roadmap_items row and
-- joining them in JS for what's really a single aggregate query. Callable by
-- the service role (the edge function; bypasses this check entirely, same
-- as every other SECURITY DEFINER function in this project once called via
-- the service-role client) or by an admin - never by an ordinary member,
-- since this reveals exactly who's struggling.
--
-- Cadence (founder-specified, 2026-08):
--   - A member in their first 30 days ("newcomer" - manual_start_date or
--     onboarded_at, whichever's on file, within the last 30 days) gets
--     checked every 3 days: day 3, 6, 9, ... up to day 30. New members lose
--     momentum fast, so this checks in far more often than the standard
--     cadence below.
--   - Everyone else gets exactly 4 touches: day 7, 14, 21, and 30.
--   - Both are exact-day matches, not "at least N days" - since
--     days_since_touch increments by exactly 1 per day and this runs once
--     daily (047_roadmap_reminder_cron.sql), each checkpoint fires on
--     exactly one calendar day, which is what naturally makes this
--     idempotent without needing to remember "which checkpoint was this
--     already sent for". roadmap_reminder_sent_at only needs to block a
--     second send on that same day (e.g. the cron firing twice by
--     accident), not track cadence itself.
--   - needs_disengagement_alert flags day 21 of inactivity specifically,
--     for both populations - the point in either cadence where "just
--     remind them" stops being enough and a human should know. Unchanged
--     below - still keyed off days_since_touch, not the newcomer send
--     cadence, since it's about genuine inactivity, not a calendar date.
--
-- Widened 2026-09 (the "Gemma Check-Ins" pitch) so a newcomer's cadence is
-- no longer purely reactive: today, an actively-engaged newcomer who
-- touches their roadmap daily never triggers day 3/6/9...30 at all, since
-- those checkpoints were measured from days_since_touch (time since their
-- LAST roadmap edit), which keeps resetting. Newcomers now hit those same
-- checkpoints on a fixed calendar cadence from their join date instead -
-- days_since_touch is still computed and returned (is_on_track below reads
-- it) but no longer gates *whether* a newcomer gets emailed, only *what*
-- Gemma writes once she does. Everyone past their first 30 days is
-- completely unchanged - still purely reactive, day 7/14/21/30 of genuine
-- inactivity, nothing else.
--
-- The join below is now LEFT, not INNER - a brand new member with zero
-- roadmap_items yet (no coach setup, or assign_my_core_foundations() hasn't
-- fired because onboarding isn't finished) used to be invisible to this
-- function entirely; now they're included with days_since_touch NULL, and
-- is_on_track treats NULL as "on track" (nothing to nudge them about yet),
-- so day 3 still reaches them with a welcome-flavored tip rather than a
-- confusing "you've gone quiet" message about a roadmap that doesn't exist.
--
-- DROP first, not just CREATE OR REPLACE - the return row type changed
-- (is_on_track and days_since_joined added), and Postgres refuses to
-- CREATE OR REPLACE a function whose OUT-parameter row shape differs from
-- what's already there.
DROP FUNCTION IF EXISTS public.get_stale_roadmap_members_for_reminder();
CREATE OR REPLACE FUNCTION public.get_stale_roadmap_members_for_reminder()
RETURNS TABLE (
  email TEXT,
  full_name TEXT,
  job_readiness TEXT,
  days_since_touch INT,
  is_newcomer BOOLEAN,
  is_on_track BOOLEAN,
  days_since_joined INT,
  needs_disengagement_alert BOOLEAN
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only admins can view this.';
  END IF;

  RETURN QUERY
  WITH touches AS (
    SELECT
      mp.email,
      mp.full_name,
      mp.job_readiness,
      EXTRACT(DAY FROM (timezone('utc'::text, now()) - MAX(ri.updated_at)))::INT AS days_since_touch,
      (
        COALESCE(mp.manual_start_date, mp.onboarded_at::date) IS NOT NULL
        AND COALESCE(mp.manual_start_date, mp.onboarded_at::date) > (timezone('utc'::text, now())::date - 30)
      ) AS is_newcomer,
      (timezone('utc'::text, now())::date - COALESCE(mp.manual_start_date, mp.onboarded_at::date))::INT AS days_since_joined,
      mp.roadmap_reminder_sent_at,
      mp.roadmap_disengagement_alert_sent_at
    FROM public.member_profiles mp
    LEFT JOIN public.roadmap_items ri ON ri.member_email = mp.email
    WHERE mp.status IN ('Active', 'Active (Permanent)')
      AND mp.roadmap_reminder_opted_out = false
    GROUP BY mp.email, mp.full_name, mp.job_readiness, mp.manual_start_date, mp.onboarded_at,
      mp.roadmap_reminder_sent_at, mp.roadmap_disengagement_alert_sent_at
  )
  SELECT
    t.email,
    t.full_name,
    t.job_readiness,
    t.days_since_touch,
    t.is_newcomer,
    (t.days_since_touch IS NULL OR t.days_since_touch <= 2) AS is_on_track,
    t.days_since_joined,
    (
      t.days_since_touch = 21
      AND (t.roadmap_disengagement_alert_sent_at IS NULL OR t.roadmap_disengagement_alert_sent_at::date < timezone('utc'::text, now())::date)
    ) AS needs_disengagement_alert
  FROM touches t
  WHERE (t.roadmap_reminder_sent_at IS NULL OR t.roadmap_reminder_sent_at::date < timezone('utc'::text, now())::date)
    AND (
      (t.is_newcomer AND t.days_since_joined > 0 AND t.days_since_joined <= 30 AND t.days_since_joined % 3 = 0)
      OR (NOT t.is_newcomer AND t.days_since_touch > 0 AND t.days_since_touch <= 30 AND t.days_since_touch IN (7, 14, 21, 30))
    );
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_stale_roadmap_members_for_reminder() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.get_stale_roadmap_members_for_reminder() FROM PUBLIC, anon;
DROP FUNCTION IF EXISTS public.get_stale_roadmap_members_for_reminder(INT);

-- Records that a reminder actually went out - same admin-or-service-role
-- gate as above, so an ordinary member can't suppress another member's
-- reminders without going through the real unsubscribe path.
CREATE OR REPLACE FUNCTION public.mark_roadmap_reminder_sent(p_email TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only admins can do this.';
  END IF;

  UPDATE public.member_profiles
  SET roadmap_reminder_sent_at = timezone('utc'::text, now())
  WHERE email = lower(p_email);
END;
$$;
GRANT EXECUTE ON FUNCTION public.mark_roadmap_reminder_sent(TEXT) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.mark_roadmap_reminder_sent(TEXT) FROM PUBLIC, anon;

-- Records that the 21-day disengagement alert went out to the founder -
-- same shape and same reasoning as mark_roadmap_reminder_sent above, just
-- for the separate admin-facing alert instead of the member-facing email.
CREATE OR REPLACE FUNCTION public.mark_roadmap_disengagement_alert_sent(p_email TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only admins can do this.';
  END IF;

  UPDATE public.member_profiles
  SET roadmap_disengagement_alert_sent_at = timezone('utc'::text, now())
  WHERE email = lower(p_email);
END;
$$;
GRANT EXECUTE ON FUNCTION public.mark_roadmap_disengagement_alert_sent(TEXT) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.mark_roadmap_disengagement_alert_sent(TEXT) FROM PUBLIC, anon;

-- =========================================================================
-- AUTO-ASSIGN CORE FOUNDATIONS (2026-09) - depends on
-- member_onboarding_steps, so run this section after 006_onboarding.sql.
-- =========================================================================
-- Today the standard 8-item Core Foundations Certifications catalog
-- (CORE_FOUNDATIONS_CATALOG in src/lib/memberOptions.js) only ever lands on
-- a member's roadmap because an admin happens to visit their Roadmap tab
-- and click "Add Standard Foundations" (handleAddStandardFoundations in
-- AdminDashboard.jsx) - an easy step to forget for any one member, and one
-- that gates their whole Core Foundations phase on someone else
-- remembering to click a button. This makes the same catalog assignment
-- automatic the moment a member finishes the "Getting Started" checklist
-- themselves (member_onboarding_steps, see 006_onboarding.sql) - no admin
-- action required, and never overwrites anything an admin already set up
-- by hand.
--
-- Two parts: assign_my_core_foundations() below is the ongoing mechanism,
-- called from the member portal (src/views/Member/MemberPortal.jsx) the
-- moment onboardingComplete flips true. The backfill after it catches every
-- member who already finished onboarding before this section existed, so
-- it applies retroactively too, not just to completions from today onward.

CREATE OR REPLACE FUNCTION public.assign_my_core_foundations()
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(auth.jwt() ->> 'email');
  v_completed_steps INT;
  v_next_sort INT;
  v_inserted INT;
BEGIN
  SELECT count(*) INTO v_completed_steps
  FROM public.member_onboarding_steps
  WHERE member_email = v_email;

  -- 6 is the fixed size of the Getting Started checklist - the step_key
  -- CHECK constraint in 006_onboarding.sql and ONBOARDING_STEPS in
  -- src/lib/onboardingData.js both enumerate the same 6 keys. Re-checked
  -- here rather than trusted from the client, same as every other
  -- completion-gated write in this project - not done yet just means a
  -- harmless no-op, so this is always safe to call early.
  IF v_completed_steps < 6 THEN
    RETURN 0;
  END IF;

  SELECT COALESCE(MAX(sort_order), 0) INTO v_next_sort
  FROM public.roadmap_items
  WHERE member_email = v_email;

  -- The standard 7-item Core Foundations Certifications catalog (the CISCO
  -- Junior Cyber Pathway was retired from it 2026-10-14, see
  -- 102_core_pathway.sql; it stays available under Resources) - must be
  -- kept in sync with CORE_FOUNDATIONS_CATALOG in src/lib/memberOptions.js,
  -- the same list the admin-side "Add Standard Foundations" quick-fill
  -- draws from. Only whichever titles this member doesn't already have
  -- under Core Foundations / Certifications get inserted, so this is safe
  -- to call again for a member an admin already partly set up by hand, or
  -- a second time for a member who already has all 7 (0 rows inserted
  -- either way).
  INSERT INTO public.roadmap_items (member_email, phase, category, title, detail, sort_order)
  SELECT v_email, 'Core Foundations', 'Certifications', c.title, NULLIF(c.detail, ''),
         v_next_sort + (c.ord * 10)
  FROM (VALUES
    ('Immersive Labs', '20 collections', 2),
    ('TryHackMe Pre-Security', '', 3),
    ('TryHackMe Cyber 101', '', 4),
    ('AZ-900', '', 5),
    ('Introduction to AI Security', 'Free course', 6),
    ('SC-900', '', 7),
    ('CompTIA Security+', '', 8)
  ) AS c(title, detail, ord)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.roadmap_items ri
    WHERE ri.member_email = v_email
      AND ri.phase = 'Core Foundations'
      AND ri.category = 'Certifications'
      AND (ri.title = c.title
           -- AI-901 fills this slot for members who had started it (102).
           OR (c.title = 'Introduction to AI Security' AND ri.title = 'AI-901'))
  );

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted;
END;
$$;

GRANT EXECUTE ON FUNCTION public.assign_my_core_foundations() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.assign_my_core_foundations() FROM PUBLIC, anon;

-- One-time backfill - existing members who finished onboarding before this
-- section ran. assign_my_core_foundations() above is scoped to the
-- caller's own JWT (auth.jwt()), which doesn't exist in this migration
-- context, so this repeats the same catalog/eligibility logic directly
-- against every qualifying member's row instead of calling the function.
-- Excludes 'Left' members - the same boundary is_member_allowed() already
-- draws for portal access, so nothing new gets added to a closed-out
-- member's record they can no longer sign in to see. Safe to re-run: the
-- same NOT EXISTS guard applies per member per title.
INSERT INTO public.roadmap_items (member_email, phase, category, title, detail, sort_order)
SELECT qualifying.member_email, 'Core Foundations', 'Certifications', c.title, NULLIF(c.detail, ''),
       qualifying.next_sort + (c.ord * 10)
FROM (
  SELECT mos.member_email, COALESCE(MAX(ri.sort_order), 0) AS next_sort
  FROM public.member_onboarding_steps mos
  JOIN public.member_profiles mp ON mp.email = mos.member_email AND mp.status != 'Left'
  LEFT JOIN public.roadmap_items ri ON ri.member_email = mos.member_email
  GROUP BY mos.member_email
  HAVING count(*) >= 6
) AS qualifying
CROSS JOIN (VALUES
  ('Immersive Labs', '20 collections', 2),
  ('TryHackMe Pre-Security', '', 3),
  ('TryHackMe Cyber 101', '', 4),
  ('AZ-900', '', 5),
  ('Introduction to AI Security', 'Free course', 6),
  ('SC-900', '', 7),
  ('CompTIA Security+', '', 8)
) AS c(title, detail, ord)
WHERE NOT EXISTS (
  SELECT 1 FROM public.roadmap_items ri2
  WHERE ri2.member_email = qualifying.member_email
    AND ri2.phase = 'Core Foundations'
    AND ri2.category = 'Certifications'
    AND (ri2.title = c.title
         -- AI-901 fills this slot for members who had started it (102).
         OR (c.title = 'Introduction to AI Security' AND ri2.title = 'AI-901'))
);

-- =========================================================================
-- LINKEDIN PLAYBOOK GATED BEHIND SPECIALIZATION (2026-09) - "Post once a
-- week" should only come into play once a member's Specialization phase is
-- actually visible to them (SPECIALIZATION_UNLOCK_MIN Core Foundations
-- certs done + roadmap_foundations_approved_at set - see
-- MemberPortal.jsx's specializationUnlocked). Before this, the item was
-- freehand-typed by a coach into whatever phase they picked - there's no
-- seed catalog for it like Core Foundations/Specialization/Projects have -
-- and habitually landed in Core Foundations, live from day one for members
-- who haven't even been assigned a track yet, defaulting the weekly post
-- preview to generic SOC content (linkedInPlaybookData.js's
-- resolveDomain() fallback).
--
-- Enforced with a trigger rather than only a one-time backfill, since
-- there's no seed catalog to fix at the source - every future addition is
-- an admin freehand-typing this exact title into the Add Checklist Item
-- form (AdminDashboard.jsx), which defaults its Phase dropdown to Core
-- Foundations. A trigger means this invariant holds regardless of what
-- that form defaults to, now or after any future change to it.
-- =========================================================================

CREATE OR REPLACE FUNCTION public.enforce_linkedin_post_item_phase()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.title = 'Post once a week' THEN
    NEW.phase := 'Specialization';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_linkedin_post_item_phase ON public.roadmap_items;
CREATE TRIGGER trg_enforce_linkedin_post_item_phase
  BEFORE INSERT OR UPDATE ON public.roadmap_items
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_linkedin_post_item_phase();

-- One-time backfill for every row that already exists under the old
-- Core Foundations placement - the trigger above only governs writes from
-- here on, this catches what's already sitting in the table. Its title
-- isn't in any track's SPECIALIZATION_CATALOGS (memberOptions.js), so this
-- re-sort doesn't change anyone's Specialization completion percentage or
-- move Projects any closer to unlocking.
UPDATE public.roadmap_items
SET phase = 'Specialization'
WHERE title = 'Post once a week' AND phase != 'Specialization';

-- REVISION (2026-09-13): CISCO Cybersecurity Defense Analyst was added to
-- SPECIALIZATION_CATALOGS.SOC (memberOptions.js) the same day the 2026.09.13
-- CHANGELOG/release notes explicitly promised it would land "including a
-- backfill onto every existing SOC-track member's roadmap" - adding an
-- entry to that catalog alone only quick-fills a member's roadmap_items when
-- an admin manually clicks "Add Standard Specialization" for them one at a
-- time, so that manual backfill is in fact what happened live (confirmed:
-- every already-assigned SOC member already has this exact title in their
-- roadmap_items today) - but nothing in this migration file captured it, so
-- a fresh install rebuilt from these migrations alone would silently miss
-- it. This is that backfill, written down so it survives a rebuild: every
-- member on the SOC track who already has at least one SOC Specialization
-- item (i.e. already had the catalog assigned) and doesn't already have
-- this exact title gets it added, one sort_order after their current
-- highest, same shape as the admin quick-fill button uses. Guarded by
-- NOT EXISTS, so this is a no-op against the live database today. A
-- brand-new SOC member with no Specialization items yet still only gets
-- the catalog via the normal "Add Standard Specialization" flow, unaffected
-- by this one-time backfill.
INSERT INTO public.roadmap_items (member_email, phase, category, title, detail, sort_order)
SELECT
  mp.email,
  'Specialization',
  'SOC',
  'CISCO Cybersecurity Defense Analyst',
  '',
  COALESCE((SELECT MAX(ri.sort_order) FROM public.roadmap_items ri WHERE ri.member_email = mp.email), 0) + 10
FROM public.member_profiles mp
WHERE mp.roadmap_track = 'SOC'
  AND EXISTS (
    SELECT 1 FROM public.roadmap_items ri2
    WHERE ri2.member_email = mp.email AND ri2.phase = 'Specialization' AND ri2.category = 'SOC'
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.roadmap_items ri3
    WHERE ri3.member_email = mp.email AND ri3.title = 'CISCO Cybersecurity Defense Analyst'
  );

-- =========================================================================
-- AZURE / AWS SWITCH (2026-10-16)
-- =========================================================================
-- Every Microsoft cloud cert on a roadmap has an AWS equivalent
-- (src/lib/awsEquivalents.js). A member picks Azure or AWS and the roadmap
-- shows each cert as its twin. Nothing is ever renamed here: roadmap_items
-- keeps its canonical Azure title ("AZ-900") so every title-based rule in
-- this file and 102_core_pathway.sql keeps working. Instead each row is
-- stamped with the platform it is being worked on under, and the app shows
-- an 'AWS' row as its AWS equivalent (src/lib/cloudPlatform.js).
--
-- Switching only restamps rows the member has NOT finished, so an AZ-900
-- they really passed is never relabelled as an AWS cert they never sat.
ALTER TABLE public.member_profiles ADD COLUMN IF NOT EXISTS cloud_platform TEXT NOT NULL DEFAULT 'Azure';
ALTER TABLE public.member_profiles DROP CONSTRAINT IF EXISTS member_profiles_cloud_platform_check;
ALTER TABLE public.member_profiles ADD CONSTRAINT member_profiles_cloud_platform_check CHECK (cloud_platform IN ('Azure', 'AWS'));

ALTER TABLE public.roadmap_items ADD COLUMN IF NOT EXISTS platform TEXT NOT NULL DEFAULT 'Azure';
ALTER TABLE public.roadmap_items DROP CONSTRAINT IF EXISTS roadmap_items_platform_check;
ALTER TABLE public.roadmap_items ADD CONSTRAINT roadmap_items_platform_check CHECK (platform IN ('Azure', 'AWS'));

-- The Azure titles that have an AWS equivalent (keep in step with
-- AZURE_TO_AWS in src/lib/awsEquivalents.js).
CREATE OR REPLACE FUNCTION public._cloud_variant_titles()
RETURNS TEXT[]
LANGUAGE sql IMMUTABLE
AS $$
  SELECT ARRAY['AZ-900', 'AI-901', 'SC-900', 'AZ-104', 'SC-200', 'SC-500', 'SC-100', 'SC-300',
               'AZ-305', 'AZ-400', 'AI-103', 'AZ-700'];
$$;

-- A new row for a member on AWS starts out stamped 'AWS', whichever path
-- added it (the member's own Core Foundations auto-assign, an admin
-- quick-fill, or a manual add).
CREATE OR REPLACE FUNCTION public._stamp_roadmap_item_platform()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_platform TEXT;
BEGIN
  IF NEW.title = ANY (public._cloud_variant_titles()) THEN
    SELECT cloud_platform INTO v_platform FROM public.member_profiles WHERE email = NEW.member_email;
    NEW.platform := COALESCE(v_platform, 'Azure');
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS roadmap_items_stamp_platform ON public.roadmap_items;
CREATE TRIGGER roadmap_items_stamp_platform
  BEFORE INSERT ON public.roadmap_items
  FOR EACH ROW EXECUTE FUNCTION public._stamp_roadmap_item_platform();

CREATE OR REPLACE FUNCTION public._apply_cloud_platform(p_email TEXT, p_platform TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF p_platform NOT IN ('Azure', 'AWS') THEN
    RAISE EXCEPTION 'Platform must be Azure or AWS.';
  END IF;
  INSERT INTO public.member_profiles (email, cloud_platform)
  VALUES (lower(p_email), p_platform)
  ON CONFLICT (email) DO UPDATE SET cloud_platform = EXCLUDED.cloud_platform;
  UPDATE public.roadmap_items
  SET platform = p_platform
  WHERE member_email = lower(p_email)
    AND NOT completed
    AND title = ANY (public._cloud_variant_titles());
END;
$$;
REVOKE EXECUTE ON FUNCTION public._apply_cloud_platform(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_my_cloud_platform()
RETURNS TEXT
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE
AS $$
  SELECT COALESCE((SELECT mp.cloud_platform FROM public.member_profiles mp WHERE mp.email = lower(auth.jwt() ->> 'email')), 'Azure');
$$;
GRANT EXECUTE ON FUNCTION public.get_my_cloud_platform() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.get_my_cloud_platform() FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.set_my_cloud_platform(p_platform TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(auth.jwt() ->> 'email');
BEGIN
  IF v_email IS NULL OR NOT public.is_member_allowed(v_email) THEN
    RAISE EXCEPTION 'Not an approved member.';
  END IF;
  PERFORM public._apply_cloud_platform(v_email, p_platform);
END;
$$;
GRANT EXECUTE ON FUNCTION public.set_my_cloud_platform(TEXT) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.set_my_cloud_platform(TEXT) FROM PUBLIC, anon;

-- Admin: switch a member's platform for them (for example on a coaching call).
CREATE OR REPLACE FUNCTION public.set_member_cloud_platform(p_email TEXT, p_platform TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only admins can change a member''s cloud platform.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.member_profiles WHERE email = lower(p_email)) THEN
    RAISE EXCEPTION 'No member profile for that email.';
  END IF;
  PERFORM public._apply_cloud_platform(p_email, p_platform);
END;
$$;
GRANT EXECUTE ON FUNCTION public.set_member_cloud_platform(TEXT, TEXT) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.set_member_cloud_platform(TEXT, TEXT) FROM PUBLIC, anon;

-- =========================================================================
-- OFFENSIVE SECURITY -> CYBERSECURITY ANALYST (2026-10-22)
-- =========================================================================
-- The Offensive Security track was replaced by the generalist Cybersecurity
-- Analyst track (SOC, cloud, network, GRC, AI security, DevSecOps and
-- offensive - SPECIALIZATION_CATALOGS in src/lib/memberOptions.js).
-- Members on the old track, and the matching specialty badge, move across;
-- their roadmap items keep their completion and are regrouped under the
-- new category names. Progress is matched by title, so eJPT, THM Junior
-- Pentester and Full Pentest Report keep counting. Idempotent: once
-- nothing carries the old names these update no rows.
UPDATE public.member_profiles SET roadmap_track = 'Cybersecurity Analyst' WHERE roadmap_track = 'Offensive Security';
UPDATE public.member_profiles SET specialty = 'Cybersecurity Analyst' WHERE specialty = 'Offensive Security';
UPDATE public.roadmap_items SET category = 'Cybersecurity Analyst' WHERE phase = 'Specialization' AND category = 'Pen Testing';
UPDATE public.roadmap_items SET category = 'Cybersecurity Analyst Projects' WHERE phase = 'Projects' AND category = 'Offensive Security Projects';

-- =========================================================================
-- SOC -> CYBERSECURITY ANALYST (2026-10-26)
-- =========================================================================
-- The SOC track was folded into the Cybersecurity Analyst track
-- (SPECIALIZATION_CATALOGS, PROJECT_CATALOGS and ADVANCED_CATALOGS in
-- src/lib/memberOptions.js now hold its items). Members on SOC, and the
-- matching specialty badge, move across, and their Specialization and
-- Projects items regroup under the new category names. Their Advanced
-- groups (Detection & Threat Hunting and the rest) keep their names, which
-- are the same ones the Cybersecurity Analyst Advanced list uses. Progress
-- is matched by title, so finished certs, labs and projects keep counting.
-- Idempotent: once nothing carries the old names these update no rows.
UPDATE public.member_profiles SET roadmap_track = 'Cybersecurity Analyst' WHERE roadmap_track = 'SOC';
UPDATE public.member_profiles SET specialty = 'Cybersecurity Analyst' WHERE specialty = 'SOC';
UPDATE public.roadmap_items SET category = 'Cybersecurity Analyst' WHERE phase = 'Specialization' AND category = 'SOC';
UPDATE public.roadmap_items SET category = 'Cybersecurity Analyst Projects' WHERE phase = 'Projects' AND category = 'SOC Projects';

-- =========================================================================
-- ASSIGN CORE FOUNDATIONS ON JOINING (2026-12-14) - the founder wants
-- every new member to have the standard 7 Core Foundations items from the
-- moment they join, not only after they finish the Getting Started
-- checklist. A member "joins" when their member_profiles row is created
-- (grant_member_portal_access from the PayFast webhook or an admin EFT, or
-- an admin adding them by hand), or when a Left member comes back (status
-- moves off 'Left'). Staff accounts (@hackinghub.co.za) and members on the
-- roadmap exclusion list are skipped. Same catalog and the same
-- only-add-missing-titles guard as assign_my_core_foundations() above,
-- which stays as a harmless fallback.
-- =========================================================================

CREATE OR REPLACE FUNCTION public._assign_core_foundations(p_email TEXT)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(trim(p_email));
  v_next_sort INT;
  v_inserted INT;
BEGIN
  IF v_email IS NULL OR v_email LIKE '%@hackinghub.co.za'
     OR EXISTS (SELECT 1 FROM public.roadmap_excluded_members WHERE member_email = v_email) THEN
    RETURN 0;
  END IF;

  SELECT COALESCE(MAX(sort_order), 0) INTO v_next_sort
  FROM public.roadmap_items WHERE member_email = v_email;

  INSERT INTO public.roadmap_items (member_email, phase, category, title, detail, sort_order)
  SELECT v_email, 'Core Foundations', 'Certifications', c.title, NULLIF(c.detail, ''),
         v_next_sort + (c.ord * 10)
  FROM (VALUES
    ('Immersive Labs', '20 collections', 2),
    ('TryHackMe Pre-Security', '', 3),
    ('TryHackMe Cyber 101', '', 4),
    ('AZ-900', '', 5),
    ('Introduction to AI Security', 'Free course', 6),
    ('SC-900', '', 7),
    ('CompTIA Security+', '', 8)
  ) AS c(title, detail, ord)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.roadmap_items ri
    WHERE ri.member_email = v_email
      AND ri.phase = 'Core Foundations'
      AND ri.category = 'Certifications'
      AND (ri.title = c.title
           -- AI-901 fills this slot for members who had started it (102).
           OR (c.title = 'Introduction to AI Security' AND ri.title = 'AI-901'))
  );

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted;
END;
$$;
REVOKE EXECUTE ON FUNCTION public._assign_core_foundations(TEXT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.assign_core_foundations_on_join()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM 'Left'
     AND (TG_OP = 'INSERT' OR OLD.status = 'Left') THEN
    PERFORM public._assign_core_foundations(NEW.email);
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.assign_core_foundations_on_join() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS assign_core_foundations_on_join ON public.member_profiles;
CREATE TRIGGER assign_core_foundations_on_join
  AFTER INSERT OR UPDATE OF status ON public.member_profiles
  FOR EACH ROW EXECUTE FUNCTION public.assign_core_foundations_on_join();
