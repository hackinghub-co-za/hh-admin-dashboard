-- Hacking Hub Admin Dashboard - "Before you go": keeping members who'd
-- otherwise leave (2026-12-16)
--
-- Money is the most common reason members leave. Before anyone goes, they
-- are offered a cheaper way to stay: stretch what they owe over more months
-- with a smaller instalment (or, when it's time rather than money, Take a
-- Break). Every offer is logged here with how it ended, so the Members tab
-- can show who was kept and who left anyway.
--
-- Two ways in:
--   * a member asks for smaller payments from the portal ("Struggling to
--     pay?") - source 'member', outcome 'pending' until staff decide;
--   * staff mark someone Leaving or Left with a money or time reason and
--     record the offer and its result - source 'staff'.
-- Approving a stretch changes the member's payment plan amount
-- (eft_payment_plans, 076_expected_total_payment.sql).

CREATE TABLE IF NOT EXISTS public.retention_attempts (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('member', 'staff')),
  reason TEXT,
  offer TEXT NOT NULL CHECK (offer IN ('stretch', 'break', 'none')),
  current_amount NUMERIC,
  proposed_amount NUMERIC CHECK (proposed_amount IS NULL OR proposed_amount > 0),
  note TEXT,
  outcome TEXT NOT NULL DEFAULT 'pending' CHECK (outcome IN ('pending', 'stayed', 'left', 'declined')),
  handled_by TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
  resolved_at TIMESTAMP WITH TIME ZONE
);
CREATE INDEX IF NOT EXISTS retention_attempts_email ON public.retention_attempts (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS retention_attempts_one_pending
  ON public.retention_attempts (lower(email)) WHERE outcome = 'pending';

ALTER TABLE public.retention_attempts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins manage retention attempts" ON public.retention_attempts;
CREATE POLICY "admins manage retention attempts" ON public.retention_attempts
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- Member: what the "Struggling to pay?" window needs - their plan (if any),
-- balance, and any request still waiting.
CREATE OR REPLACE FUNCTION public.get_my_payment_help()
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'eligible', (m.status = 'Active' AND (pl.email IS NOT NULL OR COALESCE(m.money_owed, 0) > 0)),
    'monthly', pl.monthly_amount,
    'frequency', pl.frequency,
    'owed', COALESCE(m.money_owed, 0),
    'pending', (SELECT jsonb_build_object('amount', r.proposed_amount, 'at', r.created_at)
                FROM public.retention_attempts r
                WHERE lower(r.email) = m.email AND r.outcome = 'pending' LIMIT 1))
  FROM public.member_profiles m
  LEFT JOIN public.eft_payment_plans pl ON pl.email = m.email
  WHERE m.email = lower(auth.jwt() ->> 'email');
$$;
REVOKE EXECUTE ON FUNCTION public.get_my_payment_help() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_payment_help() TO authenticated;

-- Member: ask to pay a smaller amount over more months. One open request
-- at a time; asking again replaces it.
CREATE OR REPLACE FUNCTION public.request_payment_stretch(p_amount NUMERIC, p_note TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(auth.jwt() ->> 'email');
  v_current NUMERIC;
BEGIN
  IF v_email IS NULL OR NOT public.is_member_allowed(v_email) THEN
    RAISE EXCEPTION 'Only Hacking Hub members can ask for this.';
  END IF;
  IF p_amount IS NULL OR p_amount < 100 THEN
    RAISE EXCEPTION 'Pick an amount of at least R100.';
  END IF;
  SELECT monthly_amount INTO v_current FROM public.eft_payment_plans WHERE email = v_email;
  IF v_current IS NOT NULL AND p_amount >= v_current THEN
    RAISE EXCEPTION 'Pick an amount smaller than what you pay now (R%).', v_current;
  END IF;
  DELETE FROM public.retention_attempts WHERE lower(email) = v_email AND outcome = 'pending';
  INSERT INTO public.retention_attempts (email, source, reason, offer, current_amount, proposed_amount, note)
  VALUES (v_email, 'member', 'Asked for smaller payments', 'stretch', v_current, p_amount,
          NULLIF(btrim(COALESCE(p_note, '')), ''));
END;
$$;
REVOKE EXECUTE ON FUNCTION public.request_payment_stretch(NUMERIC, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_payment_stretch(NUMERIC, TEXT) TO authenticated;

-- Staff: approve a stretch - the member's plan instalment becomes p_amount
-- (the plan then runs for more months until their total is paid) and any
-- open request is closed as kept. Needs an existing payment plan.
CREATE OR REPLACE FUNCTION public.apply_payment_stretch(p_email TEXT, p_amount NUMERIC, p_note TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(btrim(p_email));
  v_current NUMERIC;
  v_by TEXT := lower(auth.jwt() ->> 'email');
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only admins can change payment plans.';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Enter the new amount.'; END IF;
  SELECT monthly_amount INTO v_current FROM public.eft_payment_plans WHERE email = v_email;
  IF v_current IS NULL THEN
    RAISE EXCEPTION 'They have no payment plan yet. Add one on the Finances tab first.';
  END IF;
  UPDATE public.eft_payment_plans
  SET monthly_amount = p_amount,
      notes = btrim(COALESCE(notes, '') || ' · Stretched from R' || trim(to_char(v_current, 'FM999999990.##')) || ' on ' || to_char(now() AT TIME ZONE 'Africa/Johannesburg', 'DD Mon YYYY')),
      updated_at = timezone('utc'::text, now())
  WHERE email = v_email;
  UPDATE public.retention_attempts
  SET outcome = 'stayed', proposed_amount = p_amount, current_amount = COALESCE(current_amount, v_current),
      handled_by = v_by, resolved_at = timezone('utc'::text, now())
  WHERE lower(email) = v_email AND outcome = 'pending';
  IF NOT FOUND THEN
    INSERT INTO public.retention_attempts (email, source, reason, offer, current_amount, proposed_amount, note, outcome, handled_by, resolved_at)
    VALUES (v_email, 'staff', 'Financial constraints', 'stretch', v_current, p_amount, NULLIF(btrim(COALESCE(p_note, '')), ''),
            'stayed', v_by, timezone('utc'::text, now()));
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.apply_payment_stretch(TEXT, NUMERIC, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_payment_stretch(TEXT, NUMERIC, TEXT) TO authenticated;
