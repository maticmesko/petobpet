
CREATE TABLE public.planinka_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text,
  size integer NOT NULL,
  peak text NOT NULL,
  checkpoints jsonb NOT NULL,
  solution jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.planinka_events TO anon;
GRANT SELECT ON public.planinka_events TO authenticated;
GRANT ALL ON public.planinka_events TO service_role;

ALTER TABLE public.planinka_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "planinka_events public read"
  ON public.planinka_events FOR SELECT
  USING (true);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER planinka_events_set_updated_at
  BEFORE UPDATE ON public.planinka_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.daily_puzzles
  ADD COLUMN planinka_event_id uuid REFERENCES public.planinka_events(id) ON DELETE SET NULL;
