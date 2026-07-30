REVOKE ALL ON FUNCTION public.streak_qualify(uuid, date, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.streak_qualify(uuid, date, text, uuid) TO service_role;