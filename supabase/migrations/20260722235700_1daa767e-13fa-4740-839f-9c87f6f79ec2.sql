
-- POVEZAVE EVENTS
CREATE TABLE public.povezave_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  groups jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.povezave_events TO anon, authenticated;
GRANT ALL ON public.povezave_events TO service_role;
ALTER TABLE public.povezave_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read povezave_events" ON public.povezave_events FOR SELECT USING (true);

-- CASOVNICA EVENTS
CREATE TABLE public.casovnica_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  theme text NOT NULL,
  icon text NOT NULL DEFAULT '📅',
  items jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.casovnica_events TO anon, authenticated;
GRANT ALL ON public.casovnica_events TO service_role;
ALTER TABLE public.casovnica_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read casovnica_events" ON public.casovnica_events FOR SELECT USING (true);

-- VIJUGA EVENTS
CREATE TABLE public.vijuga_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  theme text NOT NULL,
  icon text NOT NULL DEFAULT '〰️',
  word_pool text[] NOT NULL,
  grid_size int NOT NULL DEFAULT 6,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.vijuga_events TO anon, authenticated;
GRANT ALL ON public.vijuga_events TO service_role;
ALTER TABLE public.vijuga_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read vijuga_events" ON public.vijuga_events FOR SELECT USING (true);

-- PLANINKA EVENTS
CREATE TABLE public.planinka_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  size int NOT NULL DEFAULT 7,
  points jsonb NOT NULL,
  solution jsonb NOT NULL,
  peak_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.planinka_events TO anon, authenticated;
GRANT ALL ON public.planinka_events TO service_role;
ALTER TABLE public.planinka_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read planinka_events" ON public.planinka_events FOR SELECT USING (true);

-- DAILY_PUZZLES: dodaj *_event_id
ALTER TABLE public.daily_puzzles
  ADD COLUMN IF NOT EXISTS povezave_event_id uuid REFERENCES public.povezave_events(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS casovnica_event_id uuid REFERENCES public.casovnica_events(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS vijuga_event_id uuid REFERENCES public.vijuga_events(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS planinka_event_id uuid REFERENCES public.planinka_events(id) ON DELETE SET NULL;

-- updated_at triggers
CREATE OR REPLACE FUNCTION public.tg_touch_updated_at() RETURNS trigger AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER tg_povezave_events_updated BEFORE UPDATE ON public.povezave_events
  FOR EACH ROW EXECUTE FUNCTION public.tg_touch_updated_at();
CREATE TRIGGER tg_casovnica_events_updated BEFORE UPDATE ON public.casovnica_events
  FOR EACH ROW EXECUTE FUNCTION public.tg_touch_updated_at();
CREATE TRIGGER tg_vijuga_events_updated BEFORE UPDATE ON public.vijuga_events
  FOR EACH ROW EXECUTE FUNCTION public.tg_touch_updated_at();
CREATE TRIGGER tg_planinka_events_updated BEFORE UPDATE ON public.planinka_events
  FOR EACH ROW EXECUTE FUNCTION public.tg_touch_updated_at();
