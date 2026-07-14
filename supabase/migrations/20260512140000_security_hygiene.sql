-- Security advisor hygiene pass:
--   1) Pin search_path on the 4 public functions that were flagged by
--      Supabase's "Function Search Path Mutable" advisor. None of them is
--      SECURITY DEFINER so there's no real privilege-escalation surface,
--      but pinning search_path is cheap and silences the warning.
--   2) Drop duplicate RLS policies on daily_matches, poll_votes,
--      notifications. Two policies that grant the same access just add
--      audit noise — every Supabase advisor cycle re-flags them as
--      "Policy Always True" duplicates.
--
-- No functional behaviour changes (verified by reading each function body
-- and each policy definition before this migration).

-- ── 1. search_path pin ───────────────────────────────────────────────────
alter function public.get_analysis_likes(text, varchar, uuid) set search_path = public, pg_catalog;
alter function public.handle_daily_match_update() set search_path = public, pg_catalog;
alter function public.handle_imza_maci_update() set search_path = public, pg_catalog;
alter function public.protect_sensitive_columns() set search_path = public, pg_catalog;

-- ── 2. Duplicate policy cleanup ──────────────────────────────────────────

-- daily_matches: 3 INSERT policies — keep the role-based check, drop the
-- two pure service_role aliases.
drop policy if exists "Admin only insert" on public.daily_matches;
drop policy if exists "Admin only insert matches" on public.daily_matches;
-- kept: "Admin can insert daily_matches" (EXISTS profiles_private role check)

-- poll_votes: 2 INSERT policies with identical (auth.uid() = user_id) check.
drop policy if exists "Users can insert their own votes" on public.poll_votes;
-- kept: pv_insert_auth

-- notifications: 2 INSERT policies that both gate on admin role.
drop policy if exists "notif_insert_admin" on public.notifications;
-- kept: notifications_admin_insert (the more explicit one)
