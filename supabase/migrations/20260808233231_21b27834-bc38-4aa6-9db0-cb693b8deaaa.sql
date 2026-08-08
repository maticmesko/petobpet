DROP POLICY IF EXISTS "daily_puzzles published read" ON public.daily_puzzles;
REVOKE ALL ON public.daily_puzzles FROM anon;
REVOKE ALL ON public.daily_puzzles FROM authenticated;
GRANT ALL ON public.daily_puzzles TO service_role;
ALTER TABLE public.daily_puzzles ENABLE ROW LEVEL SECURITY;