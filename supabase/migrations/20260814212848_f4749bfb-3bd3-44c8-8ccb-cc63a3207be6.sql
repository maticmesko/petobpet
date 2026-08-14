ALTER TABLE public.planinka_events
  ADD COLUMN IF NOT EXISTS blocked jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS walls jsonb NOT NULL DEFAULT '[]'::jsonb;