DROP POLICY IF EXISTS "members join self" ON public.group_members;
CREATE POLICY "members join self" ON public.group_members
FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() AND role = 'member');