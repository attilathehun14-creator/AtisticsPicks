-- Single RPC that returns every match row (daily / kombine / roll) whose
-- parent's date is in the active window (yesterday / today / tomorrow) and
-- which has a `live_source_match_id` bound.
--
-- Replaces 5 separate PostgREST SELECTs from each subscriber:
--   - VDS PM2 mackolik-live-runner (every 60s)
--   - mackolik-lp-secondary edge function (every 60s via pg_cron)
--
-- Returns a flat list (live_source_match_id, target_table, target_id) that
-- both subscribers fold into their `Map<matchId, [{table,id}]>` cache.
--
-- security definer + grant execute to service_role only — RLS still gates
-- non-service callers from the underlying tables.

create or replace function public.get_live_watch_list()
returns table (
  live_source_match_id bigint,
  target_table text,
  target_id bigint
)
language sql
stable
security definer
set search_path to 'public', 'pg_catalog'
as $function$
  with active_dates as (
    select array[
      (current_date - 1)::date,
      current_date,
      (current_date + 1)::date
    ] as d
  )
  select
    dm.live_source_match_id::bigint,
    'daily_matches'::text,
    dm.id::bigint
  from daily_matches dm
  cross join active_dates ad
  where dm.live_source_match_id is not null
    and dm.match_date = any (ad.d)

  union all

  select
    km.live_source_match_id::bigint,
    'gunun_kombinesi_matches'::text,
    km.id::bigint
  from gunun_kombinesi_matches km
  join gunun_kombinesi gk on gk.id = km.kombine_id
  cross join active_dates ad
  where km.live_source_match_id is not null
    and coalesce(gk.display_date, gk.kombine_date) = any (ad.d)

  union all

  select
    rm.live_source_match_id::bigint,
    'whatsapp_roll_matches'::text,
    rm.id::bigint
  from whatsapp_roll_matches rm
  join whatsapp_special_rolls wr on wr.id = rm.roll_id
  cross join active_dates ad
  where rm.live_source_match_id is not null
    and coalesce(wr.display_date, wr.roll_date) = any (ad.d)
$function$;

revoke all on function public.get_live_watch_list() from public;
grant execute on function public.get_live_watch_list() to service_role;
