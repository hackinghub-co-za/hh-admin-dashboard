-- Hacking Hub Admin Dashboard - Money section on Insights (2026-12-19)
-- Safe to re-run. Needs 037 (get_monthly_income, expenses.purpose),
-- 083 (pipeline), 113 and 119 (_member_joined_on) applied first.
--
-- get_money_insights(p_from, p_to) returns raw totals for whole calendar
-- months (SAST); src/lib/moneyInsights.js turns them into margin, profit per
-- member, CAC and so on. Cash received and paid, before tax. Admin only.
--   months        - one entry per month: income, member payments, PayFast
--                   fees, costs by purpose, payers, first-time payers,
--                   members active at month end
--   plans         - member payments in the period by plan
--   lifetime      - what payers have paid in total so far (all time)
--   top10/payers  - how much of the period rests on ten people
--   lead_sources  - share of pipeline leads that joined, 10+ leads only
--   now           - today's payment coverage, balances, reasons for leaving
-- A past member without a leaving date can't be placed in time, so they're
-- left out of the active count; `no_left_date` says how many there are.
CREATE OR REPLACE FUNCTION public.get_money_insights(p_from DATE, p_to DATE)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_from DATE := date_trunc('month', p_from)::date;
  v_to DATE := date_trunc('month', p_to)::date;
  v_today DATE := (now() AT TIME ZONE 'Africa/Johannesburg')::date;
  v JSONB;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  WITH pay AS (
    SELECT lower(p.email) AS em, p.plan, p.amount AS amt, COALESCE(p.fee, 0) AS fee,
           (p.paid_at AT TIME ZONE 'Africa/Johannesburg')::date AS d
    FROM public.payfast_transactions p
    WHERE p.payment_status IN ('COMPLETE', 'REFUNDED')
    UNION ALL
    SELECT lower(e.email), e.plan, e.amount, COALESCE(e.fee, 0), (e.date AT TIME ZONE 'Africa/Johannesburg')::date
    FROM public.eft_payments e
    WHERE e.status = 'COMPLETE'
  ),
  payer AS (
    SELECT em, sum(amt) AS total, min(d) FILTER (WHERE amt > 0) AS first_paid, max(d) FILTER (WHERE amt > 0) AS last_paid
    FROM pay GROUP BY em HAVING count(*) FILTER (WHERE amt > 0) > 0
  ),
  mem AS (
    SELECT lower(m.email) AS em, m.status, COALESCE(m.money_owed, 0) AS owed, m.offboarding_reason AS reason,
           (m.left_at AT TIME ZONE 'Africa/Johannesburg')::date AS left_on, public._member_joined_on(m.email) AS joined_on
    FROM public.member_profiles m
  ),
  period AS (SELECT * FROM pay WHERE d >= v_from AND d < v_to + interval '1 month'),
  months AS (
    SELECT i.month AS mo, i.total AS income, i.payfast + i.eft + i.deposits AS member_income
    FROM public.get_monthly_income(v_from, v_to) i
  ),
  month_rows AS (
    SELECT mo.mo, jsonb_build_object(
      'month', to_char(mo.mo, 'YYYY-MM'),
      'income', mo.income,
      'member_income', mo.member_income,
      'fees', (SELECT COALESCE(sum(p.fee), 0) FROM pay p WHERE date_trunc('month', p.d)::date = mo.mo),
      'payers', (SELECT count(DISTINCT p.em) FROM pay p WHERE p.amt > 0 AND date_trunc('month', p.d)::date = mo.mo),
      'new_payers', (SELECT count(*) FROM payer y WHERE date_trunc('month', y.first_paid)::date = mo.mo),
      'new_income', (SELECT COALESCE(sum(p.amt), 0) FROM pay p JOIN payer y USING (em)
                     WHERE date_trunc('month', p.d)::date = mo.mo AND date_trunc('month', y.first_paid)::date = mo.mo),
      'active', (SELECT count(*) FROM mem m WHERE m.joined_on < (mo.mo + interval '1 month')
                 AND (m.status <> 'Left' OR m.left_on >= (mo.mo + interval '1 month'))),
      'costs', (SELECT COALESCE(jsonb_object_agg(c.purpose, c.amt), '{}'::jsonb)
                FROM (SELECT x.purpose, sum(x.amount) AS amt FROM public.expenses x
                      WHERE date_trunc('month', x.expense_date)::date = mo.mo GROUP BY x.purpose) c)
    ) AS j
    FROM months mo
  ),
  period_payer AS (SELECT em, sum(amt) AS total FROM period GROUP BY em HAVING count(*) FILTER (WHERE amt > 0) > 0)
  SELECT jsonb_build_object(
    'months', (SELECT COALESCE(jsonb_agg(r.j ORDER BY r.mo), '[]'::jsonb) FROM month_rows r),
    -- PayFast sends "Hacking Hub" as the item name on older checkouts, which
    -- says nothing about the plan.
    'plans', (SELECT COALESCE(jsonb_agg(jsonb_build_object('plan', q.plan, 'amount', q.amt) ORDER BY q.amt DESC), '[]'::jsonb)
              FROM (SELECT CASE WHEN plan IS NULL OR plan ILIKE 'hacking hub%' THEN 'No plan recorded' ELSE plan END AS plan, sum(amt) AS amt
                    FROM period GROUP BY 1) q),
    'lifetime', (SELECT jsonb_build_object(
        'payers', count(*), 'average', avg(y.total),
        'median', percentile_cont(0.5) WITHIN GROUP (ORDER BY y.total),
        'left_average', avg(y.total) FILTER (WHERE m.status = 'Left'))
      FROM payer y LEFT JOIN mem m USING (em) WHERE y.total > 0),
    'payers', (SELECT count(*) FROM period_payer),
    'top10', (SELECT COALESCE(sum(t.total), 0) FROM (SELECT total FROM period_payer ORDER BY total DESC LIMIT 10) t),
    'lead_sources', (SELECT COALESCE(jsonb_agg(jsonb_build_object('source', s.source, 'leads', s.leads, 'joined', s.joined) ORDER BY s.joined::numeric / s.leads DESC), '[]'::jsonb)
                     FROM (SELECT source, count(*) AS leads, count(*) FILTER (WHERE phase = 'Joined') AS joined
                           FROM public.pipeline_prospects WHERE source IS NOT NULL GROUP BY source HAVING count(*) >= 10) s),
    'no_left_date', (SELECT count(*) FROM mem WHERE status = 'Left' AND left_on IS NULL),
    'now', (SELECT jsonb_build_object(
        'active', count(*) FILTER (WHERE m.status <> 'Left'),
        'paid_30d', count(*) FILTER (WHERE m.status <> 'Left' AND y.last_paid >= v_today - 30),
        'finished_paying', count(*) FILTER (WHERE m.status = 'Active (Permanent)' AND (y.last_paid IS NULL OR y.last_paid < v_today - 30)),
        'still_owed', COALESCE(sum(m.owed) FILTER (WHERE m.status <> 'Left'), 0),
        'left_with_reason', count(*) FILTER (WHERE m.status = 'Left' AND m.reason IS NOT NULL),
        'left_financial', count(*) FILTER (WHERE m.status = 'Left' AND m.reason ILIKE '%financial%'))
      FROM mem m LEFT JOIN payer y USING (em))
  ) INTO v;
  RETURN v;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_money_insights(DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_money_insights(DATE, DATE) TO authenticated;

-- =========================================================================
-- INVESTOR VIEW (2026-12-19)
-- =========================================================================
-- Month-by-month traction for the Investor view on Insights: up to the last
-- 12 full months, starting no earlier than the first payment on record.
--   paid_again  - of last month's payers, how many paid again this month. A
--                 member who finished paying counts as not paying again, so
--                 this reads a little low.
--   active_start/active_kept - members at the start of the month, and how
--                 many of them were still members at the end. Null before
--                 leaving dates were recorded (left_dates_from).
-- Margin, CAC and lifetime value come from get_money_insights. Admin only.
CREATE OR REPLACE FUNCTION public.get_investor_metrics()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_this DATE := date_trunc('month', now() AT TIME ZONE 'Africa/Johannesburg')::date;
  v_from DATE;
  v JSONB;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  SELECT GREATEST((v_this - interval '12 months')::date, date_trunc('month', LEAST(
      (SELECT min(paid_at AT TIME ZONE 'Africa/Johannesburg') FROM public.payfast_transactions WHERE payment_status = 'COMPLETE'),
      (SELECT min(date AT TIME ZONE 'Africa/Johannesburg') FROM public.eft_payments WHERE status = 'COMPLETE')))::date)
    INTO v_from;

  WITH payer_month AS (
    SELECT DISTINCT em, date_trunc('month', d)::date AS mo FROM (
      SELECT lower(email) AS em, paid_at AT TIME ZONE 'Africa/Johannesburg' AS d
      FROM public.payfast_transactions WHERE payment_status = 'COMPLETE' AND amount > 0
      UNION ALL
      SELECT lower(email), date AT TIME ZONE 'Africa/Johannesburg'
      FROM public.eft_payments WHERE status = 'COMPLETE' AND amount > 0) x
  ),
  mem AS (
    SELECT m.status, (m.left_at AT TIME ZONE 'Africa/Johannesburg')::date AS left_on,
           public._member_joined_on(m.email) AS joined_on,
           COALESCE(m.job_placed_date::date, (m.job_placed_at AT TIME ZONE 'Africa/Johannesburg')::date) AS placed_on
    FROM public.member_profiles m
  ),
  tracked AS (SELECT date_trunc('month', min(left_on))::date AS mo FROM mem WHERE status = 'Left'),
  months AS (
    SELECT i.month AS mo, i.payfast + i.eft + i.deposits AS member_income
    FROM public.get_monthly_income(v_from, (v_this - interval '1 month')::date) i
  )
  SELECT jsonb_build_object(
    'left_dates_from', (SELECT to_char(mo, 'YYYY-MM') FROM tracked),
    'months', COALESCE(jsonb_agg(jsonb_build_object(
      'month', to_char(m.mo, 'YYYY-MM'),
      'member_income', m.member_income,
      'payers', (SELECT count(*) FROM payer_month p WHERE p.mo = m.mo),
      'prev_payers', (SELECT count(*) FROM payer_month p WHERE p.mo = (m.mo - interval '1 month')::date),
      'paid_again', (SELECT count(*) FROM payer_month p JOIN payer_month q USING (em)
                     WHERE p.mo = (m.mo - interval '1 month')::date AND q.mo = m.mo),
      'active_start', CASE WHEN m.mo >= (SELECT mo FROM tracked) THEN
        (SELECT count(*) FROM mem x WHERE x.joined_on < m.mo AND (x.status <> 'Left' OR x.left_on >= m.mo)) END,
      'active_kept', CASE WHEN m.mo >= (SELECT mo FROM tracked) THEN
        (SELECT count(*) FROM mem x WHERE x.joined_on < m.mo AND (x.status <> 'Left' OR x.left_on >= m.mo + interval '1 month')) END,
      'placements', (SELECT count(*) FROM mem x WHERE date_trunc('month', x.placed_on)::date = m.mo)
    ) ORDER BY m.mo), '[]'::jsonb))
  INTO v FROM months m;
  RETURN v;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_investor_metrics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_investor_metrics() TO authenticated;
