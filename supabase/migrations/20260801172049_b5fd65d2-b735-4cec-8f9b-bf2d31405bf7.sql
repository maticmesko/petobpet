ALTER VIEW public.v_clean_events SET (security_invoker = on);
ALTER VIEW public.v_clean_sessions SET (security_invoker = on);
ALTER VIEW public.v_clean_attempts SET (security_invoker = on);

REVOKE ALL ON public.v_clean_events FROM anon, authenticated;
REVOKE ALL ON public.v_clean_sessions FROM anon, authenticated;
REVOKE ALL ON public.v_clean_attempts FROM anon, authenticated;

GRANT SELECT ON public.v_clean_events TO service_role;
GRANT SELECT ON public.v_clean_sessions TO service_role;
GRANT SELECT ON public.v_clean_attempts TO service_role;