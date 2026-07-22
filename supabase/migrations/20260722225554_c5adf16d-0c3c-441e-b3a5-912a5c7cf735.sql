
-- =========================
-- Helper: current puzzle date (Europe/Ljubljana, day rolls at 05:00)
-- =========================
CREATE OR REPLACE FUNCTION public.current_puzzle_date()
RETURNS date
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT (
    (now() AT TIME ZONE 'Europe/Ljubljana') - interval '5 hours'
  )::date;
$$;

CREATE OR REPLACE FUNCTION public.is_published(p_date date)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT p_date <= public.current_puzzle_date();
$$;

-- =========================
-- Content tables (admin managed)
-- =========================

-- Word bank (for Vijuga/others)
CREATE TABLE public.word_bank (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  word text NOT NULL,
  category text,
  difficulty int DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.word_bank TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.word_bank TO authenticated;
GRANT ALL ON public.word_bank TO service_role;
ALTER TABLE public.word_bank ENABLE ROW LEVEL SECURITY;
CREATE POLICY "word_bank public read" ON public.word_bank FOR SELECT USING (true);

-- Povezave: 4-word groups
CREATE TABLE public.connection_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  theme text NOT NULL,
  color text NOT NULL CHECK (color IN ('yellow','green','blue','purple')),
  words text[] NOT NULL CHECK (array_length(words, 1) = 4),
  difficulty int DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.connection_groups TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.connection_groups TO authenticated;
GRANT ALL ON public.connection_groups TO service_role;
ALTER TABLE public.connection_groups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "connection_groups public read" ON public.connection_groups FOR SELECT USING (true);

-- Časovnica items
CREATE TABLE public.timeline_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  year int NOT NULL,
  fact text,
  category text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.timeline_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.timeline_items TO authenticated;
GRANT ALL ON public.timeline_items TO service_role;
ALTER TABLE public.timeline_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "timeline_items public read" ON public.timeline_items FOR SELECT USING (true);

-- Vijuga puzzles (5x5 letter grid + words with paths)
CREATE TABLE public.wend_puzzles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  theme text NOT NULL,
  grid text[] NOT NULL, -- 25 letters row-major
  words jsonb NOT NULL, -- [{word, path:[[r,c],...]}]
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.wend_puzzles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wend_puzzles TO authenticated;
GRANT ALL ON public.wend_puzzles TO service_role;
ALTER TABLE public.wend_puzzles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "wend public read" ON public.wend_puzzles FOR SELECT USING (true);

-- Planinka puzzles (7x7 + numbered points + solution path + peak name)
CREATE TABLE public.zip_puzzles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  peak_name text NOT NULL,
  size int NOT NULL DEFAULT 7,
  points jsonb NOT NULL, -- [{n:1,r,c},{n:2,r,c},...]
  solution jsonb NOT NULL, -- [[r,c],...] full path covering grid
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.zip_puzzles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.zip_puzzles TO authenticated;
GRANT ALL ON public.zip_puzzles TO service_role;
ALTER TABLE public.zip_puzzles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "zip public read" ON public.zip_puzzles FOR SELECT USING (true);

-- FLUX boards (5x5 initial state)
CREATE TABLE public.flux_boards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  size int NOT NULL DEFAULT 5,
  initial boolean[] NOT NULL, -- 25 bools row-major
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.flux_boards TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.flux_boards TO authenticated;
GRANT ALL ON public.flux_boards TO service_role;
ALTER TABLE public.flux_boards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "flux public read" ON public.flux_boards FOR SELECT USING (true);

-- Praise lines (365 rotation)
CREATE TABLE public.praise_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day_of_year int UNIQUE, -- 1..366; NULL for generic
  kind text NOT NULL DEFAULT 'quote', -- 'quote' or 'praise'
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.praise_lines TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.praise_lines TO authenticated;
GRANT ALL ON public.praise_lines TO service_role;
ALTER TABLE public.praise_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "praise public read" ON public.praise_lines FOR SELECT USING (true);

-- =========================
-- Daily calendar
-- =========================
CREATE TABLE public.daily_puzzles (
  puzzle_date date PRIMARY KEY,
  povezave_group_ids uuid[] NOT NULL,
  timeline_item_ids uuid[] NOT NULL,
  wend_puzzle_id uuid NOT NULL REFERENCES public.wend_puzzles(id),
  flux_board_id uuid NOT NULL REFERENCES public.flux_boards(id),
  zip_puzzle_id uuid NOT NULL REFERENCES public.zip_puzzles(id),
  quote_id uuid REFERENCES public.praise_lines(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.daily_puzzles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_puzzles TO authenticated;
GRANT ALL ON public.daily_puzzles TO service_role;
ALTER TABLE public.daily_puzzles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "daily_puzzles published read" ON public.daily_puzzles
  FOR SELECT USING (public.is_published(puzzle_date));

-- =========================
-- Anonymous players & plays
-- =========================
CREATE TABLE public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nickname text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.players TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.players TO authenticated;
GRANT ALL ON public.players TO service_role;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "players insert" ON public.players FOR INSERT WITH CHECK (true);
CREATE POLICY "players read self" ON public.players FOR SELECT USING (true);
CREATE POLICY "players update self" ON public.players FOR UPDATE USING (true) WITH CHECK (true);

CREATE TYPE public.game_type AS ENUM ('povezave','casovnica','vijuga','flux','planinka');

CREATE TABLE public.plays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  puzzle_date date NOT NULL,
  game public.game_type NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  duration_ms int,
  penalty_ms int NOT NULL DEFAULT 0,
  mistakes int NOT NULL DEFAULT 0,
  hints_used int NOT NULL DEFAULT 0,
  solved boolean NOT NULL DEFAULT false,
  gave_up boolean NOT NULL DEFAULT false,
  raw jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (player_id, puzzle_date, game)
);
GRANT SELECT, INSERT, UPDATE ON public.plays TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plays TO authenticated;
GRANT ALL ON public.plays TO service_role;
ALTER TABLE public.plays ENABLE ROW LEVEL SECURITY;
CREATE POLICY "plays public read" ON public.plays FOR SELECT USING (true);
CREATE POLICY "plays insert any" ON public.plays FOR INSERT WITH CHECK (true);
CREATE POLICY "plays update own row" ON public.plays FOR UPDATE USING (true) WITH CHECK (true);

CREATE INDEX plays_date_game_idx ON public.plays (puzzle_date, game);
CREATE INDEX plays_player_idx ON public.plays (player_id);

-- Streaks per player
CREATE TABLE public.streaks (
  player_id uuid PRIMARY KEY REFERENCES public.players(id) ON DELETE CASCADE,
  current_streak int NOT NULL DEFAULT 0,
  longest_streak int NOT NULL DEFAULT 0,
  last_perfect_date date,
  freezes_left int NOT NULL DEFAULT 1,
  freezes_week int, -- ISO week for freeze reset
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.streaks TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.streaks TO authenticated;
GRANT ALL ON public.streaks TO service_role;
ALTER TABLE public.streaks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "streaks read all" ON public.streaks FOR SELECT USING (true);
CREATE POLICY "streaks upsert" ON public.streaks FOR INSERT WITH CHECK (true);
CREATE POLICY "streaks update" ON public.streaks FOR UPDATE USING (true) WITH CHECK (true);
