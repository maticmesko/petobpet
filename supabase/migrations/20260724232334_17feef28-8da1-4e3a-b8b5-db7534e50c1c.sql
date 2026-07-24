CREATE TABLE public.song_pool (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist text NOT NULL,
  title text NOT NULL,
  category text,
  difficulty text,
  played_on date,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.song_pool TO service_role;
ALTER TABLE public.song_pool ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.daily_song (
  puzzle_date date PRIMARY KEY,
  title text NOT NULL,
  artist text NOT NULL,
  preview_url text NOT NULL,
  artwork_url text,
  itunes_track_id bigint,
  category text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.daily_song TO anon, authenticated;
GRANT ALL ON public.daily_song TO service_role;
ALTER TABLE public.daily_song ENABLE ROW LEVEL SECURITY;

CREATE POLICY "daily_song read published"
  ON public.daily_song
  FOR SELECT
  TO anon, authenticated
  USING (puzzle_date <= (now() AT TIME ZONE 'Europe/Ljubljana')::date);

CREATE TRIGGER touch_daily_song_updated_at
  BEFORE UPDATE ON public.daily_song
  FOR EACH ROW EXECUTE FUNCTION private.tg_touch_updated_at();

-- Dodaj 'odmev' v enum game_type (uporabljen v plays.game)
ALTER TYPE public.game_type ADD VALUE IF NOT EXISTS 'odmev';

-- Dodaj 'odmev' v check constraint za group_game_results.game_key
ALTER TABLE public.group_game_results DROP CONSTRAINT IF EXISTS group_game_results_game_key_check;
ALTER TABLE public.group_game_results
  ADD CONSTRAINT group_game_results_game_key_check
  CHECK (game_key = ANY (ARRAY['povezave','casovnica','vijuga','flux','planinka','odmev']));