
-- 1) Counters table (one row per game type)
CREATE TABLE public.puzzle_number_counters (
  game_type TEXT PRIMARY KEY,
  last_number INTEGER NOT NULL DEFAULT 0 CHECK (last_number >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.puzzle_number_counters TO service_role;
ALTER TABLE public.puzzle_number_counters ENABLE ROW LEVEL SECURITY;
-- (no policies for anon/authenticated → no access)

INSERT INTO public.puzzle_number_counters (game_type) VALUES
  ('povezave'), ('casovnica'), ('vijuga'), ('planinka'), ('odmev');

-- 2) Archive entries
CREATE TABLE public.puzzle_archive_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_type TEXT NOT NULL CHECK (game_type IN ('povezave','casovnica','vijuga','planinka','odmev')),
  puzzle_id TEXT NOT NULL,
  puzzle_number INTEGER NOT NULL CHECK (puzzle_number > 0),
  publication_date DATE,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('draft','scheduled','published','archived','unpublished')),
  title TEXT,
  theme TEXT,
  first_published_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (game_type, puzzle_number),
  UNIQUE (game_type, puzzle_id)
);
CREATE INDEX puzzle_archive_entries_game_pubdate_idx
  ON public.puzzle_archive_entries (game_type, publication_date);

GRANT ALL ON public.puzzle_archive_entries TO service_role;
ALTER TABLE public.puzzle_archive_entries ENABLE ROW LEVEL SECURITY;
-- (no policies → only service_role bypass applies)

CREATE OR REPLACE FUNCTION public.puzzle_archive_touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER puzzle_archive_entries_touch
BEFORE UPDATE ON public.puzzle_archive_entries
FOR EACH ROW EXECUTE FUNCTION public.puzzle_archive_touch_updated_at();

CREATE TRIGGER puzzle_number_counters_touch
BEFORE UPDATE ON public.puzzle_number_counters
FOR EACH ROW EXECUTE FUNCTION public.puzzle_archive_touch_updated_at();

-- 3) Atomic assignment RPC
CREATE OR REPLACE FUNCTION public.assign_puzzle_number(
  p_game_type TEXT,
  p_puzzle_id TEXT,
  p_publication_date DATE,
  p_title TEXT DEFAULT NULL,
  p_theme TEXT DEFAULT NULL,
  p_status TEXT DEFAULT 'scheduled'
)
RETURNS TABLE (puzzle_number INTEGER, first_time BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_number INTEGER;
  v_next INTEGER;
  v_today DATE := (now() AT TIME ZONE 'Europe/Ljubljana')::DATE;
  v_effective_status TEXT := COALESCE(p_status, 'scheduled');
BEGIN
  IF p_game_type NOT IN ('povezave','casovnica','vijuga','planinka','odmev') THEN
    RAISE EXCEPTION 'invalid game_type: %', p_game_type;
  END IF;

  -- Auto-upgrade to 'published' when publication date is today or past.
  IF p_publication_date IS NOT NULL AND p_publication_date <= v_today AND v_effective_status = 'scheduled' THEN
    v_effective_status := 'published';
  END IF;

  SELECT pae.puzzle_number INTO v_existing_number
  FROM public.puzzle_archive_entries pae
  WHERE pae.game_type = p_game_type AND pae.puzzle_id = p_puzzle_id
  FOR UPDATE;

  IF FOUND THEN
    UPDATE public.puzzle_archive_entries
    SET publication_date = COALESCE(p_publication_date, publication_date),
        title = COALESCE(p_title, title),
        theme = COALESCE(p_theme, theme),
        status = CASE
          WHEN v_effective_status = 'published' AND status <> 'published' THEN 'published'
          WHEN status IN ('archived','unpublished') THEN status
          ELSE v_effective_status
        END,
        first_published_at = CASE
          WHEN first_published_at IS NULL AND v_effective_status = 'published'
            THEN now()
          ELSE first_published_at
        END
    WHERE game_type = p_game_type AND puzzle_id = p_puzzle_id;
    puzzle_number := v_existing_number;
    first_time := FALSE;
    RETURN NEXT;
    RETURN;
  END IF;

  UPDATE public.puzzle_number_counters
  SET last_number = last_number + 1
  WHERE game_type = p_game_type
  RETURNING last_number INTO v_next;

  IF NOT FOUND THEN
    INSERT INTO public.puzzle_number_counters (game_type, last_number)
    VALUES (p_game_type, 1)
    RETURNING last_number INTO v_next;
  END IF;

  INSERT INTO public.puzzle_archive_entries (
    game_type, puzzle_id, puzzle_number, publication_date, status,
    title, theme, first_published_at
  ) VALUES (
    p_game_type, p_puzzle_id, v_next, p_publication_date, v_effective_status,
    p_title, p_theme,
    CASE WHEN v_effective_status = 'published' THEN now() ELSE NULL END
  );

  puzzle_number := v_next;
  first_time := TRUE;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_puzzle_number(TEXT, TEXT, DATE, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_puzzle_number(TEXT, TEXT, DATE, TEXT, TEXT, TEXT) TO service_role;

-- 4) Backfill existing puzzles chronologically.
-- Povezave / Časovnica / Vijuga / Planinka: from event tables joined to daily_puzzles.
DO $$
DECLARE
  r RECORD;
  v_num INTEGER;
BEGIN
  -- POVEZAVE
  FOR r IN
    SELECT e.id::TEXT AS pid, MIN(dp.puzzle_date) AS pub_date, e.created_at, e.name AS title,
           (SELECT string_agg(COALESCE(g->>'category', g->>'name', g->>'theme',''), ', ')
            FROM jsonb_array_elements(e.groups) g) AS theme
    FROM public.povezave_events e
    JOIN public.daily_puzzles dp ON dp.povezave_event_id = e.id
    GROUP BY e.id, e.created_at, e.name, e.groups
    ORDER BY MIN(dp.puzzle_date) ASC, e.created_at ASC, e.id ASC
  LOOP
    SELECT (assign_puzzle_number('povezave', r.pid, r.pub_date, r.title, r.theme, 'published')).puzzle_number INTO v_num;
  END LOOP;

  -- CASOVNICA
  FOR r IN
    SELECT e.id::TEXT AS pid, MIN(dp.puzzle_date) AS pub_date, e.created_at, e.theme AS title, e.theme AS theme
    FROM public.casovnica_events e
    JOIN public.daily_puzzles dp ON dp.casovnica_event_id = e.id
    GROUP BY e.id, e.created_at, e.theme
    ORDER BY MIN(dp.puzzle_date) ASC, e.created_at ASC, e.id ASC
  LOOP
    SELECT (assign_puzzle_number('casovnica', r.pid, r.pub_date, r.title, r.theme, 'published')).puzzle_number INTO v_num;
  END LOOP;

  -- VIJUGA
  FOR r IN
    SELECT e.id::TEXT AS pid, MIN(dp.puzzle_date) AS pub_date, e.created_at, e.theme AS title, e.theme AS theme
    FROM public.vijuga_events e
    JOIN public.daily_puzzles dp ON dp.vijuga_event_id = e.id
    GROUP BY e.id, e.created_at, e.theme
    ORDER BY MIN(dp.puzzle_date) ASC, e.created_at ASC, e.id ASC
  LOOP
    SELECT (assign_puzzle_number('vijuga', r.pid, r.pub_date, r.title, r.theme, 'published')).puzzle_number INTO v_num;
  END LOOP;

  -- PLANINKA
  FOR r IN
    SELECT e.id::TEXT AS pid, MIN(dp.puzzle_date) AS pub_date, e.created_at,
           COALESCE(e.name, e.peak) AS title, e.peak AS theme
    FROM public.planinka_events e
    JOIN public.daily_puzzles dp ON dp.planinka_event_id = e.id
    GROUP BY e.id, e.created_at, e.name, e.peak
    ORDER BY MIN(dp.puzzle_date) ASC, e.created_at ASC, e.id ASC
  LOOP
    SELECT (assign_puzzle_number('planinka', r.pid, r.pub_date, r.title, r.theme, 'published')).puzzle_number INTO v_num;
  END LOOP;

  -- ODMEV (daily_song by date)
  FOR r IN
    SELECT COALESCE(itunes_track_id::TEXT, 'date:' || puzzle_date::TEXT) AS pid,
           puzzle_date AS pub_date,
           created_at,
           (artist || ' — ' || title) AS title,
           category AS theme
    FROM public.daily_song
    ORDER BY puzzle_date ASC, created_at ASC
  LOOP
    SELECT (assign_puzzle_number('odmev', r.pid, r.pub_date, r.title, r.theme, 'published')).puzzle_number INTO v_num;
  END LOOP;
END $$;
