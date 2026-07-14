-- Replaces N round-trip per-row UPDATEs in mackolik-live-sync with a single
-- RPC call per target table.
--
-- The RPC also dedups: a row is only updated when the new snapshot is actually
-- different from what's already there. That stops three downstream side-effects
-- that previously fired on every 30s tick regardless of change:
--   - handle_daily_match_update bumping updated_at,
--   - realtime sending push messages on every tick,
--   - the audit/observability path generating noise.
--
-- Input: p_rows is a JSON array of objects shaped like
--   { "id": 123, "live_source_match_id": 4305526, "live_status_code": 4,
--     "live_status_label": "MS", "live_home_goals": 2, "live_away_goals": 3,
--     "live_score": "2:3", "live_last_synced_at": "2026-05-13T08:00:00Z" }
-- Returns number of rows whose live_* state actually changed.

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
      live_home_goals = nd.live_home_goals,
      live_away_goals = nd.live_away_goals,
      live_score = nd.live_score,
      live_last_synced_at = nd.live_last_synced_at
    from new_data nd
    where dm.id = nd.id
      and (
        dm.live_status_code is distinct from nd.live_status_code
        or dm.live_status_label is distinct from nd.live_status_label
        or dm.live_home_goals is distinct from nd.live_home_goals
        or dm.live_away_goals is distinct from nd.live_away_goals
        or dm.live_score is distinct from nd.live_score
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
      live_home_goals = nd.live_home_goals,
      live_away_goals = nd.live_away_goals,
      live_score = nd.live_score,
      live_last_synced_at = nd.live_last_synced_at
    from new_data nd
    where gm.id = nd.id
      and (
        gm.live_status_code is distinct from nd.live_status_code
        or gm.live_status_label is distinct from nd.live_status_label
        or gm.live_home_goals is distinct from nd.live_home_goals
        or gm.live_away_goals is distinct from nd.live_away_goals
        or gm.live_score is distinct from nd.live_score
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
      live_home_goals = nd.live_home_goals,
      live_away_goals = nd.live_away_goals,
      live_score = nd.live_score,
      live_last_synced_at = nd.live_last_synced_at
    from new_data nd
    where wm.id = nd.id
      and (
        wm.live_status_code is distinct from nd.live_status_code
        or wm.live_status_label is distinct from nd.live_status_label
        or wm.live_home_goals is distinct from nd.live_home_goals
        or wm.live_away_goals is distinct from nd.live_away_goals
        or wm.live_score is distinct from nd.live_score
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
