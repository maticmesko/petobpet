CREATE TABLE public.puzzle_disables (
  game_key text NOT NULL,
  puzzle_date date NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (game_key, puzzle_date)
);

GRANT ALL ON public.puzzle_disables TO service_role;

ALTER TABLE public.puzzle_disables ENABLE ROW LEVEL SECURITY;

INSERT INTO public.optional_game_settings (game_key, is_visible, weekdays, dates)
VALUES
  ('flux', false, '{}', '{}'),
  ('mini', false, '{}', '{}'),
  ('midi', false, '{}', '{}'),
  ('skandi', false, '{}', '{}')
ON CONFLICT (game_key) DO UPDATE SET is_visible = false, updated_at = now();

INSERT INTO public.optional_game_settings (game_key, is_visible, weekdays, dates)
VALUES
  ('povezave', true, '{}', '{}'),
  ('casovnica', true, '{}', '{}'),
  ('vijuga', true, '{}', '{}'),
  ('odmev', true, '{}', '{}'),
  ('planinka', true, '{}', '{}')
ON CONFLICT (game_key) DO NOTHING;