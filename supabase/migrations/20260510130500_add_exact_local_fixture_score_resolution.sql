create or replace function public.score_sync_resolve_local_fixture_copies(
  p_limit integer default 50
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 500);
  v_updated_total integer := 0;
  v_rows integer := 0;
begin
  with scored_sources as (
    select
      dm.home_team,
      dm.away_team,
      dm.match_date::date as match_date,
      dm.match_time::text as match_time,
      dm.result_status::text as result_status,
      dm.match_score::text as match_score
    from public.daily_matches dm
    where coalesce(dm.match_score, '') <> ''

    union all

    select
      gkm.home_team,
      gkm.away_team,
      coalesce(gk.display_date, gk.kombine_date)::date as match_date,
      gkm.match_time::text as match_time,
      gk.result_status::text as result_status,
      gkm.match_score::text as match_score
    from public.gunun_kombinesi_matches gkm
    join public.gunun_kombinesi gk on gk.id = gkm.kombine_id
    where coalesce(gkm.match_score, '') <> ''

    union all

    select
      wrm.home_team,
      wrm.away_team,
      coalesce(wsr.display_date, wsr.roll_date)::date as match_date,
      wrm.match_time::text as match_time,
      wsr.result_status::text as result_status,
      wrm.match_score::text as match_score
    from public.whatsapp_roll_matches wrm
    join public.whatsapp_special_rolls wsr on wsr.id = wrm.roll_id
    where coalesce(wrm.match_score, '') <> ''
  ),
  unique_scored_sources as (
    select
      home_team,
      away_team,
      match_date,
      coalesce(match_time, '') as match_time,
      min(match_score) as match_score,
      min(result_status) as result_status
    from scored_sources
    group by home_team, away_team, match_date, coalesce(match_time, '')
    having count(distinct match_score) = 1
  ),
  daily_candidates as (
    select
      dm.id,
      uss.match_score,
      uss.result_status
    from public.daily_matches dm
    join unique_scored_sources uss
      on uss.home_team = dm.home_team
     and uss.away_team = dm.away_team
     and uss.match_date = dm.match_date::date
     and uss.match_time = coalesce(dm.match_time::text, '')
    where coalesce(dm.match_score, '') = ''
    order by dm.match_date asc, dm.match_time asc, dm.id asc
    limit v_limit
  )
  update public.daily_matches dm
  set
    match_score = dc.match_score,
    result_status = coalesce(nullif(dc.result_status, ''), dm.result_status),
    score_sync_status = 'resolved',
    score_source = 'local-db',
    score_source_url = null,
    score_sync_failure_reason = null,
    score_last_checked_at = now(),
    score_resolved_at = now()
  from daily_candidates dc
  where dm.id = dc.id;

  get diagnostics v_rows = row_count;
  v_updated_total := v_updated_total + v_rows;

  with scored_sources as (
    select
      dm.home_team,
      dm.away_team,
      dm.match_date::date as match_date,
      dm.match_time::text as match_time,
      dm.result_status::text as result_status,
      dm.match_score::text as match_score
    from public.daily_matches dm
    where coalesce(dm.match_score, '') <> ''

    union all

    select
      gkm.home_team,
      gkm.away_team,
      coalesce(gk.display_date, gk.kombine_date)::date as match_date,
      gkm.match_time::text as match_time,
      gk.result_status::text as result_status,
      gkm.match_score::text as match_score
    from public.gunun_kombinesi_matches gkm
    join public.gunun_kombinesi gk on gk.id = gkm.kombine_id
    where coalesce(gkm.match_score, '') <> ''

    union all

    select
      wrm.home_team,
      wrm.away_team,
      coalesce(wsr.display_date, wsr.roll_date)::date as match_date,
      wrm.match_time::text as match_time,
      wsr.result_status::text as result_status,
      wrm.match_score::text as match_score
    from public.whatsapp_roll_matches wrm
    join public.whatsapp_special_rolls wsr on wsr.id = wrm.roll_id
    where coalesce(wrm.match_score, '') <> ''
  ),
  unique_scored_sources as (
    select
      home_team,
      away_team,
      match_date,
      coalesce(match_time, '') as match_time,
      min(match_score) as match_score
    from scored_sources
    group by home_team, away_team, match_date, coalesce(match_time, '')
    having count(distinct match_score) = 1
  ),
  kombine_candidates as (
    select
      gkm.id,
      uss.match_score
    from public.gunun_kombinesi_matches gkm
    join public.gunun_kombinesi gk on gk.id = gkm.kombine_id
    join unique_scored_sources uss
      on uss.home_team = gkm.home_team
     and uss.away_team = gkm.away_team
     and uss.match_date = coalesce(gk.display_date, gk.kombine_date)::date
     and uss.match_time = coalesce(gkm.match_time::text, '')
    where coalesce(gkm.match_score, '') = ''
    order by coalesce(gk.display_date, gk.kombine_date) asc, gkm.match_time asc, gkm.id asc
    limit v_limit
  )
  update public.gunun_kombinesi_matches gkm
  set
    match_score = kc.match_score,
    score_sync_status = 'resolved',
    score_source = 'local-db',
    score_source_url = null,
    score_sync_failure_reason = null,
    score_last_checked_at = now(),
    score_resolved_at = now()
  from kombine_candidates kc
  where gkm.id = kc.id;

  get diagnostics v_rows = row_count;
  v_updated_total := v_updated_total + v_rows;

  with scored_sources as (
    select
      dm.home_team,
      dm.away_team,
      dm.match_date::date as match_date,
      dm.match_time::text as match_time,
      dm.result_status::text as result_status,
      dm.match_score::text as match_score
    from public.daily_matches dm
    where coalesce(dm.match_score, '') <> ''

    union all

    select
      gkm.home_team,
      gkm.away_team,
      coalesce(gk.display_date, gk.kombine_date)::date as match_date,
      gkm.match_time::text as match_time,
      gk.result_status::text as result_status,
      gkm.match_score::text as match_score
    from public.gunun_kombinesi_matches gkm
    join public.gunun_kombinesi gk on gk.id = gkm.kombine_id
    where coalesce(gkm.match_score, '') <> ''

    union all

    select
      wrm.home_team,
      wrm.away_team,
      coalesce(wsr.display_date, wsr.roll_date)::date as match_date,
      wrm.match_time::text as match_time,
      wsr.result_status::text as result_status,
      wrm.match_score::text as match_score
    from public.whatsapp_roll_matches wrm
    join public.whatsapp_special_rolls wsr on wsr.id = wrm.roll_id
    where coalesce(wrm.match_score, '') <> ''
  ),
  unique_scored_sources as (
    select
      home_team,
      away_team,
      match_date,
      coalesce(match_time, '') as match_time,
      min(match_score) as match_score
    from scored_sources
    group by home_team, away_team, match_date, coalesce(match_time, '')
    having count(distinct match_score) = 1
  ),
  roll_candidates as (
    select
      wrm.id,
      uss.match_score
    from public.whatsapp_roll_matches wrm
    join public.whatsapp_special_rolls wsr on wsr.id = wrm.roll_id
    join unique_scored_sources uss
      on uss.home_team = wrm.home_team
     and uss.away_team = wrm.away_team
     and uss.match_date = coalesce(wsr.display_date, wsr.roll_date)::date
     and uss.match_time = coalesce(wrm.match_time::text, '')
    where coalesce(wrm.match_score, '') = ''
    order by coalesce(wsr.display_date, wsr.roll_date) asc, wrm.match_time asc, wrm.id asc
    limit v_limit
  )
  update public.whatsapp_roll_matches wrm
  set
    match_score = rc.match_score,
    score_sync_status = 'resolved',
    score_source = 'local-db',
    score_source_url = null,
    score_sync_failure_reason = null,
    score_last_checked_at = now(),
    score_resolved_at = now()
  from roll_candidates rc
  where wrm.id = rc.id;

  get diagnostics v_rows = row_count;
  v_updated_total := v_updated_total + v_rows;

  return v_updated_total;
end;
$$;

revoke all on function public.score_sync_resolve_local_fixture_copies(integer) from public;
grant execute on function public.score_sync_resolve_local_fixture_copies(integer) to authenticated;
