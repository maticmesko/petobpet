CREATE TABLE public.crossword_schedule (
  puzzle_date date NOT NULL,
  variant text NOT NULL CHECK (variant IN ('mini','midi','skandi')),
  crossword_id uuid NOT NULL REFERENCES public.crossword_puzzles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (puzzle_date, variant)
);

GRANT ALL ON public.crossword_schedule TO service_role;

ALTER TABLE public.crossword_schedule ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER crossword_schedule_touch
BEFORE UPDATE ON public.crossword_schedule
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX crossword_schedule_crossword_idx ON public.crossword_schedule(crossword_id);

INSERT INTO public.crossword_schedule (puzzle_date, variant, crossword_id)
SELECT publication_date, variant, id
FROM public.crossword_puzzles
WHERE publication_date IS NOT NULL
ON CONFLICT (puzzle_date, variant) DO NOTHING;