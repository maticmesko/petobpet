CREATE TABLE public.daily_visuals (
  puzzle_date date PRIMARY KEY,
  image_url text NOT NULL,
  alt text,
  caption text,
  occasion text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.daily_visuals TO anon;
GRANT SELECT ON public.daily_visuals TO authenticated;
GRANT ALL ON public.daily_visuals TO service_role;

ALTER TABLE public.daily_visuals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Daily visuals are publicly readable"
ON public.daily_visuals FOR SELECT
TO anon, authenticated
USING (true);

CREATE TRIGGER daily_visuals_touch_updated_at
BEFORE UPDATE ON public.daily_visuals
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();