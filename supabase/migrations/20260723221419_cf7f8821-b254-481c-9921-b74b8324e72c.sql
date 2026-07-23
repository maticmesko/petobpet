CREATE TABLE public.editorial_notes (
  md text PRIMARY KEY CHECK (md ~ '^[0-9]{2}-[0-9]{2}$'),
  tag text,
  occasion text,
  note text NOT NULL,
  theme text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.editorial_notes TO anon, authenticated;
GRANT ALL ON public.editorial_notes TO service_role;
ALTER TABLE public.editorial_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read editorial notes" ON public.editorial_notes
  FOR SELECT TO anon, authenticated USING (true);
CREATE TRIGGER touch_editorial_notes_updated_at
  BEFORE UPDATE ON public.editorial_notes
  FOR EACH ROW EXECUTE FUNCTION public.tg_touch_updated_at();