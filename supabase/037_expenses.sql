-- Hacking Hub Admin Dashboard - Business Expenses
-- Run this in the Supabase SQL Editor after 002-033 have already been applied.
-- Safe to re-run: every statement is idempotent.
--
-- The Finances tab tracked money coming in (PayFast revenue) but nothing
-- going out - admins had no way to log what the business actually spends
-- (tools, coach pay, hosting, etc.), so there was no real financial picture.
-- Admin-only, same "no member-facing view" reasoning as
-- payfast_transactions/033_payfast_transactions.sql - this is purely an
-- internal ledger, not member-submitted content, so there's no member policy
-- at all, unlike reviews/events/cert_calendar/resources.

CREATE TABLE IF NOT EXISTS public.expenses (
  id BIGSERIAL PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('Tools & Software', 'Staff', 'Marketing', 'Hosting / Infrastructure', 'Events', 'Training & Certifications', 'Other')),
  description TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  expense_date DATE NOT NULL,
  created_by TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admins manage expenses" ON public.expenses;
CREATE POLICY "admins manage expenses"
  ON public.expenses FOR ALL
  USING (public.is_admin(auth.uid()));

-- Renamed 'Coach / Mentor Pay' -> 'Staff' - broader and more accurate,
-- since this category also covers non-coaching staff pay, not just
-- mentors. Existing rows renamed first, then the constraint updated to
-- match - doing it in the other order would leave already-existing
-- 'Coach / Mentor Pay' rows violating the new constraint.
UPDATE public.expenses SET category = 'Staff' WHERE category = 'Coach / Mentor Pay';

ALTER TABLE public.expenses DROP CONSTRAINT IF EXISTS expenses_category_check;
ALTER TABLE public.expenses ADD CONSTRAINT expenses_category_check
  CHECK (category IN ('Tools & Software', 'Staff', 'Marketing', 'Hosting / Infrastructure', 'Events', 'Training & Certifications', 'Other'));

-- 'Training & Certifications' added (exam fees, courses, subscriptions bought
-- for learning). The two CHECKs above list the full set, so a database that
-- ran this file earlier picks it up from the DROP/ADD just above on re-run.

-- One-off costs (2026-10-24). The weekly report and the Finances tab expect
-- last month's costs to repeat this month unless they are marked one-off
-- (an event, a flight, an annual account, merch stock). Recurring costs are
-- spotted by matching last month's expenses to this month's by category and
-- the first word of the description (src/lib/financeForecast.js).
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS is_one_off BOOLEAN NOT NULL DEFAULT false;

-- What each cost is for (2026-12-19), used by the Money section on Insights
-- (123_money_insights.sql). Category says what was bought; purpose says why:
--   Delivery    - serving members: events, certs, training, merch
--   CAC         - customer acquisition cost: marketing, editing, referrals
--   Overheads   - running the business: software, hosting, admin staff, bank
--   Founder pay - the founder's own pay, kept apart so margin is comparable
--   Personal    - not a business cost (shown inside overheads on Insights)
-- The Finances form always sends one; the trigger fills it in from the
-- category for anything inserted without it.
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS purpose TEXT;

CREATE OR REPLACE FUNCTION public._expense_default_purpose(p_category TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p_category = 'Marketing' THEN 'CAC'
    WHEN p_category IN ('Events', 'Training & Certifications') THEN 'Delivery'
    ELSE 'Overheads' END;
$$;

CREATE OR REPLACE FUNCTION public._expense_fill_purpose()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.purpose := COALESCE(NEW.purpose, public._expense_default_purpose(NEW.category));
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS expenses_fill_purpose ON public.expenses;
CREATE TRIGGER expenses_fill_purpose BEFORE INSERT OR UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public._expense_fill_purpose();

UPDATE public.expenses SET purpose = public._expense_default_purpose(category) WHERE purpose IS NULL;
ALTER TABLE public.expenses DROP CONSTRAINT IF EXISTS expenses_purpose_check;
ALTER TABLE public.expenses ADD CONSTRAINT expenses_purpose_check
  CHECK (purpose IN ('Delivery', 'CAC', 'Overheads', 'Founder pay', 'Personal'));

-- ---------------------------------------------------------------------------
-- Other income (2026-11-20): money in that isn't a member payment, such as a
-- referral fee or a sponsorship. Kept apart from eft_payments on purpose:
-- those rows count as membership revenue, can grant portal access and fill
-- intake spots (116_intake_reservations.sql), none of which fits here.
-- Admin-only, same as expenses above. Shown on the Finances tab.
CREATE TABLE IF NOT EXISTS public.other_income (
  id BIGSERIAL PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('Referral fee', 'Sponsorship', 'Consulting / Services', 'Other')),
  source TEXT NOT NULL,
  description TEXT,
  amount NUMERIC NOT NULL CHECK (amount > 0),
  received_on DATE NOT NULL,
  created_by TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.other_income ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admins manage other income" ON public.other_income;
CREATE POLICY "admins manage other income"
  ON public.other_income FOR ALL
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- =========================================================================
-- MONTHLY INCOME, EVERY SOURCE (2026-12-03)
-- =========================================================================
-- One figure per month for everything that came in, split by source, for
-- the Overview's Gross Revenue Trend and the Finances tab's month picker:
--   payfast       - completed PayFast member payments, less PayFast refunds
--   eft           - recorded member EFTs, less EFT refunds (negative rows)
--   deposits      - waiting-list deposits (intake_reservations). A deposit
--                   is usually also recorded as a payment; that payment is
--                   moved here (same email and amount, within 7 days) so
--                   it's never counted twice. A deposit with no matching
--                   payment counts from the waiting-list entry itself.
--   consultations - R200 consultations paid on the website (PayFast)
--   other_income  - referral fees, sponsorships, EFT consultations, etc.
-- Months are calendar months in SAST. Admin only.
CREATE OR REPLACE FUNCTION public.get_monthly_income(p_from DATE, p_to DATE)
RETURNS TABLE (month DATE, payfast NUMERIC, eft NUMERIC, deposits NUMERIC, consultations NUMERIC,
               other_income NUMERIC, total NUMERIC)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  RETURN QUERY
  WITH pay AS (
    SELECT 'payfast'::text AS src, p.id AS pid, lower(p.email) AS em, p.amount AS amt,
           (p.paid_at AT TIME ZONE 'Africa/Johannesburg')::date AS d
    FROM public.payfast_transactions p
    WHERE p.payment_status IN ('COMPLETE', 'REFUNDED')
    UNION ALL
    SELECT 'eft', e.id, lower(e.email), e.amount, (e.date AT TIME ZONE 'Africa/Johannesburg')::date
    FROM public.eft_payments e
    WHERE e.status = 'COMPLETE'
  ),
  res AS (
    SELECT r.id AS rid, lower(r.email) AS em, r.deposit_amount AS amt, r.paid_on AS d
    FROM public.intake_reservations r
    WHERE r.status <> 'Cancelled' AND r.deposit_amount > 0
  ),
  matched AS (
    SELECT DISTINCT ON (r.rid) r.rid, p.src, p.pid
    FROM res r JOIN pay p ON p.em = r.em AND p.amt = r.amt AND abs(p.d - r.d) <= 7
    ORDER BY r.rid, abs(p.d - r.d), p.pid
  ),
  lines AS (
    SELECT CASE WHEN EXISTS (SELECT 1 FROM matched m WHERE m.src = p.src AND m.pid = p.pid)
                THEN 'deposits' ELSE p.src END AS kind,
           p.amt, p.d
    FROM pay p
    UNION ALL
    SELECT 'deposits', r.amt, r.d FROM res r
    WHERE NOT EXISTS (SELECT 1 FROM matched m WHERE m.rid = r.rid)
    UNION ALL
    SELECT 'consultations', c.amount, (c.created_at AT TIME ZONE 'Africa/Johannesburg')::date
    FROM public.consultation_payments c
    WHERE c.payment_status = 'COMPLETE'
    UNION ALL
    SELECT 'other', o.amount, o.received_on FROM public.other_income o
  ),
  months AS (
    SELECT generate_series(date_trunc('month', p_from)::date, date_trunc('month', p_to)::date, interval '1 month')::date AS mo
  )
  SELECT mo.mo,
         COALESCE(sum(l.amt) FILTER (WHERE l.kind = 'payfast'), 0),
         COALESCE(sum(l.amt) FILTER (WHERE l.kind = 'eft'), 0),
         COALESCE(sum(l.amt) FILTER (WHERE l.kind = 'deposits'), 0),
         COALESCE(sum(l.amt) FILTER (WHERE l.kind = 'consultations'), 0),
         COALESCE(sum(l.amt) FILTER (WHERE l.kind = 'other'), 0),
         COALESCE(sum(l.amt), 0)
  FROM months mo
  LEFT JOIN lines l ON date_trunc('month', l.d)::date = mo.mo
  GROUP BY mo.mo
  ORDER BY mo.mo;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_monthly_income(DATE, DATE) TO authenticated;

-- ---------------------------------------------------------------------------
-- Bank balance (2026-12-19): typed in by hand from the banking app, since
-- nothing here connects to the bank. One row per day, so the history stays.
-- Feeds runway in the Investor view on Insights. Admin only.
CREATE TABLE IF NOT EXISTS public.bank_balances (
  as_of DATE PRIMARY KEY,
  balance NUMERIC NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);
ALTER TABLE public.bank_balances ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins manage bank balances" ON public.bank_balances;
CREATE POLICY "admins manage bank balances"
  ON public.bank_balances FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Savings kept apart from the current account (2026-12-19): one row per
-- account per day. Runway counts both. Moving money between them is not an
-- expense - just update both balances.
ALTER TABLE public.bank_balances ADD COLUMN IF NOT EXISTS account TEXT NOT NULL DEFAULT 'Current';
ALTER TABLE public.bank_balances DROP CONSTRAINT IF EXISTS bank_balances_account_check;
ALTER TABLE public.bank_balances ADD CONSTRAINT bank_balances_account_check CHECK (account IN ('Current', 'Savings'));
ALTER TABLE public.bank_balances DROP CONSTRAINT IF EXISTS bank_balances_pkey;
ALTER TABLE public.bank_balances ADD CONSTRAINT bank_balances_pkey PRIMARY KEY (account, as_of);

-- ---------------------------------------------------------------------------
-- Recurring expenses (2026-12-19): costs that are the same every month, such
-- as a fixed salary, logged in expenses on their day without anyone typing
-- them. Checked daily, so a missed run catches up the next morning. Skipped
-- if the same cost (description and amount) is already in that month, so
-- logging it by hand first never doubles it. Admin only; the amounts are
-- kept in the table, not in this file.
CREATE TABLE IF NOT EXISTS public.recurring_expenses (
  id BIGSERIAL PRIMARY KEY,
  category TEXT NOT NULL,
  description TEXT NOT NULL UNIQUE,
  amount NUMERIC NOT NULL CHECK (amount > 0),
  purpose TEXT,
  day_of_month INTEGER NOT NULL CHECK (day_of_month BETWEEN 1 AND 28),
  starts_on DATE NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  last_logged_month DATE
);
ALTER TABLE public.recurring_expenses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins manage recurring expenses" ON public.recurring_expenses;
CREATE POLICY "admins manage recurring expenses"
  ON public.recurring_expenses FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.log_recurring_expenses(p_today DATE DEFAULT (now() AT TIME ZONE 'Africa/Johannesburg')::date)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_month DATE := date_trunc('month', p_today)::date;
  v_due DATE;
  v_logged INTEGER := 0;
  r public.recurring_expenses%ROWTYPE;
BEGIN
  FOR r IN SELECT * FROM public.recurring_expenses WHERE active FOR UPDATE LOOP
    v_due := v_month + (r.day_of_month - 1);
    CONTINUE WHEN p_today < v_due OR v_due < r.starts_on OR r.last_logged_month = v_month;
    IF NOT EXISTS (SELECT 1 FROM public.expenses e
                   WHERE lower(btrim(e.description)) = lower(btrim(r.description)) AND e.amount = r.amount
                     AND date_trunc('month', e.expense_date)::date = v_month) THEN
      INSERT INTO public.expenses (category, description, amount, expense_date, purpose, is_one_off, created_by)
      VALUES (r.category, r.description, r.amount, v_due, r.purpose, false, 'recurring');
      v_logged := v_logged + 1;
    END IF;
    UPDATE public.recurring_expenses SET last_logged_month = v_month WHERE id = r.id;
  END LOOP;
  RETURN v_logged;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.log_recurring_expenses(DATE) FROM PUBLIC, anon, authenticated;

-- 02:30 UTC (04:30 SAST), before the 06:00 daily report.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'log-recurring-expenses-daily') THEN
    PERFORM cron.unschedule('log-recurring-expenses-daily');
  END IF;
  PERFORM cron.schedule('log-recurring-expenses-daily', '30 2 * * *', 'SELECT public.log_recurring_expenses();');
END $$;
