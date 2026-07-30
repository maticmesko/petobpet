-- 1) Stanje niza
CREATE TABLE public.player_streaks (
  player_id uuid PRIMARY KEY,
  user_id uuid,
  current_streak integer NOT NULL DEFAULT 0,
  longest_streak integer NOT NULL DEFAULT 0,
  last_qualified_edition_id date,
  last_accounted_edition_id date,
  total_active_days integer NOT NULL DEFAULT 0,
  streak_pauses_available integer NOT NULL DEFAULT 0,
  pauses_awarded_total integer NOT NULL DEFAULT 0,
  active_days_since_pause_award integer NOT NULL DEFAULT 0,
  streak_state text NOT NULL DEFAULT 'active',
  last_repair_used_edition_id date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.player_streaks TO service_role;
ALTER TABLE public.player_streaks ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX player_streaks_user_id_key ON public.player_streaks(user_id) WHERE user_id IS NOT NULL;

-- 2) Dnevne kvalifikacije (idempotenca)
CREATE TABLE public.streak_qualifications (
  player_id uuid NOT NULL,
  edition_id date NOT NULL,
  game text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, edition_id)
);
GRANT ALL ON public.streak_qualifications TO service_role;
ALTER TABLE public.streak_qualifications ENABLE ROW LEVEL SECURITY;

-- 3) Analitika
CREATE TABLE public.streak_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL,
  event text NOT NULL,
  edition_id date NOT NULL,
  current_streak integer,
  pauses_available integer,
  game text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.streak_events TO service_role;
ALTER TABLE public.streak_events ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX streak_events_unique_per_edition
  ON public.streak_events(player_id, edition_id, event);

-- 4) Atomarna kvalifikacija
CREATE OR REPLACE FUNCTION public.streak_qualify(
  p_player_id uuid,
  p_edition date,
  p_game text,
  p_user_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inserted boolean := false;
  s public.player_streaks%ROWTYPE;
  v_gap integer;
  v_missed integer;
  v_outcome text := 'continued';
  v_pause_awarded boolean := false;
  v_milestone integer := NULL;
  v_new_current integer;
BEGIN
  INSERT INTO public.streak_qualifications (player_id, edition_id, game)
  VALUES (p_player_id, p_edition, p_game)
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_gap = ROW_COUNT;
  v_inserted := v_gap > 0;

  INSERT INTO public.player_streaks (player_id, user_id)
  VALUES (p_player_id, p_user_id)
  ON CONFLICT (player_id) DO NOTHING;

  SELECT * INTO s FROM public.player_streaks WHERE player_id = p_player_id FOR UPDATE;

  IF p_user_id IS NOT NULL AND s.user_id IS DISTINCT FROM p_user_id THEN
    UPDATE public.player_streaks SET user_id = p_user_id
    WHERE player_id = p_player_id
      AND NOT EXISTS (SELECT 1 FROM public.player_streaks x WHERE x.user_id = p_user_id);
    s.user_id := p_user_id;
  END IF;

  IF NOT v_inserted THEN
    RETURN jsonb_build_object(
      'changed', false, 'outcome', 'already',
      'current', s.current_streak, 'longest', s.longest_streak,
      'pauses', s.streak_pauses_available, 'totalActiveDays', s.total_active_days,
      'state', s.streak_state, 'pauseAwarded', false, 'milestone', NULL
    );
  END IF;

  IF s.last_accounted_edition_id IS NULL OR s.current_streak <= 0 THEN
    v_new_current := 1;
    v_outcome := CASE WHEN s.total_active_days > 0 THEN 'restarted' ELSE 'started' END;
  ELSE
    v_gap := p_edition - s.last_accounted_edition_id;
    IF v_gap <= 0 THEN
      v_new_current := s.current_streak;
      v_outcome := 'already';
    ELSIF v_gap = 1 THEN
      v_new_current := s.current_streak + 1;
      v_outcome := 'continued';
    ELSE
      v_missed := v_gap - 1;
      IF v_missed <= s.streak_pauses_available THEN
        s.streak_pauses_available := s.streak_pauses_available - v_missed;
        v_new_current := s.current_streak + 1;
        v_outcome := 'paused';
      ELSIF v_missed = 1
        AND s.streak_pauses_available = 0
        AND s.current_streak >= 3
        AND (s.last_repair_used_edition_id IS NULL OR (p_edition - s.last_repair_used_edition_id) >= 30)
      THEN
        s.last_repair_used_edition_id := p_edition;
        v_new_current := s.current_streak + 1;
        v_outcome := 'repaired';
      ELSE
        v_new_current := 1;
        v_outcome := 'restarted';
      END IF;
    END IF;
  END IF;

  s.current_streak := v_new_current;
  s.longest_streak := GREATEST(s.longest_streak, v_new_current);
  s.total_active_days := s.total_active_days + 1;
  s.last_qualified_edition_id := p_edition;
  s.last_accounted_edition_id := p_edition;
  s.streak_state := CASE WHEN v_outcome = 'paused' THEN 'protected' ELSE 'active' END;

  -- Podelitev premorov
  IF s.pauses_awarded_total = 0 THEN
    IF s.current_streak >= 3 AND s.streak_pauses_available < 2 THEN
      s.streak_pauses_available := s.streak_pauses_available + 1;
      s.pauses_awarded_total := 1;
      s.active_days_since_pause_award := 0;
      v_pause_awarded := true;
    END IF;
  ELSE
    s.active_days_since_pause_award := LEAST(5, s.active_days_since_pause_award + 1);
    IF s.active_days_since_pause_award >= 5 AND s.streak_pauses_available < 2 THEN
      s.streak_pauses_available := s.streak_pauses_available + 1;
      s.pauses_awarded_total := s.pauses_awarded_total + 1;
      s.active_days_since_pause_award := 0;
      v_pause_awarded := true;
    END IF;
  END IF;

  IF s.current_streak IN (5, 10, 25, 50, 100, 365) THEN
    v_milestone := s.current_streak;
  END IF;

  UPDATE public.player_streaks SET
    current_streak = s.current_streak,
    longest_streak = s.longest_streak,
    total_active_days = s.total_active_days,
    last_qualified_edition_id = s.last_qualified_edition_id,
    last_accounted_edition_id = s.last_accounted_edition_id,
    streak_pauses_available = s.streak_pauses_available,
    pauses_awarded_total = s.pauses_awarded_total,
    active_days_since_pause_award = s.active_days_since_pause_award,
    streak_state = s.streak_state,
    last_repair_used_edition_id = s.last_repair_used_edition_id,
    updated_at = now()
  WHERE player_id = p_player_id;

  INSERT INTO public.streak_events (player_id, event, edition_id, current_streak, pauses_available, game)
  VALUES (p_player_id, 'streak_qualified', p_edition, s.current_streak, s.streak_pauses_available, p_game)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.streak_events (player_id, event, edition_id, current_streak, pauses_available, game)
  VALUES (
    p_player_id,
    CASE v_outcome
      WHEN 'paused' THEN 'streak_pause_used'
      WHEN 'repaired' THEN 'streak_repaired'
      WHEN 'restarted' THEN 'streak_restarted'
      ELSE 'streak_continued'
    END,
    p_edition, s.current_streak, s.streak_pauses_available, p_game)
  ON CONFLICT DO NOTHING;

  IF v_pause_awarded THEN
    INSERT INTO public.streak_events (player_id, event, edition_id, current_streak, pauses_available, game)
    VALUES (p_player_id, 'streak_pause_awarded', p_edition, s.current_streak, s.streak_pauses_available, p_game)
    ON CONFLICT DO NOTHING;
  END IF;

  IF v_milestone IS NOT NULL THEN
    INSERT INTO public.streak_events (player_id, event, edition_id, current_streak, pauses_available, game)
    VALUES (p_player_id, 'streak_milestone_reached', p_edition, s.current_streak, s.streak_pauses_available, p_game)
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN jsonb_build_object(
    'changed', true, 'outcome', v_outcome,
    'current', s.current_streak, 'longest', s.longest_streak,
    'pauses', s.streak_pauses_available, 'totalActiveDays', s.total_active_days,
    'state', s.streak_state, 'pauseAwarded', v_pause_awarded, 'milestone', v_milestone
  );
END;
$$;

REVOKE ALL ON FUNCTION public.streak_qualify(uuid, date, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.streak_qualify(uuid, date, text, uuid) TO service_role;

-- 5) Preračun za obstoječe igralce iz zgodovine odigranih iger
DO $backfill$
DECLARE
  r RECORD;
  d date;
  prev date;
  cur integer;
  best integer;
  total integer;
  today date := (now() AT TIME ZONE 'Europe/Ljubljana' - interval '5 hours')::date;
  awarded integer;
BEGIN
  FOR r IN
    SELECT player_id, array_agg(DISTINCT puzzle_date ORDER BY puzzle_date) AS days
    FROM public.plays
    WHERE completed_at IS NOT NULL AND game <> 'flux'
    GROUP BY player_id
  LOOP
    prev := NULL; cur := 0; best := 0; total := 0;
    FOREACH d IN ARRAY r.days LOOP
      total := total + 1;
      IF prev IS NOT NULL AND d - prev = 1 THEN cur := cur + 1; ELSE cur := 1; END IF;
      IF cur > best THEN best := cur; END IF;
      prev := d;
      INSERT INTO public.streak_qualifications (player_id, edition_id, game)
      VALUES (r.player_id, d, 'backfill') ON CONFLICT DO NOTHING;
    END LOOP;

    -- Niz velja naprej, če je zadnji aktivni dan danes ali včeraj (sicer nov niz)
    IF prev IS NULL OR today - prev > 1 THEN cur := 0; END IF;

    awarded := CASE WHEN total >= 3 THEN LEAST(2, 1 + (total - 3) / 5) ELSE 0 END;

    INSERT INTO public.player_streaks (
      player_id, current_streak, longest_streak, last_qualified_edition_id,
      last_accounted_edition_id, total_active_days, streak_pauses_available,
      pauses_awarded_total, active_days_since_pause_award, streak_state
    ) VALUES (
      r.player_id, cur, best, prev, prev, total, awarded,
      CASE WHEN total >= 3 THEN 1 + (total - 3) / 5 ELSE 0 END,
      CASE WHEN total >= 3 THEN (total - 3) % 5 ELSE 0 END,
      'active'
    )
    ON CONFLICT (player_id) DO NOTHING;
  END LOOP;
END;
$backfill$;