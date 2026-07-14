ALTER TABLE public.popup_announcements
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.popup_announcements FROM anon;
REVOKE ALL ON public.popup_announcements FROM authenticated;

DROP POLICY IF EXISTS popup_announcements_no_direct_select ON public.popup_announcements;
CREATE POLICY popup_announcements_no_direct_select
ON public.popup_announcements
FOR SELECT
TO authenticated
USING (false);

DROP POLICY IF EXISTS popup_announcements_no_direct_select_anon ON public.popup_announcements;
CREATE POLICY popup_announcements_no_direct_select_anon
ON public.popup_announcements
FOR SELECT
TO anon
USING (false);

DROP POLICY IF EXISTS popup_announcements_no_direct_insert ON public.popup_announcements;
CREATE POLICY popup_announcements_no_direct_insert
ON public.popup_announcements
FOR INSERT
TO authenticated
WITH CHECK (false);

DROP POLICY IF EXISTS popup_announcements_no_direct_insert_anon ON public.popup_announcements;
CREATE POLICY popup_announcements_no_direct_insert_anon
ON public.popup_announcements
FOR INSERT
TO anon
WITH CHECK (false);

DROP POLICY IF EXISTS popup_announcements_no_direct_update ON public.popup_announcements;
CREATE POLICY popup_announcements_no_direct_update
ON public.popup_announcements
FOR UPDATE
TO authenticated
USING (false)
WITH CHECK (false);

DROP POLICY IF EXISTS popup_announcements_no_direct_update_anon ON public.popup_announcements;
CREATE POLICY popup_announcements_no_direct_update_anon
ON public.popup_announcements
FOR UPDATE
TO anon
USING (false)
WITH CHECK (false);

DROP POLICY IF EXISTS popup_announcements_no_direct_delete ON public.popup_announcements;
CREATE POLICY popup_announcements_no_direct_delete
ON public.popup_announcements
FOR DELETE
TO authenticated
USING (false);

DROP POLICY IF EXISTS popup_announcements_no_direct_delete_anon ON public.popup_announcements;
CREATE POLICY popup_announcements_no_direct_delete_anon
ON public.popup_announcements
FOR DELETE
TO anon
USING (false);

NOTIFY pgrst, 'reload schema';
