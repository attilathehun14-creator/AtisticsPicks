create or replace function public.admin_score_sync_report()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_report jsonb;
begin
  select pp.role
  into v_role
  from public.profiles_private pp
  where pp.id = auth.uid();

  if v_role not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  with all_rows as (
    select
      'daily_match'::text as source_type,
      'Tekli Maç'::text as source_label,
      dm.id::bigint as id,
      dm.home_team,
      dm.away_team,
      dm.match_date::date as match_date,
      dm.match_time::text as match_time,
      null::text as parent_title,
      dm.result_status::text as effective_result_status,
      dm.match_score::text as match_score,
      dm.score_sync_status::text as score_sync_status,
      dm.score_sync_failure_reason::text as score_sync_failure_reason
    from public.daily_matches dm

    union all

    select
      'gunun_kombinesi_match'::text as source_type,
      'Kombine Alt Maçı'::text as source_label,
      gkm.id::bigint as id,
      gkm.home_team,
      gkm.away_team,
      coalesce(gk.display_date, gk.kombine_date)::date as match_date,
      gkm.match_time::text as match_time,
      gk.title::text as parent_title,
      gk.result_status::text as effective_result_status,
      gkm.match_score::text as match_score,
      gkm.score_sync_status::text as score_sync_status,
      gkm.score_sync_failure_reason::text as score_sync_failure_reason
    from public.gunun_kombinesi_matches gkm
    join public.gunun_kombinesi gk on gk.id = gkm.kombine_id

    union all

    select
      'whatsapp_roll_match'::text as source_type,
      'Roll Alt Maçı'::text as source_label,
      wrm.id::bigint as id,
      wrm.home_team,
      wrm.away_team,
      coalesce(wsr.display_date, wsr.roll_date)::date as match_date,
      wrm.match_time::text as match_time,
      wsr.title::text as parent_title,
      wsr.result_status::text as effective_result_status,
      wrm.match_score::text as match_score,
      wrm.score_sync_status::text as score_sync_status,
      wrm.score_sync_failure_reason::text as score_sync_failure_reason
    from public.whatsapp_roll_matches wrm
    join public.whatsapp_special_rolls wsr on wsr.id = wrm.roll_id
  ),
  normalized_rows as (
    select
      *,
      coalesce(match_score, '') as score_text,
      coalesce(effective_result_status, '') as result_text,
      coalesce(score_sync_status, 'idle') as sync_text
    from all_rows
  ),
  missing_rows as (
    select *
    from normalized_rows
    where
      score_text = ''
      or score_text = '-:-'
      or score_text = '--:--'
      or score_text ~ '^-+\s*:\s*-+$'
  ),
  concluded_missing_rows as (
    select *
    from missing_rows
    where result_text in ('Kazandı', 'Kaybetti')
    order by match_date desc nulls last, match_time desc nulls last, id desc
  ),
  waiting_missing_rows as (
    select *
    from missing_rows
    where result_text not in ('Kazandı', 'Kaybetti', 'İptal')
    order by match_date desc nulls last, match_time desc nulls last, id desc
  ),
  resolved_rows as (
    select *
    from normalized_rows
    where sync_text = 'resolved'
    order by match_date desc nulls last, match_time desc nulls last, id desc
  ),
  failed_rows as (
    select *
    from normalized_rows
    where sync_text = 'failed'
    order by match_date desc nulls last, match_time desc nulls last, id desc
  ),
  pending_rows as (
    select *
    from normalized_rows
    where sync_text = 'pending'
    order by match_date desc nulls last, match_time desc nulls last, id desc
  )
  select jsonb_build_object(
    'coverage_total', jsonb_build_object(
      'concluded', (select count(*) from normalized_rows where result_text in ('Kazandı', 'Kaybetti')),
      'scored', (select count(*) from normalized_rows where result_text in ('Kazandı', 'Kaybetti') and not (score_text = '' or score_text = '-:-' or score_text = '--:--' or score_text ~ '^-+\s*:\s*-+$')),
      'missing', (select count(*) from concluded_missing_rows)
    ),
    'waiting_total', (select count(*) from waiting_missing_rows),
    'total', jsonb_build_object(
      'pending', (select count(*) from pending_rows),
      'resolved', (select count(*) from resolved_rows),
      'failed', (select count(*) from failed_rows)
    ),
    'eligible_rows', coalesce((
      select jsonb_agg(to_jsonb(concluded_missing_rows.*))
      from concluded_missing_rows
    ), '[]'::jsonb),
    'waiting_rows', coalesce((
      select jsonb_agg(to_jsonb(waiting_missing_rows.*))
      from waiting_missing_rows
    ), '[]'::jsonb),
    'resolved_rows', coalesce((
      select jsonb_agg(to_jsonb(resolved_rows.*))
      from resolved_rows
    ), '[]'::jsonb),
    'failed_rows', coalesce((
      select jsonb_agg(to_jsonb(failed_rows.*))
      from failed_rows
    ), '[]'::jsonb),
    'pending_rows', coalesce((
      select jsonb_agg(to_jsonb(pending_rows.*))
      from pending_rows
    ), '[]'::jsonb)
  )
  into v_report;

  return coalesce(v_report, '{}'::jsonb);
end;
$$;

revoke all on function public.admin_score_sync_report() from public;
grant execute on function public.admin_score_sync_report() to authenticated;

notify pgrst, 'reload schema';
