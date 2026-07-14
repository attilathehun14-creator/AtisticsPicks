-- Bundles the three home-page sections into a single round-trip:
--   - daily matches (with premium-content gating identical to
--     get_daily_matches_safe),
--   - gunun_kombinesi (parent rows + their match children),
--   - whatsapp_special_rolls (parent rows + their match children).
--
-- The home page previously made 3 separate calls (one RPC + two table
-- selects) on initial load AND on every 30s poll. Combining into one RPC
-- halves perceived latency on the homepage and aligns realtime invalidation
-- with a single cache key on the client.
--
-- Premium gating semantics for daily picks are preserved bit-for-bit so we
-- can keep using this RPC for the un-bundled get_daily_matches_safe consumer
-- as well if desired.

create or replace function public.get_homepage_picks_safe(p_date date)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'pg_catalog'
as $function$
declare
  v_daily jsonb;
  v_kombine jsonb;
  v_roll jsonb;
begin
  -- Daily matches with the same gating rules as get_daily_matches_safe.
  select coalesce(jsonb_agg(to_jsonb(d) order by d.created_at desc), '[]'::jsonb)
  into v_daily
  from (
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
      dm.updated_at,
      dm.live_source_match_id,
      dm.live_status_code,
      dm.live_status_label,
      dm.live_home_goals,
      dm.live_away_goals,
      dm.live_score,
      dm.live_last_synced_at
    from public.daily_matches dm
    where dm.match_date = p_date
  ) d;

  -- Kombine: parents that fall on p_date by either display_date or kombine_date,
  -- with their match children embedded.
  select coalesce(jsonb_agg(to_jsonb(k) order by k.created_at desc), '[]'::jsonb)
  into v_kombine
  from (
    select
      gk.id,
      gk.title,
      gk.total_odd_iddaa,
      gk.total_odd_abroad,
      gk.required_tickets,
      gk.category,
      gk.kombine_date,
      gk.display_date,
      gk.analyst_name,
      gk.result_status,
      gk.start_time,
      gk.confidence,
      gk.is_content_locked,
      gk.created_at,
      gk.updated_at,
      coalesce(
        (
          select jsonb_agg(jsonb_build_object(
            'id', gm.id,
            'home_team', gm.home_team,
            'away_team', gm.away_team,
            'prediction', gm.prediction,
            'match_time', gm.match_time,
            'match_score', gm.match_score,
            'score_sync_status', gm.score_sync_status,
            'live_status_code', gm.live_status_code,
            'live_status_label', gm.live_status_label,
            'live_score', gm.live_score,
            'live_home_goals', gm.live_home_goals,
            'live_away_goals', gm.live_away_goals,
            'live_last_synced_at', gm.live_last_synced_at
          ) order by gm.match_time)
          from public.gunun_kombinesi_matches gm
          where gm.kombine_id = gk.id
        ),
        '[]'::jsonb
      ) as gunun_kombinesi_matches
    from public.gunun_kombinesi gk
    where gk.display_date = p_date or gk.kombine_date = p_date
  ) k;

  -- Whatsapp special rolls: same shape.
  select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc), '[]'::jsonb)
  into v_roll
  from (
    select
      wsr.id,
      wsr.title,
      wsr.total_odd_iddaa,
      wsr.total_odd_abroad,
      wsr.required_tickets,
      wsr.category,
      wsr.roll_date,
      wsr.display_date,
      wsr.analyst_name,
      wsr.result_status,
      wsr.start_time,
      wsr.confidence,
      wsr.is_content_locked,
      wsr.created_at,
      wsr.updated_at,
      coalesce(
        (
          select jsonb_agg(jsonb_build_object(
            'id', wm.id,
            'home_team', wm.home_team,
            'away_team', wm.away_team,
            'prediction', wm.prediction,
            'match_time', wm.match_time,
            'match_score', wm.match_score,
            'score_sync_status', wm.score_sync_status,
            'live_status_code', wm.live_status_code,
            'live_status_label', wm.live_status_label,
            'live_score', wm.live_score,
            'live_home_goals', wm.live_home_goals,
            'live_away_goals', wm.live_away_goals,
            'live_last_synced_at', wm.live_last_synced_at
          ) order by wm.match_time)
          from public.whatsapp_roll_matches wm
          where wm.roll_id = wsr.id
        ),
        '[]'::jsonb
      ) as whatsapp_roll_matches
    from public.whatsapp_special_rolls wsr
    where wsr.display_date = p_date or wsr.roll_date = p_date
  ) r;

  return jsonb_build_object(
    'daily_matches', v_daily,
    'gunun_kombinesi', v_kombine,
    'whatsapp_special_rolls', v_roll
  );
end;
$function$;

grant execute on function public.get_homepage_picks_safe(date) to anon, authenticated, service_role;
