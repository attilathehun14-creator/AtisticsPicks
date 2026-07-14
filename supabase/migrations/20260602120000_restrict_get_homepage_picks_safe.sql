-- Fix (HIGH, audit 2026-06-01): get_homepage_picks_safe(date) embeds kombine
-- (gm.prediction) and roll (wm.prediction) inner-match predictions WITHOUT any
-- unlock/ticket gating, while being granted to anon + authenticated + PUBLIC.
-- Any visitor could read premium predictions through it (the daily section IS
-- gated via user_has_unlocked; the kombine/roll children are NOT).
--
-- The function is unused: no caller in the web app (src/), edge functions, tools,
-- or other DB objects (pg_depend = 0). pg_stat_statements shows only its own DDL
-- plus two manual probe queries — no PostgREST/app traffic (desktop or mobile).
-- It is a superseded "bundle the three home sections in one round-trip" RPC,
-- replaced by the individually-gated get_gunun_kombinesi_safe /
-- get_whatsapp_rolls_safe / get_daily_matches_safe.
--
-- Close the leak by restricting EXECUTE to service_role only. Reversible: the
-- function body is left intact so it can be dropped in a later cleanup once the
-- "no caller" conclusion has been observed over a longer window.

revoke execute on function public.get_homepage_picks_safe(date) from public, anon, authenticated;
