-- Fix (CRITICAL, audit 2026-06-01): privilege escalation on
-- public.score_sync_resolve_local_fixture_copies(integer).
--
-- The function is SECURITY DEFINER and was granted EXECUTE to `authenticated`
-- (migrations 20260510130500 + 20260513125000). It performs unconditional bulk
-- UPDATEs of match_score / result_status / score_sync_status across
-- daily_matches, gunun_kombinesi_matches and whatsapp_roll_matches, with NO
-- auth.uid()/role check in its body. Any logged-in user could therefore call it
-- over PostgREST and rewrite match results, bypassing protect_match_result_status.
--
-- The ONLY legitimate caller is the score-sync-worker edge function
-- (supabase/functions/score-sync-worker/index.ts:758), which always invokes it
-- through its service_role adminClient — in BOTH the pg_cron (#8) worker-secret
-- path and the admin-triggered path. No frontend / authenticated path calls it
-- (verified by repo-wide grep). Restricting EXECUTE to service_role therefore
-- closes the hole without changing the function body or breaking score sync.
--
-- Mirrors the established pattern (e.g. get_live_watch_list → service_role only).

revoke execute on function public.score_sync_resolve_local_fixture_copies(integer) from authenticated, anon;
grant  execute on function public.score_sync_resolve_local_fixture_copies(integer) to service_role;
