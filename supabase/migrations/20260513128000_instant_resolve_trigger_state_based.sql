-- Refine the instant-resolve trigger:
--
-- The first version only fired on the live_status_code transition to 4.
-- That misses a real-world case: admin marks result_status as 'Kazandı'
-- AFTER Mackolik already reported MS. In that update live_status_code stays
-- at 4 (no transition), so the original trigger returned early and the row
-- waited for the next score-sync-worker tick to be resolved (~15 min).
--
-- Rewrite to be state-based: if the row is currently in a "needs resolution"
-- state (concluded by admin, no match_score, MS snapshot present with goal
-- counts), fill in match_score regardless of which column triggered the
-- UPDATE. Idempotent — re-running with same state is a no-op.

create or replace function public.trigger_resolve_match_score_on_full_time()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
declare
  v_status text;
begin
  -- Fast short-circuits (cheap checks first, in order of selectivity).
  if coalesce(new.match_score, '') <> '' then
    return new;
  end if;
  if new.live_status_code is distinct from 4 then
    return new;
  end if;
  if new.live_home_goals is null or new.live_away_goals is null then
    return new;
  end if;

  -- Pull the effective result_status. daily_matches carries it directly;
  -- the bundle children look it up from their parent.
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

  new.match_score := new.live_home_goals::text || ':' || new.live_away_goals::text;
  new.score_sync_status := 'resolved';
  new.score_resolved_at := now();
  new.score_last_checked_at := now();
  new.score_source := 'mackolik-live-trigger';
  new.score_source_url := null;
  new.score_sync_failure_reason := null;

  return new;
end;
$function$;
