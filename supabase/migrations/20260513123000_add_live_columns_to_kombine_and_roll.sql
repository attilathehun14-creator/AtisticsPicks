-- Extend live_* columns to the bundle child tables. Previously only
-- daily_matches carried Mackolik's live snapshot (status, goals, score,
-- synced_at). Bundle children (gunun_kombinesi_matches, whatsapp_roll_matches)
-- already have home_team_unique_key / away_team_unique_key columns but no
-- place to store the live state, so:
--   - the kombine/roll cards on the homepage always showed "Başlamadı",
--   - the score-sync-worker had no fast path for them and had to fall back to
--     cross-table copy from a daily_match clone (only working when admin had
--     entered the same fixture as both a daily_match AND inside the bundle).
--
-- After this migration mackolik-live-sync (next change in this sequence) can
-- target all three tables with the same row-keying logic.

alter table if exists public.gunun_kombinesi_matches
  add column if not exists live_source_match_id bigint,
  add column if not exists live_status_code integer,
  add column if not exists live_status_label text,
  add column if not exists live_home_goals integer,
  add column if not exists live_away_goals integer,
  add column if not exists live_score text,
  add column if not exists live_last_synced_at timestamptz;

alter table if exists public.whatsapp_roll_matches
  add column if not exists live_source_match_id bigint,
  add column if not exists live_status_code integer,
  add column if not exists live_status_label text,
  add column if not exists live_home_goals integer,
  add column if not exists live_away_goals integer,
  add column if not exists live_score text,
  add column if not exists live_last_synced_at timestamptz;

-- Frontend reads these via anon/authenticated through the standard table
-- select (not a security-definer RPC like daily_matches uses), so grant the
-- new columns to those roles. service_role implicitly has full access.
grant select(live_source_match_id, live_status_code, live_status_label, live_home_goals, live_away_goals, live_score, live_last_synced_at)
on table public.gunun_kombinesi_matches to anon, authenticated;

grant select(live_source_match_id, live_status_code, live_status_label, live_home_goals, live_away_goals, live_score, live_last_synced_at)
on table public.whatsapp_roll_matches to anon, authenticated;
