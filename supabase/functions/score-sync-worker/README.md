# Score Sync Worker

Version: `v2.0`
Last Updated: `2026-05-13`

## Purpose

Resolves the final `match_score` for `pending` rows in `daily_matches`,
`gunun_kombinesi_matches`, and `whatsapp_roll_matches`. The score is taken
from the same row's `live_*` columns once `mackolik-live-sync` has captured a
full-time (status code `4`, "MS") snapshot from `vd.mackolik.com/livedata`.

No external scoring service is consulted — Flashscore and the Google fallback
were removed in v2.0. If Mackolik's snapshot is unavailable, the entry stays
`pending` until either the snapshot lands on a later worker tick or the
retry window expires (then marked `failed` with `waiting_live_signal`).

Supported record types:

- `daily_matches` — primary source: row's own `live_status_code` / `live_home_goals` / `live_away_goals`
- `gunun_kombinesi_matches` — resolved by cross-table lookup when an admin entered the same fixture as a daily_match
- `whatsapp_roll_matches` — same cross-table lookup model

## Trigger Model

1. Admin enters a match via the picker. Picker writes `home_team_unique_key` /
   `away_team_unique_key` from `vd.mackolik.com/livedata`.
2. `mackolik-live-sync` runs every 30s (PM2 runner) and fills `live_*` columns
   on the row keyed by `(match_date, sportId:homeId, sportId:awayId)`. After
   kickoff this captures the in-play state; at full-time it captures
   `live_status_code=4` with the final goal counts.
3. Admin marks `result_status` as `Kazandı` or `Kaybetti` → a trigger sets
   `score_sync_status = pending`.
4. Cron tick (`score-sync-worker-every-15-minutes`) calls this function. The
   live-score fast path resolves `match_score` directly from the row's own
   `live_*` columns. Cross-table local lookups handle duplicate fixtures.
5. If the live snapshot hasn't arrived yet, the row stays `pending` and the
   next tick retries.

## Authentication

Two modes:

1. `x-worker-secret` (recommended for cron and trusted automation). Function is
   deployed with `verify_jwt = false`, so the secret is the sole gate.
2. `Authorization: Bearer <jwt>` for admin/moderator users (manual triggers from
   the admin UI).

## Environment Variables

Required:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SCORE_SYNC_WORKER_SECRET`

## Request Contract

Method: `POST`

Headers:

- `Content-Type: application/json`
- `x-worker-secret: <secret>` (or `Authorization: Bearer <jwt>`)

Body:

```json
{ "limit": 20 }
```

Response:

```json
{
  "success": true,
  "actor": "worker-secret",
  "scanned": 8,
  "resolved": 5,
  "pending": 3,
  "failed": 0,
  "skipped": 0,
  "errors": [],
  "source": "mackolik-live"
}
```

## Resolution Sources

`score_source` column captures which path resolved the row:

- `mackolik-live` — direct read of `live_home_goals`/`live_away_goals` when
  `live_status_code = 4`. The common path.
- `local-db` — copied from a sibling row (e.g. a `daily_match` resolved first,
  then a kombine/roll row mirrored its score).

## Deploying

```
supabase functions deploy score-sync-worker --no-verify-jwt --project-ref <ref>
```

The cron schedule is owned by migration
`20260503133500_schedule_score_sync_worker_cron.sql`; the vault holds
`score_sync_worker_secret`.
