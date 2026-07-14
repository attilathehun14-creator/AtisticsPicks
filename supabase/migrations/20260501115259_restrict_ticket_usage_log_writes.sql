-- Ticket usage records are financial/audit history. Users may read their own
-- rows, but must not be able to create fake spend history directly through
-- PostgREST. Unlock RPCs write these rows through SECURITY DEFINER ownership.

DROP POLICY IF EXISTS "System can insert logs" ON public.ticket_usage_log;
DROP POLICY IF EXISTS tul_insert_own ON public.ticket_usage_log;
DROP POLICY IF EXISTS ticket_usage_log_insert_own ON public.ticket_usage_log;
DROP POLICY IF EXISTS ticket_usage_log_no_direct_user_insert ON public.ticket_usage_log;

CREATE POLICY ticket_usage_log_no_direct_user_insert
ON public.ticket_usage_log
FOR INSERT
TO authenticated
WITH CHECK (false);

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.ticket_usage_log FROM anon, authenticated;
GRANT SELECT ON public.ticket_usage_log TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
