DROP POLICY IF EXISTS "players read self" ON public.players;
DROP POLICY IF EXISTS "plays public read" ON public.plays;
DROP POLICY IF EXISTS "streaks read all" ON public.streaks;

REVOKE SELECT ON public.players FROM anon, authenticated;
REVOKE SELECT ON public.plays FROM anon, authenticated;
REVOKE SELECT ON public.streaks FROM anon, authenticated;