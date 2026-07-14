-- Restrict email logs to admins only. Email logs can contain user email
-- addresses and delivery/debug metadata, so normal authenticated users should
-- never be able to read or mutate them directly.

DROP POLICY IF EXISTS "Enable read for authenticated users" ON public.email_logs;
DROP POLICY IF EXISTS el_admin ON public.email_logs;
DROP POLICY IF EXISTS el_admin_select ON public.email_logs;
DROP POLICY IF EXISTS el_admin_write ON public.email_logs;

CREATE POLICY el_admin_select
ON public.email_logs
FOR SELECT
TO authenticated
USING (public.is_admin());

CREATE POLICY el_admin_write
ON public.email_logs
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS email_logs_anon_insert_yasak ON public.email_logs;
DROP POLICY IF EXISTS email_logs_sadece_sistem ON public.email_logs;
DROP POLICY IF EXISTS email_logs_no_anon_insert ON public.email_logs;
DROP POLICY IF EXISTS email_logs_no_user_insert ON public.email_logs;

CREATE POLICY email_logs_no_anon_insert
ON public.email_logs
FOR INSERT
TO anon
WITH CHECK (false);

CREATE POLICY email_logs_no_user_insert
ON public.email_logs
FOR INSERT
TO authenticated
WITH CHECK (false);

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.email_logs FROM anon, authenticated;
REVOKE SELECT ON public.email_logs FROM anon;
GRANT SELECT ON public.email_logs TO authenticated;

NOTIFY pgrst, 'reload schema';
