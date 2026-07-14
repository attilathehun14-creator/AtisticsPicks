-- CRITICAL FIX (2026-07-11): 20260513133000_enable_realtime_for_match_tables
-- granted table-level SELECT on daily_matches / gunun_kombinesi /
-- gunun_kombinesi_matches / whatsapp_special_rolls / whatsapp_roll_matches to
-- anon + authenticated so the Realtime broker could deliver postgres_changes
-- events. That migration's premise ("RLS still gates what users can read")
-- is wrong: RLS filters ROWS, not COLUMNS. Any row visible under the existing
-- RLS policy (e.g. today's "Bekleniyor" matches) exposed EVERY column via
-- PostgREST direct table access (GET /rest/v1/daily_matches?select=*),
-- including the locked `prediction` text — completely bypassing the
-- is_content_locked / required_tickets masking that only lives inside the
-- SECURITY DEFINER RPCs (get_daily_matches_safe, get_homepage_picks_safe).
--
-- Confirmed exploited in the wild: a user retrieved full, unmasked premium
-- predictions for locked matches by querying the table directly with the
-- public anon key, bypassing the app UI and every "safe" RPC entirely.
--
-- Fix: revoke the table-level SELECT grants. This re-closes the leak.
--
-- Known regression (accepted, documented in the original migration): the
-- Realtime broker will again silently drop postgres_changes events for anon/
-- authenticated on these 5 tables, since it requires table-level SELECT to
-- deliver anything at all — RLS row-scoping is not enough for it either.
-- Symptom: live score / status updates on the homepage require a manual
-- refresh again instead of streaming in. This is a strictly smaller problem
-- than leaking paid content and is left as a known follow-up (fix properly
-- via Realtime Broadcast + a trigger that publishes only the safe/masked
-- payload, instead of raw postgres_changes on the underlying tables).

revoke select on public.daily_matches            from anon, authenticated;
revoke select on public.gunun_kombinesi          from anon, authenticated;
revoke select on public.gunun_kombinesi_matches  from anon, authenticated;
revoke select on public.whatsapp_special_rolls   from anon, authenticated;
revoke select on public.whatsapp_roll_matches    from anon, authenticated;

NOTIFY pgrst, 'reload schema';
