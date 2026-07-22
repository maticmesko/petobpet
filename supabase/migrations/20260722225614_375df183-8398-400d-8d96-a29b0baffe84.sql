
-- Drop permissive write policies on players/plays/streaks
DROP POLICY IF EXISTS "players insert" ON public.players;
DROP POLICY IF EXISTS "players update self" ON public.players;
DROP POLICY IF EXISTS "plays insert any" ON public.plays;
DROP POLICY IF EXISTS "plays update own row" ON public.plays;
DROP POLICY IF EXISTS "streaks upsert" ON public.streaks;
DROP POLICY IF EXISTS "streaks update" ON public.streaks;

-- Revoke write grants for anon; writes only via service_role (server functions)
REVOKE INSERT, UPDATE, DELETE ON public.players FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.plays FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.streaks FROM anon;
