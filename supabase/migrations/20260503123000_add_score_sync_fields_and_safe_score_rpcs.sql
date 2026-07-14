alter table public.daily_matches
  add column if not exists score_sync_status text not null default 'idle',
  add column if not exists score_resolved_at timestamptz,
  add column if not exists score_last_checked_at timestamptz,
  add column if not exists score_source text,
  add column if not exists score_source_url text;

alter table public.gunun_kombinesi_matches
  add column if not exists match_score text,
  add column if not exists score_sync_status text not null default 'idle',
  add column if not exists score_resolved_at timestamptz,
  add column if not exists score_last_checked_at timestamptz,
  add column if not exists score_source text,
  add column if not exists score_source_url text;

alter table public.whatsapp_roll_matches
  add column if not exists match_score text,
  add column if not exists score_sync_status text not null default 'idle',
  add column if not exists score_resolved_at timestamptz,
  add column if not exists score_last_checked_at timestamptz,
  add column if not exists score_source text,
  add column if not exists score_source_url text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'daily_matches_score_sync_status_check'
  ) then
    alter table public.daily_matches
      add constraint daily_matches_score_sync_status_check
      check (score_sync_status in ('idle', 'pending', 'resolved', 'failed'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'gunun_kombinesi_matches_score_sync_status_check'
  ) then
    alter table public.gunun_kombinesi_matches
      add constraint gunun_kombinesi_matches_score_sync_status_check
      check (score_sync_status in ('idle', 'pending', 'resolved', 'failed'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'whatsapp_roll_matches_score_sync_status_check'
  ) then
    alter table public.whatsapp_roll_matches
      add constraint whatsapp_roll_matches_score_sync_status_check
      check (score_sync_status in ('idle', 'pending', 'resolved', 'failed'));
  end if;
end $$;

update public.daily_matches
set
  score_sync_status = case
    when coalesce(nullif(trim(match_score), ''), '') <> '' then 'resolved'
    when result_status in ('Kazandı', 'Kaybetti') and match_date >= date '2026-05-01' then 'pending'
    else 'idle'
  end,
  score_resolved_at = case
    when coalesce(nullif(trim(match_score), ''), '') <> '' and score_resolved_at is null then now()
    else score_resolved_at
  end
where score_sync_status is null
   or score_sync_status = 'idle'
   or score_sync_status = 'pending'
   or score_sync_status = 'failed'
   or score_sync_status = 'resolved';

update public.gunun_kombinesi_matches gm
set
  score_sync_status = case
    when coalesce(nullif(trim(gm.match_score), ''), '') <> '' then 'resolved'
    when gk.result_status in ('Kazandı', 'Kaybetti')
      and coalesce(gk.display_date, gk.kombine_date) >= date '2026-05-01' then 'pending'
    else 'idle'
  end,
  score_resolved_at = case
    when coalesce(nullif(trim(gm.match_score), ''), '') <> '' and gm.score_resolved_at is null then now()
    else gm.score_resolved_at
  end
from public.gunun_kombinesi gk
where gk.id = gm.kombine_id;

update public.whatsapp_roll_matches wm
set
  score_sync_status = case
    when coalesce(nullif(trim(wm.match_score), ''), '') <> '' then 'resolved'
    when wr.result_status in ('Kazandı', 'Kaybetti')
      and coalesce(wr.display_date, wr.roll_date) >= date '2026-05-01' then 'pending'
    else 'idle'
  end,
  score_resolved_at = case
    when coalesce(nullif(trim(wm.match_score), ''), '') <> '' and wm.score_resolved_at is null then now()
    else wm.score_resolved_at
  end
from public.whatsapp_special_rolls wr
where wr.id = wm.roll_id;

drop function if exists public.get_daily_matches_safe(date);

create function public.get_daily_matches_safe(p_date date)
returns table(
    id integer,
    home_team text,
    away_team text,
    match_date date,
    match_time time without time zone,
    prediction text,
    analysis text,
    category text,
    confidence numeric,
    required_tickets integer,
    base_odd numeric,
    is_signature_match boolean,
    analyst_name text,
    result_status text,
    match_score text,
    score_sync_status text,
    result text,
    is_content_locked boolean,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
)
language sql
security definer
set search_path = public
as $$
    select
        dm.id,
        dm.home_team,
        dm.away_team,
        dm.match_date,
        dm.match_time,
        case
            when dm.required_tickets = 0 then dm.prediction
            when public.user_has_unlocked(dm.id::text, 'daily_match') then dm.prediction
            when dm.result_status <> 'Bekleniyor' then dm.prediction
            else null
        end as prediction,
        case
            when dm.required_tickets = 0 then dm.analysis
            when public.user_has_unlocked(dm.id::text, 'daily_match') then dm.analysis
            when dm.result_status <> 'Bekleniyor' then dm.analysis
            else null
        end as analysis,
        dm.category,
        dm.confidence,
        dm.required_tickets,
        dm.base_odd,
        dm.is_signature_match,
        dm.analyst_name,
        dm.result_status,
        dm.match_score,
        dm.score_sync_status,
        dm.result,
        dm.is_content_locked,
        dm.created_at,
        dm.updated_at
    from public.daily_matches dm
    where dm.match_date = p_date
    order by dm.created_at desc;
$$;

create or replace function public.get_premium_content(p_analysis_id text, p_analysis_type text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_numeric_id integer;
    v_result jsonb;
begin
    if v_uid is null then
        return null;
    end if;

    if p_analysis_id is null or btrim(p_analysis_id) = '' or p_analysis_type is null or btrim(p_analysis_type) = '' then
        return null;
    end if;

    v_numeric_id := nullif(regexp_replace(p_analysis_id, '[^0-9]', '', 'g'), '')::integer;

    if v_numeric_id is null then
        return null;
    end if;

    if not exists (
        select 1
        from public.unlocked_analyses ua
        where ua.user_id = v_uid
          and ua.analysis_type = p_analysis_type
          and ua.match_id in (
              p_analysis_id,
              regexp_replace(p_analysis_id, '[^0-9]', '', 'g')
          )
    ) then
        insert into public.security_violations (user_id, violation_type, details)
        values (
            v_uid,
            'unauthorized_content_access',
            jsonb_build_object('analysis_id', p_analysis_id, 'analysis_type', p_analysis_type)
        );
        return null;
    end if;

    if p_analysis_type in ('daily_match', 'imza_maci') then
        select jsonb_build_object(
            'prediction',  dm.prediction,
            'analysis',    dm.analysis,
            'match_score', dm.match_score,
            'score_sync_status', dm.score_sync_status
        )
        into v_result
        from public.daily_matches dm
        where dm.id = v_numeric_id;

    elsif p_analysis_type = 'gunun_kombinesi' then
        select jsonb_build_object(
            'matches', coalesce(
                jsonb_agg(
                    jsonb_build_object(
                        'id',         gm.id,
                        'home_team',  gm.home_team,
                        'away_team',  gm.away_team,
                        'match_time', gm.match_time,
                        'prediction', gm.prediction,
                        'match_score', gm.match_score,
                        'score_sync_status', gm.score_sync_status
                    ) order by gm.match_time
                ),
                '[]'::jsonb
            )
        )
        into v_result
        from public.gunun_kombinesi_matches gm
        where gm.kombine_id = v_numeric_id;

    elsif p_analysis_type = 'whatsapp_roll' then
        select jsonb_build_object(
            'matches', coalesce(
                jsonb_agg(
                    jsonb_build_object(
                        'id',         wm.id,
                        'home_team',  wm.home_team,
                        'away_team',  wm.away_team,
                        'match_time', wm.match_time,
                        'prediction', wm.prediction,
                        'match_score', wm.match_score,
                        'score_sync_status', wm.score_sync_status
                    ) order by wm.match_time
                ),
                '[]'::jsonb
            )
        )
        into v_result
        from public.whatsapp_roll_matches wm
        where wm.roll_id = v_numeric_id;

    elsif p_analysis_type = 'player_prediction' then
        select jsonb_build_object(
            'prediction', pp.prediction,
            'analysis',   pp.analysis
        )
        into v_result
        from public.player_predictions pp
        where pp.id = v_numeric_id;

    else
        return null;
    end if;

    return v_result;
end;
$$;

grant select(score_sync_status, score_resolved_at, score_last_checked_at, score_source, score_source_url)
on table public.daily_matches to anon, authenticated, service_role;

grant select(match_score, score_sync_status, score_resolved_at, score_last_checked_at, score_source, score_source_url)
on table public.gunun_kombinesi_matches to anon, authenticated, service_role;

grant select(match_score, score_sync_status, score_resolved_at, score_last_checked_at, score_source, score_source_url)
on table public.whatsapp_roll_matches to anon, authenticated, service_role;
