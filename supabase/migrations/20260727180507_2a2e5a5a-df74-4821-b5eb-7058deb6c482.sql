
-- 1. Clean up existing duplicates: keep earliest puzzle_date, NULL the column on later rows
DO $$
DECLARE
  col text;
  cols text[] := ARRAY['povezave_event_id','casovnica_event_id','vijuga_event_id','planinka_event_id'];
BEGIN
  FOREACH col IN ARRAY cols LOOP
    EXECUTE format($f$
      WITH ranked AS (
        SELECT puzzle_date, %I AS eid,
               row_number() OVER (PARTITION BY %I ORDER BY puzzle_date ASC) AS rn
        FROM public.daily_puzzles
        WHERE %I IS NOT NULL
      )
      UPDATE public.daily_puzzles dp
      SET %I = NULL
      FROM ranked r
      WHERE dp.puzzle_date = r.puzzle_date AND r.rn > 1;
    $f$, col, col, col, col);
  END LOOP;
END $$;

-- daily_song duplicates on itunes_track_id (none currently, but be safe)
WITH ranked AS (
  SELECT puzzle_date, itunes_track_id,
         row_number() OVER (PARTITION BY itunes_track_id ORDER BY puzzle_date ASC) AS rn
  FROM public.daily_song
  WHERE itunes_track_id IS NOT NULL
)
DELETE FROM public.daily_song ds
USING ranked r
WHERE ds.puzzle_date = r.puzzle_date AND r.rn > 1;

-- 2. Unique partial indexes (hard DB guarantee)
CREATE UNIQUE INDEX IF NOT EXISTS daily_puzzles_povezave_uniq  ON public.daily_puzzles (povezave_event_id)  WHERE povezave_event_id  IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS daily_puzzles_casovnica_uniq ON public.daily_puzzles (casovnica_event_id) WHERE casovnica_event_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS daily_puzzles_vijuga_uniq    ON public.daily_puzzles (vijuga_event_id)    WHERE vijuga_event_id    IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS daily_puzzles_planinka_uniq  ON public.daily_puzzles (planinka_event_id)  WHERE planinka_event_id  IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS daily_song_itunes_uniq       ON public.daily_song (itunes_track_id)       WHERE itunes_track_id    IS NOT NULL;
