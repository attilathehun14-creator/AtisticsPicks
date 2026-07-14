-- Kombine + Roll için sıkı ticket gating.
--
-- Yeni ürün kuralı: Günün Kombinesi ve Whatsapp Special Roll kartlarında
-- prediction (ve tüm gerçek "premium" içerik) görünürlüğünün TEK koşulu
-- kullanıcının o kombine/roll'ü ticket ile açmış olmasıdır. result_status'un
-- "Bekleniyor"dan farklı olması (Kazandı/Kaybetti) artık otomatik unlock
-- saymaz. Ücretsiz kategorisi exception'ı korunur — admin "Ücretsiz" olarak
-- işaretlerse içerik herkese açık görünmeye devam eder.
--
-- Ek olarak bu migration eski bir bug'ı düzeltir: safe RPC'lerdeki unlock
-- karşılaştırması `r.id::text` (örn. "305") üzerinden yapılıyordu ama
-- unlocked_analyses.match_id formatı `whatsapp_roll_<id>` / `gunun_kombinesi_<id>`
-- (örn. "whatsapp_roll_305"). Yani unlocked kullanıcılar prediction'ı safe
-- RPC'den asla alamıyordu, sadece get_premium_content fallback'inden alıyordu.
-- Format düzeltildi.
--
-- Son olarak inner tablo RLS'lerinden "public_concluded" politikası
-- kaldırıldı: direkt PostgREST sorgusuyla bile concluded bir kombine/roll'ün
-- inner match satırları artık unlock olmadan görünmez. Safe RPC tek meşru
-- okuma yolu.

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
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', m.id,
        'home_team', m.home_team,
        'away_team', m.away_team,
        'prediction', case
          when r.category = 'Ücretsiz' then m.prediction
          when ('whatsapp_roll_' || r.id::text) in (select match_id from user_unlocked) then m.prediction
          else null
        end,
        'match_time', m.match_time,
        'match_score', m.match_score,
        'score_sync_status', m.score_sync_status,
        'live_status_code', m.live_status_code,
        'live_status_label', m.live_status_label,
        'live_score', m.live_score,
        'live_home_goals', m.live_home_goals,
        'live_away_goals', m.live_away_goals,
        'live_last_synced_at', m.live_last_synced_at
      ) order by m.match_time, m.id), '[]'::jsonb)
      from public.whatsapp_roll_matches m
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
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', m.id,
        'home_team', m.home_team,
        'away_team', m.away_team,
        'prediction', case
          when k.category = 'Ücretsiz' then m.prediction
          when ('gunun_kombinesi_' || k.id::text) in (select match_id from user_unlocked) then m.prediction
          else null
        end,
        'match_time', m.match_time,
        'match_score', m.match_score,
        'score_sync_status', m.score_sync_status,
        'live_status_code', m.live_status_code,
        'live_status_label', m.live_status_label,
        'live_score', m.live_score,
        'live_home_goals', m.live_home_goals,
        'live_away_goals', m.live_away_goals,
        'live_last_synced_at', m.live_last_synced_at
      ) order by m.match_time, m.id), '[]'::jsonb)
      from public.gunun_kombinesi_matches m
      where m.kombine_id = k.id
    )
  ) order by k.created_at desc), '[]'::jsonb)
  from kombines k
$$;

-- Defense in depth: direkt PostgREST sorguları için de inner satırlar
-- artık unlock olmadan görünmez. Concluded olsa bile.
drop policy if exists "public_concluded" on public.whatsapp_roll_matches;
drop policy if exists "public_concluded" on public.gunun_kombinesi_matches;
