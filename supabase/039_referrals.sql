-- Hacking Hub Admin Dashboard - Refer a Friend
-- Run this in the Supabase SQL Editor after 002-037 have already been applied.
-- Safe to re-run: every statement is idempotent.
--
-- Members can refer someone to the community - name, LinkedIn profile, and
-- optionally a phone number for whoever they're referring. Self-service
-- creation, same "member owns their own submission" pattern as
-- reviews/005_reviews.sql, events/019_events.sql, and resources/026_resources.sql:
-- a member can only ever attribute a referral to their own verified sign-in
-- email, never someone else's. Members can also see their own referrals (so
-- they know what they've already submitted), but not anyone else's - this
-- isn't a public leaderboard, and the referred person's phone number is
-- personal contact info that shouldn't be visible community-wide. Admins see
-- and manage every referral, same is_admin() pattern as every other table.

CREATE TABLE IF NOT EXISTS public.referrals (
  id BIGSERIAL PRIMARY KEY,
  referrer_email TEXT NOT NULL,
  referred_name TEXT NOT NULL,
  referred_linkedin TEXT NOT NULL,
  referred_phone TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "members read own referrals" ON public.referrals;
CREATE POLICY "members read own referrals"
  ON public.referrals FOR SELECT
  TO authenticated
  USING (
    referrer_email = lower(auth.jwt() ->> 'email')
    AND public.is_member_allowed(auth.jwt() ->> 'email')
  );

DROP POLICY IF EXISTS "members add referrals" ON public.referrals;
CREATE POLICY "members add referrals"
  ON public.referrals FOR INSERT
  TO authenticated
  WITH CHECK (
    referrer_email = lower(auth.jwt() ->> 'email')
    AND public.is_member_allowed(auth.jwt() ->> 'email')
  );

DROP POLICY IF EXISTS "admins manage referrals" ON public.referrals;
CREATE POLICY "admins manage referrals"
  ON public.referrals FOR ALL
  USING (public.is_admin(auth.uid()));

-- =========================================================================
-- REWARD STATUS (2026-09) - referrals used to just be a lead-capture log
-- with nowhere to record whether the referred person actually joined, or
-- whether the R500 referral reward (REFERRAL_REWARD_AMOUNT in
-- src/lib/memberOptions.js) has been paid out. The "admins manage
-- referrals" FOR ALL policy above already covers writing this column - no
-- new policy or function needed, same reasoning as reusing an existing
-- admin-only UPDATE for setRoadmapFoundationsApproval() rather than adding
-- a narrow RPC for something with no member-facing write path at all.
-- =========================================================================
ALTER TABLE public.referrals
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (status IN ('Pending', 'Joined', 'Reward Paid'));

-- =========================================================================
-- STATUS OPTIONS + NEW-REFERRAL ALERTS (2026-12-13)
-- Statuses are now Pending, Joined, Not Interested and Reward Paid Out
-- ('Reward Paid' is renamed). Every new referral is emailed to Siya within
-- 5 minutes by referral-alert-email (cron below); notified_at records that
-- it was sent so nobody is emailed twice. Referrals that existed before the
-- alert was added are marked as already notified - they're listed in the
-- daily report instead.
-- =========================================================================
ALTER TABLE public.referrals DROP CONSTRAINT IF EXISTS referrals_status_check;
UPDATE public.referrals SET status = 'Reward Paid Out' WHERE status = 'Reward Paid';
ALTER TABLE public.referrals ADD CONSTRAINT referrals_status_check
  CHECK (status IN ('Pending', 'Joined', 'Not Interested', 'Reward Paid Out'));

ALTER TABLE public.referrals ADD COLUMN IF NOT EXISTS notified_at TIMESTAMP WITH TIME ZONE;
UPDATE public.referrals SET notified_at = created_at
WHERE notified_at IS NULL AND created_at < '2026-12-13 09:00:00+00';

-- Every 5 minutes. Same template trick as 118_job_placement_email.sql: built
-- from the already-scheduled overdue-1on1-digest-daily job with only the
-- function name swapped, so the cron secret is never pasted here.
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
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'referral-alert-email-5min') THEN
    PERFORM cron.unschedule('referral-alert-email-5min');
  END IF;
  PERFORM cron.schedule(
    'referral-alert-email-5min',
    '*/5 * * * *',
    replace(v_template, '/functions/v1/overdue-1on1-digest', '/functions/v1/referral-alert-email')
  );
END $$;
