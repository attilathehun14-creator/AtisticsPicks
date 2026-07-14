-- Hot path queries in score-sync-worker scan WHERE score_sync_status IN
-- ('pending','failed'). Today that's a seq scan on each match table. The
-- "needs work" subset is always a tiny fraction of the table, so a partial
-- index keyed only on that subset stays small and the planner can use an
-- index scan with no broader maintenance cost.
--
-- The other heavy reader is mackolik-live-sync which filters by
-- match_date IN watch_dates + unique_key NOT NULL. daily_matches already has
-- daily_matches_match_date_idx covering the date part; the unique_key NOT
-- NULL filter is selective enough at watch-window size. No extra index
-- needed there.
--
-- For cross-table local fixture resolution
-- (resolveFromExactLocalFixture in score-sync-worker) the worker filters by
-- (home_team, away_team, match_time) on every pending row. Add a composite
-- index keyed by those columns, but partial on rows that *could* be score
-- sources (match_score IS NOT NULL) — small subset, fast lookups.

create index if not exists daily_matches_score_sync_pending_idx
  on public.daily_matches (match_date)
  where score_sync_status in ('pending', 'failed');

create index if not exists gunun_kombinesi_matches_score_sync_pending_idx
  on public.gunun_kombinesi_matches (kombine_id)
  where score_sync_status in ('pending', 'failed');

create index if not exists whatsapp_roll_matches_score_sync_pending_idx
  on public.whatsapp_roll_matches (roll_id)
  where score_sync_status in ('pending', 'failed');

create index if not exists daily_matches_fixture_lookup_idx
  on public.daily_matches (home_team, away_team, match_date, match_time)
  where match_score is not null;

create index if not exists gunun_kombinesi_matches_fixture_lookup_idx
  on public.gunun_kombinesi_matches (home_team, away_team, match_time)
  where match_score is not null;

create index if not exists whatsapp_roll_matches_fixture_lookup_idx
  on public.whatsapp_roll_matches (home_team, away_team, match_time)
  where match_score is not null;

-- For mackolik-live-sync's key-based UPDATE join inside apply_live_snapshots,
-- the JSONB-to-table join uses dm.id = nd.id which already hits the PK. No
-- extra index needed there.

analyze public.daily_matches;
analyze public.gunun_kombinesi_matches;
analyze public.whatsapp_roll_matches;
