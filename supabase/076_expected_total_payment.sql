-- Hacking Hub Admin Dashboard - Auto-Calculated Money Owed
-- Run this in the Supabase SQL Editor after 002-075 have already been
-- applied. Safe to re-run: every statement is idempotent.
--
-- Until now, member_profiles.money_owed was a plain admin-typed number with
-- no connection to actual payments - logging a new PayFast/EFT payment
-- never changed it, so an admin had to remember to go update it by hand
-- every time (exactly what came up reconciling Tshegofatso's and Chioma's
-- EFT history). This adds an opt-in per-member "Expected Total Payment"
-- (for Permanent Access / Elite Operative members, who owe one fixed total
-- rather than a recurring monthly fee) - once set, money_owed becomes
-- money_owed = GREATEST(expected_total_payment - total paid, 0), recomputed
-- automatically every time a payment is added, edited, or deleted.
--
-- A member with no expected_total_payment set is untouched by any of this -
-- money_owed keeps behaving exactly as it does today (a plain admin-typed
-- field), so existing values (Tshegofatso's R4,000, Chioma's R3,000, etc.)
-- aren't disturbed until an admin opts them into the new automation by
-- setting an expected total.

ALTER TABLE public.member_profiles ADD COLUMN IF NOT EXISTS expected_total_payment NUMERIC;

-- Once expected_total_payment is set for a member, money_owed becomes
-- system-owned - a direct client edit (the general profile-save upsert,
-- which still sends whatever money_owed value happens to be in the admin's
-- local form state) must no longer be able to clobber the computed value.
-- Distinguishes "our own recompute" from any other write via a
-- transaction-local flag (hh.recomputing_money_owed) rather than
-- pg_trigger_depth(), since _recompute_money_owed() below can be called
-- both from a payment-table trigger (nested) and directly from the
-- set_member_expected_total_payment() RPC (not nested) - the flag covers
-- both cases uniformly, pg_trigger_depth() alone would not.
CREATE OR REPLACE FUNCTION public._guard_computed_money_owed()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.expected_total_payment IS NOT NULL
     AND coalesce(current_setting('hh.recomputing_money_owed', true), 'false') <> 'true' THEN
    NEW.money_owed := OLD.money_owed;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_computed_money_owed ON public.member_profiles;
CREATE TRIGGER guard_computed_money_owed
  BEFORE UPDATE ON public.member_profiles
  FOR EACH ROW EXECUTE FUNCTION public._guard_computed_money_owed();

-- The actual calculation - a no-op for any member with no expected total
-- set (automation not opted into), so calling this unconditionally from
-- every payment-table trigger is always safe.
CREATE OR REPLACE FUNCTION public._recompute_money_owed(p_email TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_expected NUMERIC;
  v_paid NUMERIC;
BEGIN
  SELECT expected_total_payment INTO v_expected
  FROM public.member_profiles WHERE email = p_email;

  IF v_expected IS NULL THEN
    RETURN;
  END IF;

  SELECT
    COALESCE((SELECT SUM(amount) FROM public.payfast_transactions WHERE email = p_email AND payment_status = 'COMPLETE'), 0)
    + COALESCE((SELECT SUM(amount) FROM public.eft_payments WHERE email = p_email AND status = 'COMPLETE'
                AND plan IS DISTINCT FROM 'Deposit'), 0)  -- R300 deposits sit outside the total (2026-12-16)
  INTO v_paid;

  PERFORM set_config('hh.recomputing_money_owed', 'true', true);
  UPDATE public.member_profiles
  SET money_owed = GREATEST(v_expected - v_paid, 0), updated_at = timezone('utc'::text, now())
  WHERE email = p_email;
  PERFORM set_config('hh.recomputing_money_owed', 'false', true);
END;
$$;
REVOKE EXECUTE ON FUNCTION public._recompute_money_owed(TEXT) FROM PUBLIC, anon, authenticated;

-- Fires on every real (PayFast) and manually-recorded (EFT) payment change -
-- both tables have an `email` column, so one shared trigger function covers
-- both. Handles an edited email by recomputing both the old and new email's
-- totals, though in practice email is never edited on a payment row today.
CREATE OR REPLACE FUNCTION public._trigger_recompute_money_owed()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public._recompute_money_owed(OLD.email);
    RETURN OLD;
  END IF;

  PERFORM public._recompute_money_owed(NEW.email);
  IF TG_OP = 'UPDATE' AND OLD.email IS DISTINCT FROM NEW.email THEN
    PERFORM public._recompute_money_owed(OLD.email);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS recompute_money_owed_on_payfast ON public.payfast_transactions;
CREATE TRIGGER recompute_money_owed_on_payfast
  AFTER INSERT OR UPDATE OR DELETE ON public.payfast_transactions
  FOR EACH ROW EXECUTE FUNCTION public._trigger_recompute_money_owed();

DROP TRIGGER IF EXISTS recompute_money_owed_on_eft ON public.eft_payments;
CREATE TRIGGER recompute_money_owed_on_eft
  AFTER INSERT OR UPDATE OR DELETE ON public.eft_payments
  FOR EACH ROW EXECUTE FUNCTION public._trigger_recompute_money_owed();

-- Admin-facing entry point - sets (or, with NULL, clears) a member's
-- expected total and immediately recomputes money_owed against it, so the
-- new figure is visible right away rather than waiting for the next
-- payment event. Clearing it (NULL) hands money_owed back to plain manual
-- control without changing its current value - same "leave it as-is"
-- philosophy as a member who never had a total set.
CREATE OR REPLACE FUNCTION public.set_member_expected_total_payment(p_email TEXT, p_expected_total NUMERIC)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  -- Same "only gate an actual authenticated JWT caller" pattern as
  -- get_members_with_lapsing_streak (048_push_notifications.sql) - a
  -- service-role caller (no 'authenticated' JWT role) bypasses this check
  -- entirely; only blocks a non-admin member from calling it directly.
  IF auth.role() = 'authenticated' AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only admins can set a member''s expected total payment.';
  END IF;

  UPDATE public.member_profiles
  SET expected_total_payment = p_expected_total, updated_at = timezone('utc'::text, now())
  WHERE email = lower(p_email);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No profile found for %', p_email;
  END IF;

  PERFORM public._recompute_money_owed(lower(p_email));
END;
$$;
GRANT EXECUTE ON FUNCTION public.set_member_expected_total_payment(TEXT, NUMERIC) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.set_member_expected_total_payment(TEXT, NUMERIC) FROM PUBLIC, anon;

-- =========================================================================
-- EFT PAYMENT PLANS (2026-12-02)
-- =========================================================================
-- PayFast renewals predict themselves (30 days after the last payment), but
-- members who pay by EFT on a fixed day of the month were invisible until
-- the money landed. An EFT payment plan is that agreement: pay R<monthly>
-- on day <payment_day> of each month, from <starts_on>. When the member
-- has an expected total, the plan ends by itself once money_owed hits 0
-- and the last payment is capped at what's left; without one it's an
-- open-ended monthly fee. Admin only; shown on the Finances tab.
CREATE TABLE IF NOT EXISTS public.eft_payment_plans (
  email TEXT PRIMARY KEY,
  payment_day INTEGER NOT NULL CHECK (payment_day BETWEEN 1 AND 31),
  monthly_amount NUMERIC NOT NULL CHECK (monthly_amount > 0),
  starts_on DATE NOT NULL DEFAULT (now() AT TIME ZONE 'Africa/Johannesburg')::date,
  notes TEXT,
  created_by TEXT,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);
-- Weekly plans (2026-12-16): frequency 'weekly' means payment_day is an
-- ISO weekday (1 = Monday ... 7 = Sunday) and monthly_amount is the amount
-- each week. Plans cover PayFast payers too (any completed payment counts),
-- so the admin card is called Payment plans.
ALTER TABLE public.eft_payment_plans ADD COLUMN IF NOT EXISTS frequency TEXT NOT NULL DEFAULT 'monthly';
ALTER TABLE public.eft_payment_plans DROP CONSTRAINT IF EXISTS eft_payment_plans_frequency_check;
ALTER TABLE public.eft_payment_plans ADD CONSTRAINT eft_payment_plans_frequency_check
  CHECK (frequency IN ('monthly', 'weekly') AND (frequency = 'monthly' OR payment_day BETWEEN 1 AND 7));
ALTER TABLE public.eft_payment_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins manage eft payment plans" ON public.eft_payment_plans;
CREATE POLICY "admins manage eft payment plans" ON public.eft_payment_plans
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- The day a plan falls due in p_month's month: day 31 in a 30-day month
-- (or 29-31 in February) means its last day.
CREATE OR REPLACE FUNCTION public._eft_due_in_month(p_month DATE, p_day INTEGER)
RETURNS DATE LANGUAGE sql IMMUTABLE AS $$
  SELECT make_date(extract(year FROM p_month)::int, extract(month FROM p_month)::int,
                   LEAST(p_day, extract(day FROM (date_trunc('month', p_month) + interval '1 month - 1 day'))::int));
$$;

-- Admin: create or change a plan, or remove it with p_payment_day NULL.
-- p_frequency 'weekly' takes p_payment_day as an ISO weekday (5 = Friday).
DROP FUNCTION IF EXISTS public.set_eft_payment_plan(TEXT, INTEGER, NUMERIC, DATE, TEXT);
CREATE OR REPLACE FUNCTION public.set_eft_payment_plan(p_email TEXT, p_payment_day INTEGER, p_monthly_amount NUMERIC,
                                                       p_starts_on DATE DEFAULT NULL, p_notes TEXT DEFAULT NULL,
                                                       p_frequency TEXT DEFAULT 'monthly')
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(btrim(p_email));
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only admins can set EFT payment plans.';
  END IF;
  IF p_payment_day IS NULL THEN
    DELETE FROM public.eft_payment_plans WHERE email = v_email;
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.member_profiles m WHERE m.email = v_email) THEN
    RAISE EXCEPTION 'No member profile for %', v_email;
  END IF;
  INSERT INTO public.eft_payment_plans (email, payment_day, monthly_amount, starts_on, notes, created_by, frequency)
  VALUES (v_email, p_payment_day, p_monthly_amount,
          COALESCE(p_starts_on, (now() AT TIME ZONE 'Africa/Johannesburg')::date),
          NULLIF(btrim(COALESCE(p_notes, '')), ''), lower(auth.jwt() ->> 'email'),
          COALESCE(p_frequency, 'monthly'))
  ON CONFLICT (email) DO UPDATE SET
    payment_day = EXCLUDED.payment_day, monthly_amount = EXCLUDED.monthly_amount, frequency = EXCLUDED.frequency,
    starts_on = EXCLUDED.starts_on, notes = EXCLUDED.notes, updated_at = timezone('utc'::text, now());
END;
$$;
GRANT EXECUTE ON FUNCTION public.set_eft_payment_plan(TEXT, INTEGER, NUMERIC, DATE, TEXT, TEXT) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.set_eft_payment_plan(TEXT, INTEGER, NUMERIC, DATE, TEXT, TEXT) FROM PUBLIC, anon;

-- Every live plan with its next due date and amount, overdue ones first,
-- as of p_today. A plan is overdue when its most recent due date (on or
-- after starts_on) has passed with no completed payment, EFT or PayFast,
-- from 5 days before it onwards (3 days for weekly plans; refunds, which
-- are negative, don't count).
-- Early payments count toward the next due date: whatever was paid since the
-- previous due date's window opened (or since the plan started), beyond what
-- that previous due date needed, comes off the next amount due. For example,
-- R1,500 paid on 25 Dec towards a R2,500 plan due on the 1st leaves R1,000
-- due on 1 Jan.
-- Plans for members who have left, or who have paid their expected total in
-- full, aren't listed. Internal: get_upcoming_eft_payments() (admins) and
-- get_eft_reminders_due() (the reminder cron) read it.
DROP FUNCTION IF EXISTS public.get_upcoming_eft_payments();
DROP FUNCTION IF EXISTS public._eft_plan_schedule(DATE);
CREATE FUNCTION public._eft_plan_schedule(p_today DATE)
RETURNS TABLE (email TEXT, full_name TEXT, payment_day INTEGER, monthly_amount NUMERIC, starts_on DATE,
               expected_total NUMERIC, money_owed NUMERIC, amount_due NUMERIC, payments_left INTEGER,
               next_due DATE, last_paid_on DATE, overdue BOOLEAN, missed_due DATE, notes TEXT,
               frequency TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH base AS (
    SELECT pl.email AS em, COALESCE(NULLIF(btrim(m.full_name), ''), pl.email) AS nm,
           pl.payment_day AS pday, pl.monthly_amount AS amt, pl.starts_on AS since, pl.notes AS nt,
           pl.frequency AS freq,
           -- weekly: this week's due day on or after today
           p_today + ((pl.payment_day - extract(isodow FROM p_today)::int + 7) % 7) AS wk_next,
           m.expected_total_payment AS total, COALESCE(m.money_owed, 0) AS owed,
           public._eft_due_in_month(p_today, pl.payment_day) AS due_this,
           (SELECT max(x.d) FROM (
              SELECT (e.date AT TIME ZONE 'Africa/Johannesburg')::date AS d FROM public.eft_payments e
              WHERE lower(e.email) = pl.email AND e.status = 'COMPLETE' AND e.amount > 0
                AND e.plan IS DISTINCT FROM 'Deposit'
              UNION ALL
              SELECT (p.paid_at AT TIME ZONE 'Africa/Johannesburg')::date FROM public.payfast_transactions p
              WHERE lower(p.email) = pl.email AND p.payment_status = 'COMPLETE' AND p.amount > 0) x) AS paid
    FROM public.eft_payment_plans pl
    JOIN public.member_profiles m ON m.email = pl.email
    WHERE m.status <> 'Left'
  ),
  dated AS (
    SELECT b.*,
           CASE WHEN b.freq = 'weekly' THEN b.wk_next
                WHEN p_today <= b.due_this THEN b.due_this
                ELSE public._eft_due_in_month((p_today + interval '1 month')::date, b.pday) END AS nxt,
           CASE WHEN b.freq = 'weekly' THEN b.wk_next - 7
                WHEN p_today <= b.due_this THEN public._eft_due_in_month((p_today - interval '1 month')::date, b.pday)
                ELSE b.due_this END AS prv,
           CASE WHEN b.freq = 'weekly' THEN 3 ELSE 5 END AS grace
    FROM base b
  ),
  flagged AS (
    SELECT d.*, (d.prv >= d.since AND (d.paid IS NULL OR d.paid < d.prv - d.grace)) AS late,
           -- where payments towards the previous and next due dates start
           CASE WHEN d.prv >= d.since THEN d.prv - d.grace ELSE d.since END AS win
    FROM dated d
  ),
  credited AS (
    SELECT f.*,
           -- paid since win, beyond what the previous due date needed, up to one full payment
           LEAST(f.amt, GREATEST(0,
             COALESCE((SELECT sum(x.a) FROM (
                SELECT e.amount AS a, (e.date AT TIME ZONE 'Africa/Johannesburg')::date AS d FROM public.eft_payments e
                WHERE lower(e.email) = f.em AND e.status = 'COMPLETE' AND e.amount > 0
                  AND e.plan IS DISTINCT FROM 'Deposit'
                UNION ALL
                SELECT p.amount, (p.paid_at AT TIME ZONE 'Africa/Johannesburg')::date FROM public.payfast_transactions p
                WHERE lower(p.email) = f.em AND p.payment_status = 'COMPLETE' AND p.amount > 0) x
              WHERE x.d BETWEEN f.win AND p_today), 0)
             - CASE WHEN f.prv >= f.since THEN f.amt ELSE 0 END)) AS credit
    FROM flagged f
  )
  SELECT f.em, f.nm, f.pday, f.amt, f.since, f.total, f.owed,
         CASE WHEN f.total IS NOT NULL THEN LEAST(f.amt - f.credit, f.owed) ELSE f.amt - f.credit END,
         CASE WHEN f.total IS NOT NULL THEN ceil(f.owed / f.amt)::int END,
         f.nxt, f.paid, f.late, CASE WHEN f.late THEN f.prv END, f.nt, f.freq
  FROM credited f
  WHERE f.total IS NULL OR f.owed > 0
  ORDER BY f.late DESC, f.nxt, f.nm;
$$;
REVOKE EXECUTE ON FUNCTION public._eft_plan_schedule(DATE) FROM PUBLIC, anon, authenticated;

-- Admin: the plans as of today, for the Upcoming EFT Payments card.
CREATE OR REPLACE FUNCTION public.get_upcoming_eft_payments()
RETURNS TABLE (email TEXT, full_name TEXT, payment_day INTEGER, monthly_amount NUMERIC, starts_on DATE,
               expected_total NUMERIC, money_owed NUMERIC, amount_due NUMERIC, payments_left INTEGER,
               next_due DATE, last_paid_on DATE, overdue BOOLEAN, missed_due DATE, notes TEXT,
               frequency TEXT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  RETURN QUERY SELECT * FROM public._eft_plan_schedule((now() AT TIME ZONE 'Africa/Johannesburg')::date);
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_upcoming_eft_payments() TO authenticated;

-- -------------------------------------------------------------------------
-- EFT payment reminders (2026-12-09). The eft-payment-reminders function
-- runs daily at 07:00 SAST and emails members on a plan:
--   'upcoming' - 3 days before a due date (or later, up to the day itself,
--                if a run was missed), unless they've already paid for it.
--                Monthly plans only: weekly payers would get one every week.
--   'overdue'  - from 3 days after a missed due date, once per due date.
-- Each send is logged here so nobody gets the same reminder twice. Siya
-- gets one summary email per run that had anything in it.
CREATE TABLE IF NOT EXISTS public.eft_reminder_log (
  email TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('upcoming', 'overdue')),
  due_date DATE NOT NULL,
  amount NUMERIC NOT NULL,
  sent_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (email, kind, due_date)
);
ALTER TABLE public.eft_reminder_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins read eft reminder log" ON public.eft_reminder_log;
CREATE POLICY "admins read eft reminder log" ON public.eft_reminder_log
  FOR SELECT USING (public.is_admin(auth.uid()));

-- Service role (the reminder cron): the reminders to send today, plus
-- every plan that's currently overdue for Siya's summary (to_send = false
-- for those that were already reminded).
DROP FUNCTION IF EXISTS public.get_eft_reminders_due();
CREATE FUNCTION public.get_eft_reminders_due()
RETURNS TABLE (email TEXT, full_name TEXT, kind TEXT, due_date DATE, amount NUMERIC,
               money_owed NUMERIC, expected_total NUMERIC, payments_left INTEGER, to_send BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH t AS (SELECT (now() AT TIME ZONE 'Africa/Johannesburg')::date AS d),
  s AS (SELECT p.* FROM t, public._eft_plan_schedule(t.d) p),
  candidates AS (
    SELECT s.email, s.full_name, 'upcoming'::text AS kind, s.next_due AS due_date, s.amount_due AS amount,
           s.money_owed, s.expected_total, s.payments_left
    FROM s, t
    WHERE NOT s.overdue AND s.amount_due > 0 AND s.frequency = 'monthly'
      AND s.next_due >= s.starts_on
      AND s.next_due - t.d BETWEEN 0 AND 3
      AND (s.last_paid_on IS NULL OR s.last_paid_on < s.next_due - 5)
    UNION ALL
    SELECT s.email, s.full_name, 'overdue', s.missed_due, s.amount_due,
           s.money_owed, s.expected_total, s.payments_left
    FROM s, t
    WHERE s.overdue AND s.amount_due > 0
  )
  SELECT c.*,
         (NOT EXISTS (SELECT 1 FROM public.eft_reminder_log l
                      WHERE l.email = c.email AND l.kind = c.kind AND l.due_date = c.due_date)
          AND (c.kind = 'upcoming' OR (SELECT t.d FROM t) - c.due_date >= 3)) AS to_send
  FROM candidates c
  ORDER BY c.kind DESC, c.due_date, c.full_name;
$$;
REVOKE EXECUTE ON FUNCTION public.get_eft_reminders_due() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_eft_reminders_due() TO service_role;

-- Daily at 05:00 UTC (07:00 SAST). Built from the already-scheduled
-- overdue-1on1-digest-daily job with only the function name swapped, so the
-- cron secret is never pasted here (same trick as 118_job_placement_email.sql).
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
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'eft-payment-reminders-daily') THEN
    PERFORM cron.unschedule('eft-payment-reminders-daily');
  END IF;
  PERFORM cron.schedule(
    'eft-payment-reminders-daily',
    '0 5 * * *',
    replace(v_template, '/functions/v1/overdue-1on1-digest', '/functions/v1/eft-payment-reminders')
  );
END $$;

-- =========================================================================
-- PAUSE PORTAL ACCESS WHEN A PLAN PAYMENT IS 3+ DAYS LATE (2026-12-16)
-- =========================================================================
-- A member on a payment plan whose last due date passed 3 or more days ago
-- with no payment (the same "overdue" rule as the Payment Plans card) has
-- their portal access paused: payment_blocked_at is set, and
-- is_member_allowed() below turns them away (the portal shows them why).
-- Access comes back by itself the moment a payment is recorded, PayFast or
-- EFT: the triggers below re-check that member straight away. Editing or
-- removing their plan re-checks them too.
--
-- Switched on and off with payment_block_settings.enabled (the Payment Plans
-- card has the toggle). Off clears every pause. Staff are never paused.
ALTER TABLE public.member_profiles ADD COLUMN IF NOT EXISTS payment_blocked_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.member_profiles ADD COLUMN IF NOT EXISTS payment_blocked_due DATE;

CREATE TABLE IF NOT EXISTS public.payment_block_settings (
  id BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),
  enabled BOOLEAN NOT NULL DEFAULT false,
  days_late INTEGER NOT NULL DEFAULT 3 CHECK (days_late >= 1),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);
INSERT INTO public.payment_block_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.payment_block_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins read payment block settings" ON public.payment_block_settings;
CREATE POLICY "admins read payment block settings" ON public.payment_block_settings
  FOR SELECT USING (public.is_admin(auth.uid()));

-- Pause or un-pause one member to match their plan as of today.
CREATE OR REPLACE FUNCTION public._refresh_payment_block(p_email TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(btrim(p_email));
  v_today DATE := (now() AT TIME ZONE 'Africa/Johannesburg')::date;
  v_on BOOLEAN;
  v_days INTEGER;
  v_missed DATE;
BEGIN
  IF v_email IS NULL OR v_email LIKE '%@hackinghub.co.za' THEN RETURN; END IF;
  SELECT enabled, days_late INTO v_on, v_days FROM public.payment_block_settings WHERE id;
  -- A member who has reported a payment that's waiting for Siya to confirm
  -- (122_my_payments.sql) is not paused while it waits.
  IF COALESCE(v_on, false)
     AND NOT EXISTS (SELECT 1 FROM public.payment_reports pr WHERE lower(pr.email) = v_email AND pr.status = 'pending') THEN
    SELECT s.missed_due INTO v_missed
    FROM public._eft_plan_schedule(v_today) s
    WHERE s.email = v_email AND s.overdue AND s.amount_due > 0 AND v_today - s.missed_due >= v_days;
  END IF;
  IF v_missed IS NOT NULL THEN
    UPDATE public.member_profiles
    SET payment_blocked_at = COALESCE(payment_blocked_at, timezone('utc'::text, now())), payment_blocked_due = v_missed
    WHERE email = v_email AND (payment_blocked_at IS NULL OR payment_blocked_due IS DISTINCT FROM v_missed);
  ELSE
    UPDATE public.member_profiles SET payment_blocked_at = NULL, payment_blocked_due = NULL
    WHERE email = v_email AND payment_blocked_at IS NOT NULL;
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public._refresh_payment_block(TEXT) FROM PUBLIC, anon, authenticated;

-- Everyone on a plan, plus anyone paused now (their plan may be gone).
-- Run daily by the payment-blocks-daily cron, and after the switch flips.
CREATE OR REPLACE FUNCTION public.apply_payment_blocks()
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT;
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  FOR v_email IN
    SELECT email FROM public.eft_payment_plans
    UNION SELECT email FROM public.member_profiles WHERE payment_blocked_at IS NOT NULL
  LOOP
    PERFORM public._refresh_payment_block(v_email);
  END LOOP;
  RETURN (SELECT count(*) FROM public.member_profiles WHERE payment_blocked_at IS NOT NULL)::int;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.apply_payment_blocks() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_payment_blocks() TO authenticated;

-- Admin: the toggle on the Payment Plans card. Applies straight away.
CREATE OR REPLACE FUNCTION public.set_payment_blocking(p_enabled BOOLEAN)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only admins can change this.';
  END IF;
  UPDATE public.payment_block_settings SET enabled = COALESCE(p_enabled, false), updated_at = timezone('utc'::text, now()) WHERE id;
  RETURN public.apply_payment_blocks();
END;
$$;
REVOKE EXECUTE ON FUNCTION public.set_payment_blocking(BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_payment_blocking(BOOLEAN) TO authenticated;

-- Re-check a member the moment a payment or their plan changes.
CREATE OR REPLACE FUNCTION public._trigger_refresh_payment_block()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM public._refresh_payment_block(CASE WHEN TG_OP = 'DELETE' THEN OLD.email ELSE NEW.email END);
  IF TG_OP = 'UPDATE' AND lower(OLD.email) IS DISTINCT FROM lower(NEW.email) THEN
    PERFORM public._refresh_payment_block(OLD.email);
  END IF;
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public._trigger_refresh_payment_block() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS refresh_payment_block_on_eft ON public.eft_payments;
CREATE TRIGGER refresh_payment_block_on_eft
  AFTER INSERT OR UPDATE OR DELETE ON public.eft_payments
  FOR EACH ROW EXECUTE FUNCTION public._trigger_refresh_payment_block();
DROP TRIGGER IF EXISTS refresh_payment_block_on_payfast ON public.payfast_transactions;
CREATE TRIGGER refresh_payment_block_on_payfast
  AFTER INSERT OR UPDATE OR DELETE ON public.payfast_transactions
  FOR EACH ROW EXECUTE FUNCTION public._trigger_refresh_payment_block();
DROP TRIGGER IF EXISTS refresh_payment_block_on_plan ON public.eft_payment_plans;
CREATE TRIGGER refresh_payment_block_on_plan
  AFTER INSERT OR UPDATE OR DELETE ON public.eft_payment_plans
  FOR EACH ROW EXECUTE FUNCTION public._trigger_refresh_payment_block();

-- The access check (first written in 004_member_access_control.sql), now
-- also turning away a member whose access is paused for a late payment.
CREATE OR REPLACE FUNCTION public.is_member_allowed(check_email TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT
    check_email ILIKE '%@hackinghub.co.za'  -- admins are always allowed
    OR EXISTS (
      SELECT 1 FROM public.member_profiles
      WHERE email = lower(check_email) AND status != 'Left' AND payment_blocked_at IS NULL
    );
$$;
GRANT EXECUTE ON FUNCTION public.is_member_allowed(TEXT) TO anon, authenticated;

-- The signed-in member's own pause, if any, so the portal can say why and
-- what to pay. Reads only the caller's own row (from their sign-in).
CREATE OR REPLACE FUNCTION public.get_my_payment_block()
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
           'due', m.payment_blocked_due,
           'amount', COALESCE((SELECT LEAST(pl.monthly_amount, CASE WHEN m.expected_total_payment IS NOT NULL THEN COALESCE(m.money_owed, 0) ELSE pl.monthly_amount END)
                               FROM public.eft_payment_plans pl WHERE pl.email = m.email), 0))
  FROM public.member_profiles m
  WHERE m.email = lower(auth.jwt() ->> 'email') AND m.payment_blocked_at IS NOT NULL;
$$;
REVOKE EXECUTE ON FUNCTION public.get_my_payment_block() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_payment_block() TO authenticated;

-- Daily at 03:30 UTC (05:30 SAST), before the daily report goes out.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'payment-blocks-daily') THEN
    PERFORM cron.unschedule('payment-blocks-daily');
  END IF;
  PERFORM cron.schedule('payment-blocks-daily', '30 3 * * *', 'SELECT public.apply_payment_blocks();');
END $$;
