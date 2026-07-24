
-- Move SECURITY DEFINER helpers out of the PostgREST-exposed public schema
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated, anon, service_role;

-- RLS helpers (SECURITY DEFINER, needed for policies to bypass RLS on referenced tables)
CREATE OR REPLACE FUNCTION private.current_puzzle_date()
RETURNS date LANGUAGE sql STABLE SET search_path TO 'public' AS $$
  SELECT ((now() AT TIME ZONE 'Europe/Ljubljana') - interval '5 hours')::date;
$$;

CREATE OR REPLACE FUNCTION private.is_published(p_date date)
RETURNS boolean LANGUAGE sql STABLE SET search_path TO 'public' AS $$
  SELECT p_date <= private.current_puzzle_date();
$$;

CREATE OR REPLACE FUNCTION private.is_group_member(_gid uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.group_members WHERE group_id=_gid AND user_id=_uid);
$$;

CREATE OR REPLACE FUNCTION private.is_group_owner(_gid uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.groups WHERE id=_gid AND owner_id=_uid);
$$;

CREATE OR REPLACE FUNCTION private.shares_group_with(_a uuid, _b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT _a = _b OR EXISTS (
    SELECT 1 FROM public.group_members m1
    JOIN public.group_members m2 ON m1.group_id = m2.group_id
    WHERE m1.user_id = _a AND m2.user_id = _b
  );
$$;

-- Trigger functions
CREATE OR REPLACE FUNCTION private.tg_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE OR REPLACE FUNCTION private.tg_add_owner_member()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  INSERT INTO public.group_members (group_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'owner')
  ON CONFLICT (group_id, user_id) DO NOTHING;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END; $$;

-- Recreate policies to reference private.* helpers
DROP POLICY IF EXISTS "daily_puzzles published read" ON public.daily_puzzles;
CREATE POLICY "daily_puzzles published read" ON public.daily_puzzles
  FOR SELECT USING (private.is_published(puzzle_date));

DROP POLICY IF EXISTS "groups read for members" ON public.groups;
CREATE POLICY "groups read for members" ON public.groups
  FOR SELECT TO authenticated USING (private.is_group_member(id, auth.uid()));

DROP POLICY IF EXISTS "members read for members" ON public.group_members;
CREATE POLICY "members read for members" ON public.group_members
  FOR SELECT TO authenticated USING (private.is_group_member(group_id, auth.uid()));

DROP POLICY IF EXISTS "members leave self" ON public.group_members;
CREATE POLICY "members leave self" ON public.group_members
  FOR DELETE TO authenticated USING (user_id = auth.uid() OR private.is_group_owner(group_id, auth.uid()));

DROP POLICY IF EXISTS "results read shared" ON public.group_game_results;
CREATE POLICY "results read shared" ON public.group_game_results
  FOR SELECT TO authenticated USING (private.shares_group_with(auth.uid(), user_id));

-- Tighten profiles SELECT: self or a user who shares a group with the requester
DROP POLICY IF EXISTS "profiles read for auth" ON public.profiles;
CREATE POLICY "profiles read self or shared" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR private.shares_group_with(auth.uid(), id));

-- Recreate triggers to point at private.* functions
DROP TRIGGER IF EXISTS tg_casovnica_events_updated ON public.casovnica_events;
CREATE TRIGGER tg_casovnica_events_updated BEFORE UPDATE ON public.casovnica_events FOR EACH ROW EXECUTE FUNCTION private.tg_touch_updated_at();

DROP TRIGGER IF EXISTS touch_editorial_notes_updated_at ON public.editorial_notes;
CREATE TRIGGER touch_editorial_notes_updated_at BEFORE UPDATE ON public.editorial_notes FOR EACH ROW EXECUTE FUNCTION private.tg_touch_updated_at();

DROP TRIGGER IF EXISTS add_owner_to_group ON public.groups;
CREATE TRIGGER add_owner_to_group AFTER INSERT ON public.groups FOR EACH ROW EXECUTE FUNCTION private.tg_add_owner_member();

DROP TRIGGER IF EXISTS touch_groups_updated_at ON public.groups;
CREATE TRIGGER touch_groups_updated_at BEFORE UPDATE ON public.groups FOR EACH ROW EXECUTE FUNCTION private.tg_touch_updated_at();

DROP TRIGGER IF EXISTS planinka_events_set_updated_at ON public.planinka_events;
CREATE TRIGGER planinka_events_set_updated_at BEFORE UPDATE ON public.planinka_events FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

DROP TRIGGER IF EXISTS tg_povezave_events_updated ON public.povezave_events;
CREATE TRIGGER tg_povezave_events_updated BEFORE UPDATE ON public.povezave_events FOR EACH ROW EXECUTE FUNCTION private.tg_touch_updated_at();

DROP TRIGGER IF EXISTS touch_profiles_updated_at ON public.profiles;
CREATE TRIGGER touch_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION private.tg_touch_updated_at();

DROP TRIGGER IF EXISTS tg_vijuga_events_updated ON public.vijuga_events;
CREATE TRIGGER tg_vijuga_events_updated BEFORE UPDATE ON public.vijuga_events FOR EACH ROW EXECUTE FUNCTION private.tg_touch_updated_at();

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();

-- Drop the old public-schema SECURITY DEFINER functions
DROP FUNCTION IF EXISTS public.current_puzzle_date();
DROP FUNCTION IF EXISTS public.is_published(date);
DROP FUNCTION IF EXISTS public.is_group_member(uuid, uuid);
DROP FUNCTION IF EXISTS public.is_group_owner(uuid, uuid);
DROP FUNCTION IF EXISTS public.shares_group_with(uuid, uuid);
DROP FUNCTION IF EXISTS public.tg_touch_updated_at();
DROP FUNCTION IF EXISTS public.set_updated_at();
DROP FUNCTION IF EXISTS public.tg_add_owner_member();
DROP FUNCTION IF EXISTS public.handle_new_user();
DROP FUNCTION IF EXISTS public.invite_preview(text);
DROP FUNCTION IF EXISTS public.join_group_by_code(text);

-- Allow authenticated users to insert themselves as members (join flow now runs as the user, not via SECURITY DEFINER RPC)
DROP POLICY IF EXISTS "members join self" ON public.group_members;
CREATE POLICY "members join self" ON public.group_members
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- Lock down execute grants on private schema functions
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA private TO authenticated, anon, service_role;
