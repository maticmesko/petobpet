CREATE TABLE public.crossword_puzzles (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  variant text NOT NULL CHECK (variant IN ('mini','midi','skandi')),
  slug text,
  title text NOT NULL DEFAULT '',
  rows integer NOT NULL,
  cols integer NOT NULL,
  pattern jsonb NOT NULL,
  solution jsonb NOT NULL,
  entries jsonb NOT NULL,
  publication_date date,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX crossword_puzzles_variant_date_idx ON public.crossword_puzzles (variant, publication_date) WHERE publication_date IS NOT NULL;
CREATE INDEX crossword_puzzles_variant_idx ON public.crossword_puzzles (variant);

GRANT ALL ON public.crossword_puzzles TO service_role;
ALTER TABLE public.crossword_puzzles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.optional_game_settings (
  game_key text NOT NULL PRIMARY KEY,
  is_visible boolean NOT NULL DEFAULT true,
  weekdays smallint[] NOT NULL DEFAULT '{}',
  dates date[] NOT NULL DEFAULT '{}',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT ALL ON public.optional_game_settings TO service_role;
ALTER TABLE public.optional_game_settings ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER crossword_puzzles_touch BEFORE UPDATE ON public.crossword_puzzles
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER optional_game_settings_touch BEFORE UPDATE ON public.optional_game_settings
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.optional_game_settings (game_key, is_visible)
VALUES ('flux', true), ('mini', true), ('midi', true), ('skandi', true)
ON CONFLICT (game_key) DO NOTHING;