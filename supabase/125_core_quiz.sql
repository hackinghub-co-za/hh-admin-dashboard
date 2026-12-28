-- Hacking Hub Admin Dashboard - Core Foundations quiz (2026-12-28)
-- Safe to re-run.
--
-- Once a member has 4 of the 7 Core Foundations done (or was already
-- approved for Specialization), they take a 30-question quiz covering all 7
-- items. 70% (21/30) passes. Two attempts, a day apart, 45 minutes each.
-- Members see their score and a percentage per topic, never which answers
-- were right or wrong. Questions go one way: once a question is answered or
-- skipped, they can't go back to it.
-- After two fails the quiz locks until staff grant another attempt
-- (usually after a 1-on-1). Staff can't approve Foundations until the
-- member has passed; members approved before the quiz keep their access.
--
-- The question bank is NOT in this repo (it's public): the questions and
-- their answers are loaded straight into core_quiz_questions. Members can
-- never read that table or an answer key. They only get questions and
-- options through start/get below, and grading happens here.

CREATE TABLE IF NOT EXISTS public.core_quiz_questions (
  id SERIAL PRIMARY KEY,
  topic TEXT NOT NULL,
  question TEXT NOT NULL,
  options TEXT[] NOT NULL CHECK (array_length(options, 1) = 4),
  answer SMALLINT NOT NULL CHECK (answer BETWEEN 0 AND 3),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.core_quiz_questions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "staff read quiz questions" ON public.core_quiz_questions;
CREATE POLICY "staff read quiz questions" ON public.core_quiz_questions FOR SELECT TO authenticated
  USING (public.is_community_manager(auth.uid()));

CREATE TABLE IF NOT EXISTS public.core_quiz_attempts (
  id BIGSERIAL PRIMARY KEY,
  member_email TEXT NOT NULL,
  attempt_no INTEGER NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  -- The questions in the order shown.
  question_ids INTEGER[] NOT NULL,
  -- Per question, the original option index at each shown position, e.g. [[2,0,3,1], ...].
  option_orders JSONB NOT NULL,
  -- Question position (0-29) -> shown option position (0-3) the member picked.
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  -- The question they're on (0-29); 30 means they've been through them all.
  position INTEGER NOT NULL DEFAULT 0,
  score INTEGER,
  passed BOOLEAN,
  -- Topic -> [right, asked]. Shown to the member as a per-topic breakdown.
  topic_scores JSONB,
  UNIQUE (member_email, attempt_no)
);
ALTER TABLE public.core_quiz_attempts ADD COLUMN IF NOT EXISTS position INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_core_quiz_attempts_email ON public.core_quiz_attempts(member_email);
ALTER TABLE public.core_quiz_attempts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "staff read quiz attempts" ON public.core_quiz_attempts;
CREATE POLICY "staff read quiz attempts" ON public.core_quiz_attempts FOR SELECT TO authenticated
  USING (public.is_community_manager(auth.uid()) OR public.is_mentor(auth.uid()));

-- Extra attempts staff have granted beyond the standard two.
ALTER TABLE public.member_profiles ADD COLUMN IF NOT EXISTS core_quiz_extra_attempts INTEGER NOT NULL DEFAULT 0;

-- Questions per topic in every attempt (30 in all).
CREATE OR REPLACE FUNCTION public._core_quiz_quotas()
RETURNS JSONB LANGUAGE sql IMMUTABLE AS $$
  SELECT '{"Networking": 3, "Linux, Windows and Active Directory": 4, "Web and how attacks work": 3,
           "Cryptography": 2, "Threats, architecture and operations": 5, "Cloud concepts and Azure": 3,
           "Identity and Microsoft security": 3, "Governance, risk and compliance": 4, "AI security": 3}'::jsonb;
$$;

-- Grades one attempt from its saved answers. Unanswered questions are wrong.
CREATE OR REPLACE FUNCTION public._core_quiz_grade(p_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  a public.core_quiz_attempts%ROWTYPE;
  q RECORD;
  v_pick TEXT;
  v_right INTEGER := 0;
  v_topics JSONB := '{}'::jsonb;
  v_ok BOOLEAN;
  v_cur JSONB;
BEGIN
  SELECT * INTO a FROM public.core_quiz_attempts WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR a.submitted_at IS NOT NULL THEN RETURN; END IF;
  FOR q IN
    SELECT i - 1 AS pos, cq.topic, cq.answer
    FROM generate_subscripts(a.question_ids, 1) AS i
    JOIN public.core_quiz_questions cq ON cq.id = a.question_ids[i]
  LOOP
    v_pick := a.answers ->> q.pos::text;
    v_ok := v_pick IS NOT NULL AND (a.option_orders -> q.pos ->> v_pick::int)::int = q.answer;
    IF v_ok THEN v_right := v_right + 1; END IF;
    v_cur := COALESCE(v_topics -> q.topic, '[0,0]'::jsonb);
    v_topics := v_topics || jsonb_build_object(q.topic,
      jsonb_build_array((v_cur ->> 0)::int + v_ok::int, (v_cur ->> 1)::int + 1));
  END LOOP;
  UPDATE public.core_quiz_attempts
  SET submitted_at = LEAST(now(), expires_at), score = v_right,
      passed = v_right >= 21, topic_scores = v_topics
  WHERE id = p_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public._core_quiz_grade(BIGINT) FROM PUBLIC, anon, authenticated;

-- A member's quiz state. Grades any attempt whose time ran out first.
CREATE OR REPLACE FUNCTION public._core_quiz_state(p_email TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(p_email);
  v_done INTEGER := public._core_foundations_done(v_email);
  v_approved BOOLEAN;
  v_extra INTEGER;
  v_used INTEGER;
  v_passed BOOLEAN;
  v_last RECORD;
  v_open TIMESTAMPTZ;
  v_live public.core_quiz_attempts%ROWTYPE;
  v_questions JSONB;
  r RECORD;
BEGIN
  FOR r IN SELECT id FROM public.core_quiz_attempts
           WHERE member_email = v_email AND submitted_at IS NULL AND expires_at <= now()
  LOOP PERFORM public._core_quiz_grade(r.id); END LOOP;

  SELECT roadmap_foundations_approved_at IS NOT NULL, COALESCE(core_quiz_extra_attempts, 0)
  INTO v_approved, v_extra FROM public.member_profiles WHERE email = v_email;
  v_approved := COALESCE(v_approved, false);
  v_extra := COALESCE(v_extra, 0);

  SELECT count(*), COALESCE(bool_or(passed), false) INTO v_used, v_passed
  FROM public.core_quiz_attempts WHERE member_email = v_email;

  SELECT submitted_at, passed INTO v_last FROM public.core_quiz_attempts
  WHERE member_email = v_email AND submitted_at IS NOT NULL ORDER BY attempt_no DESC LIMIT 1;
  IF v_last.submitted_at IS NOT NULL AND NOT v_last.passed THEN
    v_open := v_last.submitted_at + interval '1 day';
  END IF;

  SELECT * INTO v_live FROM public.core_quiz_attempts
  WHERE member_email = v_email AND submitted_at IS NULL ORDER BY attempt_no DESC LIMIT 1;
  IF FOUND THEN
    SELECT jsonb_agg(jsonb_build_object(
             'topic', cq.topic,
             'question', cq.question,
             'options', (SELECT jsonb_agg(cq.options[(o.v)::int + 1] ORDER BY o.n)
                         FROM jsonb_array_elements_text(v_live.option_orders -> (i - 1)) WITH ORDINALITY AS o(v, n))
           ) ORDER BY i)
    INTO v_questions
    FROM generate_subscripts(v_live.question_ids, 1) AS i
    JOIN public.core_quiz_questions cq ON cq.id = v_live.question_ids[i];
  END IF;

  RETURN jsonb_build_object(
    'eligible', v_done >= 4 OR v_approved,
    'coreDone', v_done,
    'approved', v_approved,
    'total', 30, 'passMark', 21, 'minutes', 45,
    'attemptsAllowed', 2 + v_extra,
    'attemptsUsed', v_used,
    'passed', v_passed,
    'nextOpenAt', CASE WHEN v_open > now() THEN v_open END,
    'attempts', COALESCE((SELECT jsonb_agg(jsonb_build_object('no', attempt_no, 'score', score, 'passed', passed, 'submittedAt', submitted_at, 'topics', topic_scores) ORDER BY attempt_no)
                          FROM public.core_quiz_attempts WHERE member_email = v_email AND submitted_at IS NOT NULL), '[]'::jsonb),
    'live', CASE WHEN v_live.id IS NOT NULL THEN jsonb_build_object(
      'id', v_live.id, 'no', v_live.attempt_no, 'expiresAt', v_live.expires_at, 'position', v_live.position,
      'questions', v_questions, 'answers', v_live.answers) END
  );
END;
$$;
REVOKE EXECUTE ON FUNCTION public._core_quiz_state(TEXT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_my_core_quiz()
RETURNS JSONB LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT public._core_quiz_state(auth.jwt() ->> 'email');
$$;
GRANT EXECUTE ON FUNCTION public.get_my_core_quiz() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.get_my_core_quiz() FROM PUBLIC, anon;

-- Starts the next attempt (or returns the one already running).
CREATE OR REPLACE FUNCTION public.start_my_core_quiz()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(auth.jwt() ->> 'email');
  s JSONB := public._core_quiz_state(v_email);
  v_ids INTEGER[];
  v_orders JSONB;
  k TEXT;
  n INTEGER;
BEGIN
  IF s -> 'live' <> 'null'::jsonb THEN RETURN s; END IF;
  IF NOT (s ->> 'eligible')::boolean THEN RAISE EXCEPTION 'Finish 4 Core Foundations items to unlock the quiz.'; END IF;
  IF (s ->> 'passed')::boolean THEN RAISE EXCEPTION 'You have already passed the quiz.'; END IF;
  IF (s ->> 'attemptsUsed')::int >= (s ->> 'attemptsAllowed')::int THEN
    RAISE EXCEPTION 'No attempts left. Book a 1-on-1 with your coach.';
  END IF;
  IF s ->> 'nextOpenAt' IS NOT NULL THEN RAISE EXCEPTION 'Your next attempt is not open yet.'; END IF;

  v_ids := '{}';
  FOR k, n IN SELECT key, value::int FROM jsonb_each_text(public._core_quiz_quotas()) LOOP
    v_ids := v_ids || ARRAY(SELECT id FROM public.core_quiz_questions WHERE active AND topic = k ORDER BY random() LIMIT n);
  END LOOP;
  IF array_length(v_ids, 1) IS DISTINCT FROM 30 THEN RAISE EXCEPTION 'The quiz is not ready yet. Please tell staff.'; END IF;
  v_ids := ARRAY(SELECT x FROM unnest(v_ids) AS x ORDER BY random());
  -- The inner query mentions g so it runs once per question, not once overall.
  SELECT jsonb_agg((SELECT jsonb_agg(p ORDER BY random(), g) FROM generate_series(0, 3) AS p)) INTO v_orders
  FROM generate_series(1, 30) AS g;

  INSERT INTO public.core_quiz_attempts (member_email, attempt_no, expires_at, question_ids, option_orders)
  VALUES (v_email, (s ->> 'attemptsUsed')::int + 1, now() + interval '45 minutes', v_ids, v_orders);
  RETURN public._core_quiz_state(v_email);
END;
$$;
GRANT EXECUTE ON FUNCTION public.start_my_core_quiz() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.start_my_core_quiz() FROM PUBLIC, anon;

-- Answers (or, with a NULL choice, skips) the question the member is on and
-- moves them to the next one. Only the current question can be answered, so
-- there's no going back. False once the attempt has ended or if p_index
-- isn't the current question.
CREATE OR REPLACE FUNCTION public.save_my_core_quiz_answer(p_attempt BIGINT, p_index INTEGER, p_choice INTEGER)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF p_index IS NULL OR p_index NOT BETWEEN 0 AND 29 OR (p_choice IS NOT NULL AND p_choice NOT BETWEEN 0 AND 3) THEN
    RAISE EXCEPTION 'Invalid answer.';
  END IF;
  UPDATE public.core_quiz_attempts
  SET answers = CASE WHEN p_choice IS NULL THEN answers ELSE answers || jsonb_build_object(p_index::text, p_choice) END,
      position = p_index + 1
  WHERE id = p_attempt AND member_email = lower(auth.jwt() ->> 'email')
    AND submitted_at IS NULL AND expires_at > now() AND position = p_index;
  RETURN FOUND;
END;
$$;
GRANT EXECUTE ON FUNCTION public.save_my_core_quiz_answer(BIGINT, INTEGER, INTEGER) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.save_my_core_quiz_answer(BIGINT, INTEGER, INTEGER) FROM PUBLIC, anon;

-- Submits and grades. Returns the member's state (score and per-topic
-- breakdown, never which answers were right).
CREATE OR REPLACE FUNCTION public.submit_my_core_quiz(p_attempt BIGINT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(auth.jwt() ->> 'email');
BEGIN
  IF EXISTS (SELECT 1 FROM public.core_quiz_attempts WHERE id = p_attempt AND member_email = v_email) THEN
    PERFORM public._core_quiz_grade(p_attempt);
  END IF;
  RETURN public._core_quiz_state(v_email);
END;
$$;
GRANT EXECUTE ON FUNCTION public.submit_my_core_quiz(BIGINT) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.submit_my_core_quiz(BIGINT) FROM PUBLIC, anon;

-- Staff: every member who can take the quiz or has taken it.
CREATE OR REPLACE FUNCTION public.get_core_quiz_overview()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_community_manager(auth.uid()) OR public.is_mentor(auth.uid())) THEN
    RAISE EXCEPTION 'Staff only';
  END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'email', mp.email,
      'coreDone', public._core_foundations_done(mp.email),
      'approved', mp.roadmap_foundations_approved_at IS NOT NULL,
      'attemptsAllowed', 2 + mp.core_quiz_extra_attempts,
      'attempts', COALESCE((SELECT jsonb_agg(jsonb_build_object(
          'no', a.attempt_no, 'score', a.score, 'passed', a.passed,
          'startedAt', a.started_at, 'submittedAt', a.submitted_at,
          'live', a.submitted_at IS NULL AND a.expires_at > now(),
          'topics', a.topic_scores) ORDER BY a.attempt_no)
        FROM public.core_quiz_attempts a WHERE a.member_email = mp.email), '[]'::jsonb)))
    FROM public.member_profiles mp
    WHERE mp.status <> 'Left'
      AND (public._core_foundations_done(mp.email) >= 4 OR mp.roadmap_foundations_approved_at IS NOT NULL
           OR EXISTS (SELECT 1 FROM public.core_quiz_attempts a WHERE a.member_email = mp.email))
  ), '[]'::jsonb);
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_core_quiz_overview() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.get_core_quiz_overview() FROM PUBLIC, anon;

-- Staff: one more attempt for a member (after a 1-on-1). Skips the 1-day wait.
CREATE OR REPLACE FUNCTION public.grant_core_quiz_attempt(p_email TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_community_manager(auth.uid()) OR public.is_mentor(auth.uid())) THEN
    RAISE EXCEPTION 'Staff only';
  END IF;
  UPDATE public.member_profiles SET core_quiz_extra_attempts = core_quiz_extra_attempts + 1
  WHERE email = lower(p_email);
END;
$$;
GRANT EXECUTE ON FUNCTION public.grant_core_quiz_attempt(TEXT) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.grant_core_quiz_attempt(TEXT) FROM PUBLIC, anon;

-- Foundations can't be approved until the quiz is passed. Revoking, and
-- members approved before the quiz existed, are unaffected.
CREATE OR REPLACE FUNCTION public.require_core_quiz_for_approval()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.roadmap_foundations_approved_at IS NOT NULL AND OLD.roadmap_foundations_approved_at IS NULL
     AND NOT EXISTS (SELECT 1 FROM public.core_quiz_attempts WHERE member_email = NEW.email AND passed) THEN
    RAISE EXCEPTION 'They need to pass the Core Foundations quiz before you can approve Foundations.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS require_core_quiz_for_approval ON public.member_profiles;
CREATE TRIGGER require_core_quiz_for_approval
  BEFORE UPDATE OF roadmap_foundations_approved_at ON public.member_profiles
  FOR EACH ROW EXECUTE FUNCTION public.require_core_quiz_for_approval();
