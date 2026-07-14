-- Supabase Realtime postgres_changes events are gated on the receiving role's
-- table-level SELECT privilege. The anon and authenticated roles never had
-- SELECT granted at the table level on daily_matches / gunun_kombinesi_matches
-- / whatsapp_roll_matches / their parents — only column-level grants for
-- score_*, live_* etc. (see earlier migrations).
--
-- The frontend reads via SECURITY DEFINER RPCs (get_daily_matches_safe,
-- get_homepage_picks_safe), which bypass the missing grant. Realtime cannot
-- bypass it — without table-level SELECT, the broker silently drops every
-- event for these roles. So when mackolik-live-sync writes a live snapshot,
-- the change reaches the WAL but never arrives at the subscribed client. The
-- visible symptom is "match went live but the homepage doesn't update until
-- I manually refresh".
--
-- Fix:
--   1. Grant SELECT on the five tables to anon and authenticated. Existing
--      RLS policies (already in place on every table) still gate which rows
--      each role can see — they restrict to 'Bekleniyor' rows + concluded
--      rows + admin-everything. The grant only opens the broker gate; it
--      does NOT widen what users can read.
--   2. Set REPLICA IDENTITY FULL so realtime events carry the complete old
--      row payload, which RLS needs in order to evaluate the policy before
--      delivery. With the default identity (PK only) RLS evaluation against
--      the "old" row can fail, causing Supabase to drop events even after
--      grants are correct.

grant select on public.daily_matches            to anon, authenticated;
grant select on public.gunun_kombinesi          to anon, authenticated;
grant select on public.gunun_kombinesi_matches  to anon, authenticated;
grant select on public.whatsapp_special_rolls   to anon, authenticated;
grant select on public.whatsapp_roll_matches    to anon, authenticated;

alter table public.daily_matches           replica identity full;
alter table public.gunun_kombinesi         replica identity full;
alter table public.gunun_kombinesi_matches replica identity full;
alter table public.whatsapp_special_rolls  replica identity full;
alter table public.whatsapp_roll_matches   replica identity full;
