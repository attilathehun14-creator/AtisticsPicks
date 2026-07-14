-- Fix (HIGH, audit 2026-06-01): public.get_top_ticket_holders() is SECURITY
-- DEFINER but has no pinned search_path, leaving it open to search_path
-- hijacking (a caller-controlled search_path could shadow `profiles` /
-- `profiles_private` with malicious objects executed as the function owner).
--
-- This is the only SECURITY DEFINER function in the schema still missing a
-- search_path (verified: 80 SECURITY DEFINER functions, 79 already pinned).
--
-- The body references only fully-qualified public.* objects, so pinning the
-- search_path to (pg_catalog, public) is behaviour-preserving. Using ALTER
-- FUNCTION (not CREATE OR REPLACE) so the body is untouched.

alter function public.get_top_ticket_holders() set search_path = pg_catalog, public;
