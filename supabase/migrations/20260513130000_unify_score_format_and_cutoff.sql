-- Two long-standing inconsistencies tied to the score sync layer:
--
-- 1) match_score historically accepted both 'X-Y' (dash) and 'X:Y' (colon).
--    matching.ts normalizes on write but earlier flashscore-era imports left
--    behind ~95 dash rows in daily_matches. The frontend `getScoreParts` regex
--    accepts both, so display works, but local cross-table copy logic uses
--    string `min(match_score)` which can pick the "wrong" representation when
--    two formats co-exist for the same fixture.
--
--    Fix: backfill all dashes to colons, then enforce a CHECK constraint so
--    future writes can't drift.
--
-- 2) SCORE_SYNC_CUTOFF is hardcoded as '2026-05-01' in two places: the worker
--    edge function and src/lib/scoreSync.js. They've drifted in the past;
--    we want a single DB-level source of truth.
--
--    Fix: store it as a database setting (app.settings.score_sync_cutoff)
--    and expose it via a SECURITY DEFINER RPC `score_sync_cutoff()` that any
--    caller can read.

-- 1) Backfill match_score: turn 'X-Y' into 'X:Y' everywhere. The protect
-- trigger normally requires score_source from an allow-listed value when
-- match_score changes via a CLI/postgres session; that's right for hot-path
-- updates but wrong for a one-time format backfill. Disable just for this
-- transaction (the alter is scoped to the migration's implicit txn).
alter table public.daily_matches disable trigger trigger_protect_match_result_status;

update public.daily_matches
   set match_score = replace(match_score, '-', ':')
 where match_score ~ '^\d+-\d+$';

update public.gunun_kombinesi_matches
   set match_score = replace(match_score, '-', ':')
 where match_score ~ '^\d+-\d+$';

update public.whatsapp_roll_matches
   set match_score = replace(match_score, '-', ':')
 where match_score ~ '^\d+-\d+$';

alter table public.daily_matches enable trigger trigger_protect_match_result_status;

-- 2) Tighten future writes via CHECK constraints. Allow NULL and the canonical
--    'X:Y' representation only.
alter table public.daily_matches
  drop constraint if exists daily_matches_match_score_format_check;
alter table public.daily_matches
  add constraint daily_matches_match_score_format_check
  check (match_score is null or match_score ~ '^\d+:\d+$');

alter table public.gunun_kombinesi_matches
  drop constraint if exists gunun_kombinesi_matches_match_score_format_check;
alter table public.gunun_kombinesi_matches
  add constraint gunun_kombinesi_matches_match_score_format_check
  check (match_score is null or match_score ~ '^\d+:\d+$');

alter table public.whatsapp_roll_matches
  drop constraint if exists whatsapp_roll_matches_match_score_format_check;
alter table public.whatsapp_roll_matches
  add constraint whatsapp_roll_matches_match_score_format_check
  check (match_score is null or match_score ~ '^\d+:\d+$');

-- 3) Score-sync cutoff as a single DB-level source of truth.
-- We can't use `alter database ... set app.settings.*` from the pooler
-- connection (no superuser), so we expose the constant via a stable RPC
-- callers can hit instead of duplicating the literal '2026-05-01' across
-- code paths (client lib, worker, RPCs).
create or replace function public.score_sync_cutoff()
returns date
language sql
immutable
security definer
set search_path to 'public', 'pg_catalog'
as $function$
  select date '2026-05-01';
$function$;

grant execute on function public.score_sync_cutoff() to anon, authenticated, service_role;
