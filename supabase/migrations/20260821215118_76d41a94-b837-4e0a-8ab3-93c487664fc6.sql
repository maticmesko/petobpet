CREATE TABLE IF NOT EXISTS public.social_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_date date NOT NULL,
  kind text NOT NULL,
  game_key text,
  format text NOT NULL,
  title text NOT NULL,
  caption_ig text,
  caption_fb text,
  status text NOT NULL DEFAULT 'pripravljeno',
  image_path text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS social_assets_date_idx ON public.social_assets (edition_date DESC);

GRANT ALL ON public.social_assets TO service_role;
ALTER TABLE public.social_assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "social_assets_service_only" ON public.social_assets
  FOR ALL TO service_role USING (true) WITH CHECK (true);