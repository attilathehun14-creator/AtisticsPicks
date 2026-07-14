-- Restrict privileged SECURITY DEFINER functions so they cannot be invoked
-- directly through PostgREST by anon/authenticated callers.
--
-- create_ticket_bundle is intentionally left callable only to service_role
-- because the current application flow invokes it from the trusted
-- create-match-entry edge function after server-side role verification.

REVOKE ALL ON FUNCTION public.create_ticket_bundle(boolean, jsonb, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_ticket_bundle(boolean, jsonb, jsonb) FROM anon;
REVOKE ALL ON FUNCTION public.create_ticket_bundle(boolean, jsonb, jsonb) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.create_ticket_bundle(boolean, jsonb, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.create_popup_announcement(text, text, text, integer, text, uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_popup_announcement(integer, text, text, text, integer, text, uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_popup_announcement(integer, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_all_popup_announcements() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_popup_announcement(text, text, text, integer, text, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_popup_announcement(integer, text, text, text, integer, text, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_popup_announcement(integer, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_all_popup_announcements() TO authenticated;

REVOKE ALL ON FUNCTION public.get_active_popup_announcement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_active_popup_announcement() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
