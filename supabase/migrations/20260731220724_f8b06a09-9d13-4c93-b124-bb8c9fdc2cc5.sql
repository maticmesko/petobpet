-- 1) Puzzle content tables: remove public (anon) read access.
DROP POLICY IF EXISTS "public read casovnica_events" ON public.casovnica_events;
DROP POLICY IF EXISTS "connection_groups public read" ON public.connection_groups;
DROP POLICY IF EXISTS "flux public read" ON public.flux_boards;
DROP POLICY IF EXISTS "planinka_events public read" ON public.planinka_events;
DROP POLICY IF EXISTS "public read povezave_events" ON public.povezave_events;
DROP POLICY IF EXISTS "timeline_items public read" ON public.timeline_items;
DROP POLICY IF EXISTS "public read vijuga_events" ON public.vijuga_events;
DROP POLICY IF EXISTS "wend public read" ON public.wend_puzzles;
DROP POLICY IF EXISTS "zip public read" ON public.zip_puzzles;

REVOKE ALL ON public.casovnica_events FROM anon, authenticated;
REVOKE ALL ON public.connection_groups FROM anon, authenticated;
REVOKE ALL ON public.flux_boards FROM anon, authenticated;
REVOKE ALL ON public.planinka_events FROM anon, authenticated;
REVOKE ALL ON public.povezave_events FROM anon, authenticated;
REVOKE ALL ON public.timeline_items FROM anon, authenticated;
REVOKE ALL ON public.vijuga_events FROM anon, authenticated;
REVOKE ALL ON public.wend_puzzles FROM anon, authenticated;
REVOKE ALL ON public.zip_puzzles FROM anon, authenticated;

GRANT ALL ON public.casovnica_events TO service_role;
GRANT ALL ON public.connection_groups TO service_role;
GRANT ALL ON public.flux_boards TO service_role;
GRANT ALL ON public.planinka_events TO service_role;
GRANT ALL ON public.povezave_events TO service_role;
GRANT ALL ON public.timeline_items TO service_role;
GRANT ALL ON public.vijuga_events TO service_role;
GRANT ALL ON public.wend_puzzles TO service_role;
GRANT ALL ON public.zip_puzzles TO service_role;

-- 2) Player progress tables: server-only (service role), explicit deny for clients.
REVOKE ALL ON public.plays FROM anon, authenticated;
REVOKE ALL ON public.streaks FROM anon, authenticated;
REVOKE ALL ON public.streak_events FROM anon, authenticated;
REVOKE ALL ON public.streak_qualifications FROM anon, authenticated;
GRANT ALL ON public.plays TO service_role;
GRANT ALL ON public.streaks TO service_role;
GRANT ALL ON public.streak_events TO service_role;
GRANT ALL ON public.streak_qualifications TO service_role;

ALTER TABLE public.plays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.streak_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.streak_qualifications ENABLE ROW LEVEL SECURITY;

-- 3) player_streaks: owner-scoped read for signed-in users.
ALTER TABLE public.player_streaks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.player_streaks FROM anon;
GRANT SELECT ON public.player_streaks TO authenticated;
GRANT ALL ON public.player_streaks TO service_role;

DROP POLICY IF EXISTS "player_streaks read own" ON public.player_streaks;
CREATE POLICY "player_streaks read own"
  ON public.player_streaks FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());