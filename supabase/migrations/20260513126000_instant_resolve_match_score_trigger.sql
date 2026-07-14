-- Until now, the path from "Mackolik says MS" to "match_score visible to users"
-- was:
--   1) mackolik-live-sync writes live_status_code=4 + live_home_goals/away_goals
--   2) score-sync-worker runs every 15 min and reads those columns, then sets
--      match_score on the same row.
--
-- Worst-case latency: nearly 15 minutes after the live snapshot lands. There's
-- no good reason for the wait — both writes hit the same row and the data we
-- need is already inside the UPDATE. This trigger fills match_score inline
-- whenever live_status_code transitions to 4 (MS) on a row whose result_status
-- is already concluded by an admin. The worker becomes a safety net for cases
-- the trigger can't cover (cross-table fuzzy copies, retried failures).
--
-- Conditions:
--   - new.live_status_code = 4 (Mackolik "Maç Sonu")
--   - old.live_status_code is either NULL or != 4 (state transition only)
--   - new.live_home_goals + new.live_away_goals are both integers
--   - new.match_score is empty (don't clobber an admin manual entry)
--   - new.result_status is concluded ('Kazandı' or 'Kaybetti') — otherwise the
--     score is implicitly hidden by the frontend anyway, and writing it now
--     would be premature.
--
-- The same trigger is attached to all three tables.

create or replace function public.trigger_resolve_match_score_on_full_time()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
declare
  v_old_code integer;
  v_new_code integer;
  v_old_score text;
  v_new_score_value text;
  v_status text;
begin
  v_new_code := new.live_status_code;
  v_old_code := old.live_status_code;
  v_old_score := coalesce(old.match_score, '');

  -- Trigger fires on every UPDATE; do work only on the transition into MS.
  if v_new_code is distinct from 4 then
    return new;
  end if;
  if v_old_code is not distinct from 4 then
    return new;
  end if;

  if new.live_home_goals is null or new.live_away_goals is null then
    return new;
  end if;

  -- Only fill empty scores; never overwrite an admin or local-db value.
  if coalesce(new.match_score, '') <> '' then
    return new;
  end if;

  -- For daily_matches the row carries result_status directly. For
  -- gunun_kombinesi_matches / whatsapp_roll_matches the result lives on
  -- the parent bundle row; look it up by FK.
  if tg_table_name = 'daily_matches' then
    v_status := coalesce(new.result_status, '');
  elsif tg_table_name = 'gunun_kombinesi_matches' then
    select coalesce(gk.result_status, '') into v_status
    from public.gunun_kombinesi gk
    where gk.id = new.kombine_id;
  elsif tg_table_name = 'whatsapp_roll_matches' then
    select coalesce(wsr.result_status, '') into v_status
    from public.whatsapp_special_rolls wsr
    where wsr.id = new.roll_id;
  else
    return new;
  end if;

  if v_status not in ('Kazandı', 'Kaybetti') then
    return new;
  end if;

  v_new_score_value := new.live_home_goals::text || ':' || new.live_away_goals::text;

  new.match_score := v_new_score_value;
  new.score_sync_status := 'resolved';
  new.score_resolved_at := now();
  new.score_last_checked_at := now();
  new.score_source := 'mackolik-live-trigger';
  new.score_source_url := null;
  new.score_sync_failure_reason := null;

  return new;
end;
$function$;

drop trigger if exists daily_match_instant_resolve_score on public.daily_matches;
create trigger daily_match_instant_resolve_score
  before update on public.daily_matches
  for each row
  execute function public.trigger_resolve_match_score_on_full_time();

drop trigger if exists kombine_match_instant_resolve_score on public.gunun_kombinesi_matches;
create trigger kombine_match_instant_resolve_score
  before update on public.gunun_kombinesi_matches
  for each row
  execute function public.trigger_resolve_match_score_on_full_time();

drop trigger if exists roll_match_instant_resolve_score on public.whatsapp_roll_matches;
create trigger roll_match_instant_resolve_score
  before update on public.whatsapp_roll_matches
  for each row
  execute function public.trigger_resolve_match_score_on_full_time();
