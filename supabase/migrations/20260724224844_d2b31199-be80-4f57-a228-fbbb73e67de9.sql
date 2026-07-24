
-- ============ EDITOR NAME ============
ALTER TABLE public.daily_puzzles ADD COLUMN IF NOT EXISTS editor_name text;

-- ============ PROFILES ============
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Everyone signed in may read profiles (needed to display co-members).
-- We keep to authenticated only; anonymous never reads.
CREATE POLICY "profiles read for auth" ON public.profiles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "profiles insert own" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles update own" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE TRIGGER touch_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.tg_touch_updated_at();

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============ GROUPS ============
CREATE TABLE public.groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  emoji text,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invite_code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX groups_owner_idx ON public.groups(owner_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.groups TO authenticated;
GRANT ALL ON public.groups TO service_role;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER touch_groups_updated_at BEFORE UPDATE ON public.groups
  FOR EACH ROW EXECUTE FUNCTION public.tg_touch_updated_at();

-- ============ GROUP_MEMBERS ============
CREATE TABLE public.group_members (
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner','member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX group_members_user_idx ON public.group_members(user_id);
GRANT SELECT, INSERT, DELETE ON public.group_members TO authenticated;
GRANT ALL ON public.group_members TO service_role;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

-- Security definer helper to avoid recursive RLS
CREATE OR REPLACE FUNCTION public.is_group_member(_gid uuid, _uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.group_members
    WHERE group_id = _gid AND user_id = _uid
  );
$$;

CREATE OR REPLACE FUNCTION public.is_group_owner(_gid uuid, _uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.groups WHERE id = _gid AND owner_id = _uid
  );
$$;

-- Groups: members can read; owner can update; only server-created (via RPC/service role in fn)
CREATE POLICY "groups read for members" ON public.groups
  FOR SELECT TO authenticated USING (public.is_group_member(id, auth.uid()));
CREATE POLICY "groups insert own" ON public.groups
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "groups update by owner" ON public.groups
  FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "groups delete by owner" ON public.groups
  FOR DELETE TO authenticated USING (owner_id = auth.uid());

-- Members: readable by fellow members; direct INSERT blocked (must go through RPC).
-- Users can remove themselves; owners can remove anyone via the group's owner check.
CREATE POLICY "members read for members" ON public.group_members
  FOR SELECT TO authenticated USING (public.is_group_member(group_id, auth.uid()));
-- No INSERT policy → all direct inserts denied. RPC uses SECURITY DEFINER.
CREATE POLICY "members leave self" ON public.group_members
  FOR DELETE TO authenticated USING (user_id = auth.uid() OR public.is_group_owner(group_id, auth.uid()));

-- ============ GROUP GAME RESULTS ============
CREATE TABLE public.group_game_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  puzzle_date date NOT NULL,
  game_key text NOT NULL CHECK (game_key IN ('povezave','casovnica','vijuga','flux','planinka')),
  score int NOT NULL DEFAULT 0,
  solved boolean NOT NULL DEFAULT false,
  mistakes int NOT NULL DEFAULT 0,
  hints_used int NOT NULL DEFAULT 0,
  duration_ms int NOT NULL DEFAULT 0,
  penalty_ms int NOT NULL DEFAULT 0,
  gave_up boolean NOT NULL DEFAULT false,
  completed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, puzzle_date, game_key)
);
CREATE INDEX ggr_date_idx ON public.group_game_results(puzzle_date);
CREATE INDEX ggr_user_idx ON public.group_game_results(user_id);
GRANT SELECT, INSERT ON public.group_game_results TO authenticated;
GRANT ALL ON public.group_game_results TO service_role;
ALTER TABLE public.group_game_results ENABLE ROW LEVEL SECURITY;

-- A user may read results of anyone they share a group with (incl. themselves).
CREATE OR REPLACE FUNCTION public.shares_group_with(_a uuid, _b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _a = _b OR EXISTS (
    SELECT 1
    FROM public.group_members m1
    JOIN public.group_members m2 ON m1.group_id = m2.group_id
    WHERE m1.user_id = _a AND m2.user_id = _b
  );
$$;

CREATE POLICY "results read shared" ON public.group_game_results
  FOR SELECT TO authenticated USING (public.shares_group_with(auth.uid(), user_id));
CREATE POLICY "results insert own" ON public.group_game_results
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
-- No UPDATE policy → first insert locks the score (idempotent via ON CONFLICT DO NOTHING in RPC / server fn).

-- ============ JOIN BY CODE RPC ============
CREATE OR REPLACE FUNCTION public.join_group_by_code(_code text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  gid uuid;
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'auth required';
  END IF;
  SELECT id INTO gid FROM public.groups WHERE upper(invite_code) = upper(_code);
  IF gid IS NULL THEN
    RAISE EXCEPTION 'invalid code';
  END IF;
  INSERT INTO public.group_members (group_id, user_id, role)
  VALUES (gid, uid, 'member')
  ON CONFLICT (group_id, user_id) DO NOTHING;
  RETURN gid;
END;
$$;
GRANT EXECUTE ON FUNCTION public.join_group_by_code(text) TO authenticated;

-- Public invite preview: returns group name + emoji + member count without joining.
CREATE OR REPLACE FUNCTION public.invite_preview(_code text)
RETURNS TABLE (name text, emoji text, member_count int)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    g.name,
    g.emoji,
    (SELECT COUNT(*)::int FROM public.group_members m WHERE m.group_id = g.id)
  FROM public.groups g
  WHERE upper(g.invite_code) = upper(_code);
$$;
GRANT EXECUTE ON FUNCTION public.invite_preview(text) TO anon, authenticated;

-- Owner auto-added as member on group insert (via trigger for consistency)
CREATE OR REPLACE FUNCTION public.tg_add_owner_member()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.group_members (group_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'owner')
  ON CONFLICT (group_id, user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER add_owner_to_group AFTER INSERT ON public.groups
  FOR EACH ROW EXECUTE FUNCTION public.tg_add_owner_member();
