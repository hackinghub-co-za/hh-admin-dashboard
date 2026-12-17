-- Hacking Hub Admin Dashboard - My Payments: members see their own payments
-- and report EFTs they've made (2026-12-17)
--
-- The member portal's My Subscription tab opens with My Payments: their
-- package total, what's paid and left, the next payment and whether it's
-- late, how to pay, and their full payment history (PayFast and EFT).
--
-- "I've paid": after an EFT a member reports the amount and date, with an
-- optional proof of payment (a private file). The founder checks the bank,
-- then confirms (which records the EFT in eft_payments, so the balance, plan
-- and late flag update by themselves) or declines. While a report waits, the
-- late-payment pause skips that member (076_expected_total_payment.sql).

CREATE TABLE IF NOT EXISTS public.payment_reports (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  amount NUMERIC NOT NULL CHECK (amount > 0 AND amount <= 100000),
  paid_on DATE NOT NULL,
  note TEXT CHECK (note IS NULL OR char_length(note) <= 500),
  proof_path TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'declined')),
  eft_payment_id BIGINT,
  decision_note TEXT,
  decided_by TEXT,
  decided_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS payment_reports_email ON public.payment_reports (lower(email));
CREATE INDEX IF NOT EXISTS payment_reports_pending ON public.payment_reports (status) WHERE status = 'pending';

ALTER TABLE public.payment_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "members read own payment reports" ON public.payment_reports;
CREATE POLICY "members read own payment reports" ON public.payment_reports
  FOR SELECT USING (lower(email) = lower(auth.jwt() ->> 'email'));
DROP POLICY IF EXISTS "admins manage payment reports" ON public.payment_reports;
CREATE POLICY "admins manage payment reports" ON public.payment_reports
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- Proofs of payment: private. A member uploads to and reads their own
-- email-named folder; admins read everything (through signed links).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('payment-proofs', 'payment-proofs', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "members upload own payment proof" ON storage.objects;
CREATE POLICY "members upload own payment proof"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment-proofs'
    AND (storage.foldername(name))[1] = lower(auth.jwt() ->> 'email')
    AND public.is_member_allowed(auth.jwt() ->> 'email')
  );
DROP POLICY IF EXISTS "members read own payment proof" ON storage.objects;
CREATE POLICY "members read own payment proof"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'payment-proofs' AND (storage.foldername(name))[1] = lower(auth.jwt() ->> 'email'));
DROP POLICY IF EXISTS "admins read payment proofs" ON storage.objects;
CREATE POLICY "admins read payment proofs"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'payment-proofs' AND public.is_admin(auth.uid()));

-- Member: everything My Payments shows, for the caller only.
CREATE OR REPLACE FUNCTION public.get_my_payments()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(auth.jwt() ->> 'email');
  v_today DATE := (now() AT TIME ZONE 'Africa/Johannesburg')::date;
  m public.member_profiles%ROWTYPE;
BEGIN
  IF v_email IS NULL OR NOT public.is_member_allowed(v_email) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  SELECT * INTO m FROM public.member_profiles WHERE email = v_email;
  RETURN jsonb_build_object(
    'name', COALESCE(NULLIF(btrim(m.full_name), ''), v_email),
    'status', m.status,
    'expected_total', m.expected_total_payment,
    'owed', COALESCE(m.money_owed, 0),
    'paid_total', COALESCE((SELECT sum(amount) FROM public.eft_payments
                            WHERE lower(email) = v_email AND status = 'COMPLETE' AND plan IS DISTINCT FROM 'Deposit'), 0)
                + COALESCE((SELECT sum(amount) FROM public.payfast_transactions
                            WHERE lower(email) = v_email AND payment_status = 'COMPLETE'), 0),
    'plan', (SELECT jsonb_build_object(
               'frequency', s.frequency, 'payment_day', s.payment_day, 'amount', s.monthly_amount,
               'next_due', s.next_due, 'amount_due', s.amount_due, 'payments_left', s.payments_left,
               'overdue', s.overdue, 'missed_due', s.missed_due, 'starts_on', s.starts_on)
             FROM public._eft_plan_schedule(v_today) s WHERE s.email = v_email),
    'last_payfast', (SELECT jsonb_build_object('date', (p.paid_at AT TIME ZONE 'Africa/Johannesburg')::date, 'amount', p.amount)
                     FROM public.payfast_transactions p
                     WHERE lower(p.email) = v_email AND p.payment_status = 'COMPLETE' AND p.amount > 0
                     ORDER BY p.paid_at DESC LIMIT 1),
    'history', COALESCE((
      SELECT jsonb_agg(h ORDER BY h->>'date' DESC) FROM (
        SELECT jsonb_build_object('date', (e.date AT TIME ZONE 'Africa/Johannesburg')::date, 'amount', e.amount, 'method', 'EFT',
                                  'label', CASE WHEN e.amount < 0 THEN 'Refund' ELSE e.plan END) AS h
        FROM public.eft_payments e WHERE lower(e.email) = v_email AND e.status = 'COMPLETE'
        UNION ALL
        SELECT jsonb_build_object('date', (p.paid_at AT TIME ZONE 'Africa/Johannesburg')::date, 'amount', p.amount, 'method', 'PayFast',
                                  'label', COALESCE(NULLIF(p.m_payment_id, ''), p.plan))
        FROM public.payfast_transactions p WHERE lower(p.email) = v_email AND p.payment_status = 'COMPLETE'
      ) x), '[]'::jsonb),
    'reports', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', r.id, 'amount', r.amount, 'paid_on', r.paid_on, 'status', r.status,
                                          'note', r.note, 'decision_note', r.decision_note, 'has_proof', r.proof_path IS NOT NULL)
                       ORDER BY r.created_at DESC)
      FROM public.payment_reports r WHERE lower(r.email) = v_email AND r.created_at > now() - interval '120 days'), '[]'::jsonb)
  );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_my_payments() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_payments() TO authenticated;

-- Member: "I've paid". The proof file, if any, is uploaded first to the
-- member's own folder; only a path in that folder is accepted.
CREATE OR REPLACE FUNCTION public.report_my_payment(p_amount NUMERIC, p_paid_on DATE, p_note TEXT DEFAULT NULL, p_proof_path TEXT DEFAULT NULL)
RETURNS BIGINT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(auth.jwt() ->> 'email');
  v_today DATE := (now() AT TIME ZONE 'Africa/Johannesburg')::date;
  v_id BIGINT;
BEGIN
  IF v_email IS NULL OR NOT public.is_member_allowed(v_email) THEN RAISE EXCEPTION 'Only members can report a payment.'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 100000 THEN RAISE EXCEPTION 'Enter the amount you paid.'; END IF;
  IF p_paid_on IS NULL OR p_paid_on > v_today THEN RAISE EXCEPTION 'Pick the date you paid, today or earlier.'; END IF;
  IF p_paid_on < v_today - 120 THEN RAISE EXCEPTION 'For payments older than 4 months, email siya@hackinghub.co.za.'; END IF;
  IF p_proof_path IS NOT NULL AND split_part(p_proof_path, '/', 1) <> v_email THEN RAISE EXCEPTION 'That proof of payment is not yours.'; END IF;
  IF (SELECT count(*) FROM public.payment_reports WHERE lower(email) = v_email AND status = 'pending') >= 5 THEN
    RAISE EXCEPTION 'You have 5 payments waiting to be confirmed. Siya will get to them soon.';
  END IF;
  INSERT INTO public.payment_reports (email, amount, paid_on, note, proof_path)
  VALUES (v_email, round(p_amount, 2), p_paid_on, NULLIF(btrim(COALESCE(p_note, '')), ''), NULLIF(p_proof_path, ''))
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.report_my_payment(NUMERIC, DATE, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_my_payment(NUMERIC, DATE, TEXT, TEXT) TO authenticated;

-- Admin: confirm a report. Records the EFT (labelled like the member's
-- latest payment) and links it to the report.
CREATE OR REPLACE FUNCTION public.confirm_payment_report(p_id BIGINT, p_amount NUMERIC DEFAULT NULL)
RETURNS BIGINT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  r public.payment_reports%ROWTYPE;
  v_name TEXT;
  v_plan TEXT;
  v_eft BIGINT;
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'Only admins can confirm payments.'; END IF;
  SELECT * INTO r FROM public.payment_reports WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR r.status <> 'pending' THEN RAISE EXCEPTION 'That report is not waiting for a decision.'; END IF;
  SELECT COALESCE(NULLIF(btrim(full_name), ''), r.email) INTO v_name FROM public.member_profiles WHERE email = lower(r.email);
  SELECT plan INTO v_plan FROM public.eft_payments
  WHERE lower(email) = lower(r.email) AND amount > 0 AND plan NOT IN ('Deposit', 'Refund')
  ORDER BY date DESC LIMIT 1;
  INSERT INTO public.eft_payments (pf_id, member, email, plan, amount, fee, net, funding_type, date, status, notes)
  VALUES ('EFT-REPORT-' || r.id, COALESCE(v_name, r.email), lower(r.email), COALESCE(v_plan, 'Payment plan'),
          COALESCE(p_amount, r.amount), 0, COALESCE(p_amount, r.amount), 'EFT', r.paid_on::timestamp, 'COMPLETE',
          'Reported by the member and confirmed')
  RETURNING id INTO v_eft;
  UPDATE public.payment_reports
  SET status = 'confirmed', eft_payment_id = v_eft, amount = COALESCE(p_amount, r.amount),
      decided_by = lower(auth.jwt() ->> 'email'), decided_at = timezone('utc'::text, now())
  WHERE id = p_id;
  RETURN v_eft;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.confirm_payment_report(BIGINT, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_payment_report(BIGINT, NUMERIC) TO authenticated;

-- Admin: decline a report (the money isn't in the bank), with a note the
-- member sees.
CREATE OR REPLACE FUNCTION public.decline_payment_report(p_id BIGINT, p_note TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'Only admins can decline payments.'; END IF;
  UPDATE public.payment_reports
  SET status = 'declined', decision_note = NULLIF(btrim(COALESCE(p_note, '')), ''),
      decided_by = lower(auth.jwt() ->> 'email'), decided_at = timezone('utc'::text, now())
  WHERE id = p_id AND status = 'pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'That report is not waiting for a decision.'; END IF;
  PERFORM public._refresh_payment_block((SELECT email FROM public.payment_reports WHERE id = p_id));
END;
$$;
REVOKE EXECUTE ON FUNCTION public.decline_payment_report(BIGINT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decline_payment_report(BIGINT, TEXT) TO authenticated;
