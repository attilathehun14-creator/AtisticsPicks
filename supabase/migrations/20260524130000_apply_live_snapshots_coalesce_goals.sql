-- FIX (2026-05-24): apply_live_snapshots gelen NULL gol/skoru mevcut değerin
-- ÜZERİNE yazıyordu. Mackolik long-poll/secondary/reconcile yollarının üçü de
-- skor taşımayan olaylarda (kart / oyuncu değişikliği / devre) live_home_goals
-- / live_away_goals / live_score alanlarını null gönderebiliyor; eski sürüm
-- bunları olduğu gibi yazıp canlı skoru bir an SIFIRLIYORDU. Realtime bu null'ı
-- push edince frontend gol detektörü (useGoalDetector) skoru 1->0->1 görüp
-- SAHTE "gol iptal + gol" sesi çalıyordu; "Canlı 2-1" rozeti de bir an boşalıyordu.
--
-- Çözüm: gol + skor alanlarını COALESCE ile yaz — gelen null MEVCUT değeri asla
-- silmesin. Gerçek gol/iptal her zaman SAYI olarak geldiği için (null değil)
-- aynen işlenir; yalnızca null-ezme engellenir. Dedup WHERE de coalesce sonrası
-- değere göre çalışır, böylece sadece-null olay gereksiz UPDATE/Realtime
-- tetiklemez (churn de azalır).
--
-- Status alanları (live_status_code/label, source_match_id) davranışı AYNEN
-- korunur — yalnızca skor/gol alanları coalesce edilir.

create or replace function public.apply_live_snapshots(p_table text, p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
declare
  v_count integer := 0;
begin
  if p_table not in ('daily_matches','gunun_kombinesi_matches','whatsapp_roll_matches') then
    raise exception 'apply_live_snapshots: unsupported table %', p_table;
  end if;

  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    return 0;
  end if;

  if p_table = 'daily_matches' then
    with new_data as (
      select * from jsonb_to_recordset(p_rows) as r(
        id bigint,
        live_source_match_id bigint,
        live_status_code integer,
        live_status_label text,
        live_home_goals integer,
        live_away_goals integer,
        live_score text,
        live_last_synced_at timestamptz
      )
    )
    update public.daily_matches dm
    set
      live_source_match_id = nd.live_source_match_id,
      live_status_code = nd.live_status_code,
      live_status_label = nd.live_status_label,
      live_home_goals = coalesce(nd.live_home_goals, dm.live_home_goals),
      live_away_goals = coalesce(nd.live_away_goals, dm.live_away_goals),
      live_score = coalesce(nd.live_score, dm.live_score),
      live_last_synced_at = nd.live_last_synced_at
    from new_data nd
    where dm.id = nd.id
      and (
        dm.live_status_code is distinct from nd.live_status_code
        or dm.live_status_label is distinct from nd.live_status_label
        or dm.live_home_goals is distinct from coalesce(nd.live_home_goals, dm.live_home_goals)
        or dm.live_away_goals is distinct from coalesce(nd.live_away_goals, dm.live_away_goals)
        or dm.live_score is distinct from coalesce(nd.live_score, dm.live_score)
        or dm.live_source_match_id is distinct from nd.live_source_match_id
      );
    get diagnostics v_count = row_count;
    return v_count;
  end if;

  if p_table = 'gunun_kombinesi_matches' then
    with new_data as (
      select * from jsonb_to_recordset(p_rows) as r(
        id bigint,
        live_source_match_id bigint,
        live_status_code integer,
        live_status_label text,
        live_home_goals integer,
        live_away_goals integer,
        live_score text,
        live_last_synced_at timestamptz
      )
    )
    update public.gunun_kombinesi_matches gm
    set
      live_source_match_id = nd.live_source_match_id,
      live_status_code = nd.live_status_code,
      live_status_label = nd.live_status_label,
      live_home_goals = coalesce(nd.live_home_goals, gm.live_home_goals),
      live_away_goals = coalesce(nd.live_away_goals, gm.live_away_goals),
      live_score = coalesce(nd.live_score, gm.live_score),
      live_last_synced_at = nd.live_last_synced_at
    from new_data nd
    where gm.id = nd.id
      and (
        gm.live_status_code is distinct from nd.live_status_code
        or gm.live_status_label is distinct from nd.live_status_label
        or gm.live_home_goals is distinct from coalesce(nd.live_home_goals, gm.live_home_goals)
        or gm.live_away_goals is distinct from coalesce(nd.live_away_goals, gm.live_away_goals)
        or gm.live_score is distinct from coalesce(nd.live_score, gm.live_score)
        or gm.live_source_match_id is distinct from nd.live_source_match_id
      );
    get diagnostics v_count = row_count;
    return v_count;
  end if;

  if p_table = 'whatsapp_roll_matches' then
    with new_data as (
      select * from jsonb_to_recordset(p_rows) as r(
        id bigint,
        live_source_match_id bigint,
        live_status_code integer,
        live_status_label text,
        live_home_goals integer,
        live_away_goals integer,
        live_score text,
        live_last_synced_at timestamptz
      )
    )
    update public.whatsapp_roll_matches wm
    set
      live_source_match_id = nd.live_source_match_id,
      live_status_code = nd.live_status_code,
      live_status_label = nd.live_status_label,
      live_home_goals = coalesce(nd.live_home_goals, wm.live_home_goals),
      live_away_goals = coalesce(nd.live_away_goals, wm.live_away_goals),
      live_score = coalesce(nd.live_score, wm.live_score),
      live_last_synced_at = nd.live_last_synced_at
    from new_data nd
    where wm.id = nd.id
      and (
        wm.live_status_code is distinct from nd.live_status_code
        or wm.live_status_label is distinct from nd.live_status_label
        or wm.live_home_goals is distinct from coalesce(nd.live_home_goals, wm.live_home_goals)
        or wm.live_away_goals is distinct from coalesce(nd.live_away_goals, wm.live_away_goals)
        or wm.live_score is distinct from coalesce(nd.live_score, wm.live_score)
        or wm.live_source_match_id is distinct from nd.live_source_match_id
      );
    get diagnostics v_count = row_count;
    return v_count;
  end if;

  return 0;
end;
$function$;

revoke all on function public.apply_live_snapshots(text, jsonb) from public;
grant execute on function public.apply_live_snapshots(text, jsonb) to service_role;
