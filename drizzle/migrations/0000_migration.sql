DROP POLICY IF EXISTS "word_bank public read" ON public.word_bank;
DROP POLICY IF EXISTS "praise public read" ON public.praise_lines;
DROP POLICY IF EXISTS "public read editorial notes" ON public.editorial_notes;
DROP POLICY IF EXISTS "Private buckets deny client select" ON storage.objects;
DROP POLICY IF EXISTS "Private buckets deny client insert" ON storage.objects;
DROP POLICY IF EXISTS "Private buckets deny client update" ON storage.objects;
DROP POLICY IF EXISTS "Private buckets deny client delete" ON storage.objects;