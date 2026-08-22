DROP POLICY IF EXISTS "Daily visuals are publicly readable" ON public.daily_visuals;

CREATE POLICY "Published daily visuals are readable"
ON public.daily_visuals
FOR SELECT
TO anon, authenticated
USING (puzzle_date <= ((now() AT TIME ZONE 'Europe/Ljubljana')::date));

-- Zasebni bucketi: izrecna prepoved dostopa za obiskovalce in prijavljene uporabnike.
-- Do datotek dostopa le strežnik s service_role (obide RLS) prek podpisanih povezav.
DROP POLICY IF EXISTS "Private buckets deny client select" ON storage.objects;
DROP POLICY IF EXISTS "Private buckets deny client insert" ON storage.objects;
DROP POLICY IF EXISTS "Private buckets deny client update" ON storage.objects;
DROP POLICY IF EXISTS "Private buckets deny client delete" ON storage.objects;

CREATE POLICY "Private buckets deny client select"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (bucket_id NOT IN ('dnevne-slike', 'social-assets') AND false);

CREATE POLICY "Private buckets deny client insert"
ON storage.objects
FOR INSERT
TO anon, authenticated
WITH CHECK (bucket_id NOT IN ('dnevne-slike', 'social-assets') AND false);

CREATE POLICY "Private buckets deny client update"
ON storage.objects
FOR UPDATE
TO anon, authenticated
USING (bucket_id NOT IN ('dnevne-slike', 'social-assets') AND false);

CREATE POLICY "Private buckets deny client delete"
ON storage.objects
FOR DELETE
TO anon, authenticated
USING (bucket_id NOT IN ('dnevne-slike', 'social-assets') AND false);