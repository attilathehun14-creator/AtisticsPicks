drop function if exists public.admin_list_recent_entries(integer, integer, text, date);

create or replace function public.admin_list_recent_entries(
  p_size integer default 25,
  p_page integer default 0,
  p_filter text default 'all',
  p_selected_date date default null
)
returns table (
  id bigint,
  entry_type text,
  entry_key text,
  home_team text,
  away_team text,
  home_team_unique_key text,
  away_team_unique_key text,
  player_name text,
  match_date date,
  display_date date,
  kombine_date date,
  roll_date date,
  match_time text,
  start_time text,
  category text,
  prediction text,
  analysis text,
  confidence numeric,
  required_tickets integer,
  base_odd numeric,
  odds numeric,
  analyst_name text,
  result_status text,
  match_score text,
  score_sync_status text,
  is_signature_match boolean,
  is_content_locked boolean,
  title text,
  total_odd_iddaa numeric,
  total_odd_abroad numeric,
  created_at timestamptz,
  matches jsonb
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_size integer := least(greatest(coalesce(p_size, 25), 1), 100);
  v_page integer := greatest(coalesce(p_page, 0), 0);
begin
  select pp.role
  into v_role
  from public.profiles_private pp
  where pp.id = auth.uid();

  if v_role not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  return query
  with combined as (
    select
      dm.id::bigint as id,
      'daily_match'::text as entry_type,
      ('daily_match_' || dm.id)::text as entry_key,
      dm.home_team,
      dm.away_team,
      dm.home_team_unique_key,
      dm.away_team_unique_key,
      null::text as player_name,
      dm.match_date::date as match_date,
      null::date as display_date,
      null::date as kombine_date,
      null::date as roll_date,
      dm.match_time::text as match_time,
      null::text as start_time,
      dm.category,
      dm.prediction,
      dm.analysis,
      dm.confidence::numeric as confidence,
      dm.required_tickets,
      dm.base_odd::numeric as base_odd,
      null::numeric as odds,
      dm.analyst_name,
      dm.result_status,
      dm.match_score,
      dm.score_sync_status,
      dm.is_signature_match,
      null::boolean as is_content_locked,
      null::text as title,
      null::numeric as total_odd_iddaa,
      null::numeric as total_odd_abroad,
      dm.created_at,
      null::jsonb as matches
    from public.daily_matches dm
    where (p_selected_date is null or dm.match_date = p_selected_date)

    union all

    select
      pp.id::bigint as id,
      'player_prediction'::text as entry_type,
      ('player_prediction_' || pp.id)::text as entry_key,
      null::text as home_team,
      null::text as away_team,
      null::text as home_team_unique_key,
      null::text as away_team_unique_key,
      pp.player_name,
      null::date as match_date,
      pp.display_date::date as display_date,
      null::date as kombine_date,
      null::date as roll_date,
      pp.match_time::text as match_time,
      null::text as start_time,
      pp.category,
      pp.prediction,
      pp.analysis,
      pp.confidence::numeric as confidence,
      pp.required_tickets,
      null::numeric as base_odd,
      pp.odds::numeric as odds,
      null::text as analyst_name,
      pp.result_status,
      null::text as match_score,
      null::text as score_sync_status,
      null::boolean as is_signature_match,
      pp.is_content_locked,
      null::text as title,
      null::numeric as total_odd_iddaa,
      null::numeric as total_odd_abroad,
      pp.created_at,
      null::jsonb as matches
    from public.player_predictions pp
    where (p_selected_date is null or pp.display_date = p_selected_date)

    union all

    select
      gk.id::bigint as id,
      'gunun_kombinesi'::text as entry_type,
      ('gunun_kombinesi_' || gk.id)::text as entry_key,
      null::text as home_team,
      null::text as away_team,
      null::text as home_team_unique_key,
      null::text as away_team_unique_key,
      null::text as player_name,
      null::date as match_date,
      gk.display_date::date as display_date,
      gk.kombine_date::date as kombine_date,
      null::date as roll_date,
      null::text as match_time,
      gk.start_time::text as start_time,
      gk.category,
      null::text as prediction,
      null::text as analysis,
      gk.confidence::numeric as confidence,
      gk.required_tickets,
      null::numeric as base_odd,
      null::numeric as odds,
      gk.analyst_name,
      gk.result_status,
      null::text as match_score,
      null::text as score_sync_status,
      null::boolean as is_signature_match,
      null::boolean as is_content_locked,
      gk.title,
      gk.total_odd_iddaa::numeric,
      gk.total_odd_abroad::numeric,
      gk.created_at,
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', gm.id,
            'home_team', gm.home_team,
            'away_team', gm.away_team,
            'home_team_unique_key', gm.home_team_unique_key,
            'away_team_unique_key', gm.away_team_unique_key,
            'prediction', gm.prediction,
            'match_time', gm.match_time,
            'match_score', gm.match_score,
            'score_sync_status', gm.score_sync_status
          )
          order by gm.id asc
        )
        from public.gunun_kombinesi_matches gm
        where gm.kombine_id = gk.id
      ) as matches
    from public.gunun_kombinesi gk
    where (
      p_selected_date is null
      or gk.display_date = p_selected_date
      or gk.kombine_date = p_selected_date
    )

    union all

    select
      wr.id::bigint as id,
      'whatsapp_roll'::text as entry_type,
      ('whatsapp_roll_' || wr.id)::text as entry_key,
      null::text as home_team,
      null::text as away_team,
      null::text as home_team_unique_key,
      null::text as away_team_unique_key,
      null::text as player_name,
      null::date as match_date,
      wr.display_date::date as display_date,
      null::date as kombine_date,
      wr.roll_date::date as roll_date,
      null::text as match_time,
      wr.start_time::text as start_time,
      wr.category,
      null::text as prediction,
      null::text as analysis,
      wr.confidence::numeric as confidence,
      wr.required_tickets,
      null::numeric as base_odd,
      null::numeric as odds,
      wr.analyst_name,
      wr.result_status,
      null::text as match_score,
      null::text as score_sync_status,
      null::boolean as is_signature_match,
      wr.is_content_locked,
      wr.title,
      wr.total_odd_iddaa::numeric,
      wr.total_odd_abroad::numeric,
      wr.created_at,
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', wm.id,
            'home_team', wm.home_team,
            'away_team', wm.away_team,
            'home_team_unique_key', wm.home_team_unique_key,
            'away_team_unique_key', wm.away_team_unique_key,
            'prediction', wm.prediction,
            'match_time', wm.match_time,
            'match_score', wm.match_score,
            'score_sync_status', wm.score_sync_status
          )
          order by wm.id asc
        )
        from public.whatsapp_roll_matches wm
        where wm.roll_id = wr.id
      ) as matches
    from public.whatsapp_special_rolls wr
    where (
      p_selected_date is null
      or wr.display_date = p_selected_date
      or wr.roll_date = p_selected_date
    )
  )
  select c.*
  from combined c
  where (coalesce(p_filter, 'all') = 'all' or c.entry_type = p_filter)
  order by c.created_at desc nulls last, c.id desc
  offset (v_page * v_size)
  limit v_size;
end;
$$;
