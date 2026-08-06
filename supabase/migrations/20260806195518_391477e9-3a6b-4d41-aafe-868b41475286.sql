-- 1) Device fingerprints: service-role only, fail closed and forced.
ALTER TABLE public.auth_known_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_known_devices FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.auth_known_devices FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.auth_known_devices TO service_role;
COMMENT ON TABLE public.auth_known_devices IS
  'Service-role only. Device fingerprints for new-device security alerts. No anon/authenticated grants and no RLS policies by design; never add a public or authenticated SELECT/INSERT policy.';

-- 2) Email delivery log (recipient addresses): service-role only.
ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_log FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_log FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.email_log TO service_role;
COMMENT ON TABLE public.email_log IS
  'Service-role only. Contains recipient email addresses and delivery status. No anon/authenticated grants and no RLS policies by design; never add a public or authenticated SELECT policy.';

-- 3) Group membership: joining is only possible through the server-side
--    invite-code verified function. Make sure no self-insert path exists.
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "members can join with code" ON public.group_members;
DROP POLICY IF EXISTS "members insert self" ON public.group_members;
DROP POLICY IF EXISTS "Users can join groups" ON public.group_members;
REVOKE INSERT, UPDATE ON public.group_members FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.group_members TO authenticated;
GRANT ALL ON public.group_members TO service_role;
COMMENT ON TABLE public.group_members IS
  'Membership rows are created only by server-side code that verifies the group invite code (service_role). Clients have no INSERT/UPDATE privilege and no INSERT policy; do not add a self-join INSERT policy without invite-code verification.';
