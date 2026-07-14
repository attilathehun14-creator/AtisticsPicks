-- Tekli (daily_matches) için de staff override: admin + moderator rolündeki
-- kullanıcılar prediction + analysis'i ticket harcamadan görür. Mevcut
-- kurallar korunur: (required_tickets=0) VEYA (unlocked) VEYA (concluded)
-- VEYA (yeni: staff role).
--
-- get_homepage_picks_safe içindeki daily section'ı da aynı şekilde
-- güncellenir — bu RPC bundled homepage path için aktif değil ama
-- tutarlılık için aynı kurala tabi tutulur.

create or replace function public.get_daily_matches_safe(p_date date)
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
  created_at timestamptz,
  updated_at timestamptz,
  live_source_match_id bigint,
  live_status_code integer,
  live_status_label text,
  live_home_goals integer,
  live_away_goals integer,
  live_score text,
  live_last_synced_at timestamptz
)
language sql
stable
security definer
set search_path to 'public', 'pg_catalog'
as $$
  with is_staff as (
    select coalesce(
      (
        select pp.role in ('admin', 'moderator')
        from public.profiles_private pp
        where pp.id = auth.uid()
      ),
      false
    ) as yes
  )
  select
    dm.id,
    dm.home_team,
    dm.away_team,
    dm.match_date,
    dm.match_time,
    case
      when (select yes from is_staff) then dm.prediction
      when dm.required_tickets = 0 then dm.prediction
      when public.user_has_unlocked(dm.id::text, 'daily_match') then dm.prediction
      when dm.result_status <> 'Bekleniyor' then dm.prediction
      else null
    end as prediction,
    case
      when (select yes from is_staff) then dm.analysis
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
  order by dm.created_at desc;
$$;
