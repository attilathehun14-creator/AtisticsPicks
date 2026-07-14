-- Kombine + Roll safe RPC'leri: admin/moderator rolündeki kullanıcılar
-- ticket olmadan tüm içerikleri görebilir. Mevcut kurallar korunur:
-- (Ücretsiz kategori) VEYA (unlocked_analyses kaydı) VEYA (staff rol).
--
-- Staff override server-side enforce edilir: auth.uid() üzerinden
-- profiles_private.role okunur, JWT spoof'a karşı korunaklı. Demote olduğu
-- anda erişim biter (her çağrıda lookup).

create or replace function public.get_whatsapp_rolls_safe(p_date date)
returns jsonb
language sql
stable
security definer
set search_path = 'public', 'pg_catalog'
as $$
  with rolls as (
    select wr.*
    from public.whatsapp_special_rolls wr
    where wr.display_date = p_date or wr.roll_date = p_date
    order by wr.created_at desc
  ),
  user_unlocked as (
    select ua.match_id
    from public.unlocked_analyses ua
    where auth.uid() is not null and ua.user_id = auth.uid()
  ),
  is_staff as (
    select coalesce(
      (
        select pp.role in ('admin', 'moderator')
        from public.profiles_private pp
        where pp.id = auth.uid()
      ),
      false
    ) as yes
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'title', r.title,
    'total_odd_iddaa', r.total_odd_iddaa,
    'total_odd_abroad', r.total_odd_abroad,
    'required_tickets', r.required_tickets,
    'category', r.category,
    'roll_date', r.roll_date,
    'display_date', r.display_date,
    'analyst_name', r.analyst_name,
    'result_status', r.result_status,
    'start_time', r.start_time,
    'confidence', r.confidence,
    'is_content_locked', r.is_content_locked,
    'created_at', r.created_at,
    'updated_at', r.updated_at,
    'whatsapp_roll_matches', (
      with unlocked_check as (
        select (
          (select yes from is_staff)
          or r.category = 'Ücretsiz'
          or ('whatsapp_roll_' || r.id::text) in (select match_id from user_unlocked)
        ) as is_unlocked
      )
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', m.id,
        'home_team', case when uc.is_unlocked then m.home_team else null end,
        'away_team', case when uc.is_unlocked then m.away_team else null end,
        'prediction', case when uc.is_unlocked then m.prediction else null end,
        'match_time', m.match_time,
        'match_score', case when uc.is_unlocked then m.match_score else null end,
        'score_sync_status', case when uc.is_unlocked then m.score_sync_status else null end,
        'live_status_code', case when uc.is_unlocked then m.live_status_code else null end,
        'live_status_label', case when uc.is_unlocked then m.live_status_label else null end,
        'live_score', case when uc.is_unlocked then m.live_score else null end,
        'live_home_goals', case when uc.is_unlocked then m.live_home_goals else null end,
        'live_away_goals', case when uc.is_unlocked then m.live_away_goals else null end,
        'live_last_synced_at', case when uc.is_unlocked then m.live_last_synced_at else null end
      ) order by m.match_time, m.id), '[]'::jsonb)
      from public.whatsapp_roll_matches m
      cross join unlocked_check uc
      where m.roll_id = r.id
    )
  ) order by r.created_at desc), '[]'::jsonb)
  from rolls r
$$;

create or replace function public.get_gunun_kombinesi_safe(p_date date)
returns jsonb
language sql
stable
security definer
set search_path = 'public', 'pg_catalog'
as $$
  with kombines as (
    select gk.*
    from public.gunun_kombinesi gk
    where gk.display_date = p_date or gk.kombine_date = p_date
    order by gk.created_at desc
  ),
  user_unlocked as (
    select ua.match_id
    from public.unlocked_analyses ua
    where auth.uid() is not null and ua.user_id = auth.uid()
  ),
  is_staff as (
    select coalesce(
      (
        select pp.role in ('admin', 'moderator')
        from public.profiles_private pp
        where pp.id = auth.uid()
      ),
      false
    ) as yes
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', k.id,
    'title', k.title,
    'total_odd_iddaa', k.total_odd_iddaa,
    'total_odd_abroad', k.total_odd_abroad,
    'required_tickets', k.required_tickets,
    'category', k.category,
    'kombine_date', k.kombine_date,
    'display_date', k.display_date,
    'analyst_name', k.analyst_name,
    'result_status', k.result_status,
    'start_time', k.start_time,
    'confidence', k.confidence,
    'is_content_locked', k.is_content_locked,
    'created_at', k.created_at,
    'updated_at', k.updated_at,
    'gunun_kombinesi_matches', (
      with unlocked_check as (
        select (
          (select yes from is_staff)
          or k.category = 'Ücretsiz'
          or ('gunun_kombinesi_' || k.id::text) in (select match_id from user_unlocked)
        ) as is_unlocked
      )
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', m.id,
        'home_team', case when uc.is_unlocked then m.home_team else null end,
        'away_team', case when uc.is_unlocked then m.away_team else null end,
        'prediction', case when uc.is_unlocked then m.prediction else null end,
        'match_time', m.match_time,
        'match_score', case when uc.is_unlocked then m.match_score else null end,
        'score_sync_status', case when uc.is_unlocked then m.score_sync_status else null end,
        'live_status_code', case when uc.is_unlocked then m.live_status_code else null end,
        'live_status_label', case when uc.is_unlocked then m.live_status_label else null end,
        'live_score', case when uc.is_unlocked then m.live_score else null end,
        'live_home_goals', case when uc.is_unlocked then m.live_home_goals else null end,
        'live_away_goals', case when uc.is_unlocked then m.live_away_goals else null end,
        'live_last_synced_at', case when uc.is_unlocked then m.live_last_synced_at else null end
      ) order by m.match_time, m.id), '[]'::jsonb)
      from public.gunun_kombinesi_matches m
      cross join unlocked_check uc
      where m.kombine_id = k.id
    )
  ) order by k.created_at desc), '[]'::jsonb)
  from kombines k
$$;
