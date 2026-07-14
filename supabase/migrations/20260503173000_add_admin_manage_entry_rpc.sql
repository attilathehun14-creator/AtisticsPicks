create or replace function public.admin_manage_entry(
  p_action text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_action text := coalesce(trim(p_action), '');
  v_payload jsonb := coalesce(p_payload, '{}'::jsonb);
  v_now timestamptz := now();
  v_entry_type text;
  v_entry_id bigint;
  v_values jsonb;
  v_match_date date;
  v_result_status text;
  v_match_score text;
  v_score_sync_status text;
  v_header_payload jsonb;
  v_match_rows jsonb;
  v_is_roll boolean;
  v_header_id bigint;
  v_source_type text;
  v_normalized_score text;
begin
  select pp.role
  into v_role
  from public.profiles_private pp
  where pp.id = auth.uid();

  if v_role not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  if v_action = '' then
    raise exception 'Missing action';
  end if;

  if v_action = 'create_daily_match' then
    if nullif(trim(coalesce(v_payload->>'home_team', '')), '') is null
      or nullif(trim(coalesce(v_payload->>'away_team', '')), '') is null
      or nullif(trim(coalesce(v_payload->>'prediction', '')), '') is null then
      raise exception 'Bad request: Missing required daily match fields';
    end if;

    v_match_date := nullif(trim(coalesce(v_payload->>'match_date', '')), '')::date;
    v_result_status := nullif(trim(coalesce(v_payload->>'result_status', '')), '');
    v_match_score := nullif(trim(coalesce(v_payload->>'match_score', '')), '');
    v_score_sync_status := case
      when v_match_score is not null then 'resolved'
      when lower(coalesce(v_result_status, '')) in ('kazandı', 'kaybetti')
        and v_match_date is not null
        and v_match_date >= date '2026-05-01' then 'pending'
      else 'idle'
    end;

    insert into public.daily_matches (
      home_team,
      away_team,
      match_date,
      match_time,
      prediction,
      analysis,
      category,
      confidence,
      required_tickets,
      base_odd,
      analyst_name,
      result_status,
      match_score,
      is_signature_match,
      score_sync_status,
      score_resolved_at,
      score_sync_failure_reason
    )
    values (
      nullif(trim(coalesce(v_payload->>'home_team', '')), ''),
      nullif(trim(coalesce(v_payload->>'away_team', '')), ''),
      v_match_date,
      nullif(trim(coalesce(v_payload->>'match_time', '')), ''),
      nullif(trim(coalesce(v_payload->>'prediction', '')), ''),
      nullif(trim(coalesce(v_payload->>'analysis', '')), ''),
      nullif(trim(coalesce(v_payload->>'category', '')), ''),
      nullif(trim(coalesce(v_payload->>'confidence', '')), '')::numeric,
      coalesce(nullif(trim(coalesce(v_payload->>'required_tickets', '')), '')::integer, 1),
      nullif(trim(coalesce(v_payload->>'base_odd', '')), '')::numeric,
      nullif(trim(coalesce(v_payload->>'analyst_name', '')), ''),
      coalesce(v_result_status, 'Bekleniyor'),
      v_match_score,
      coalesce((v_payload->>'is_signature_match')::boolean, false),
      v_score_sync_status,
      case when v_score_sync_status = 'resolved' then v_now else null end,
      null
    )
    returning id into v_entry_id;

    return jsonb_build_object('success', true, 'id', v_entry_id);
  end if;

  if v_action = 'create_player_prediction' then
    if nullif(trim(coalesce(v_payload->>'player_name', '')), '') is null
      or nullif(trim(coalesce(v_payload->>'prediction', '')), '') is null then
      raise exception 'Bad request: Missing required player prediction fields';
    end if;

    insert into public.player_predictions (
      player_name,
      prediction,
      analysis,
      confidence,
      required_tickets,
      display_date,
      match_time,
      odds,
      category,
      result_status,
      is_content_locked
    )
    values (
      nullif(trim(coalesce(v_payload->>'player_name', '')), ''),
      nullif(trim(coalesce(v_payload->>'prediction', '')), ''),
      nullif(trim(coalesce(v_payload->>'analysis', '')), ''),
      nullif(trim(coalesce(v_payload->>'confidence', '')), '')::numeric,
      coalesce(nullif(trim(coalesce(v_payload->>'required_tickets', '')), '')::integer, 1),
      nullif(trim(coalesce(v_payload->>'display_date', '')), '')::date,
      nullif(trim(coalesce(v_payload->>'match_time', '')), ''),
      nullif(trim(coalesce(v_payload->>'odds', '')), '')::numeric,
      nullif(trim(coalesce(v_payload->>'category', '')), ''),
      coalesce(nullif(trim(coalesce(v_payload->>'result_status', '')), ''), 'Bekleniyor'),
      coalesce((v_payload->>'is_content_locked')::boolean, true)
    )
    returning id into v_entry_id;

    return jsonb_build_object('success', true, 'id', v_entry_id);
  end if;

  if v_action = 'create_imza_match' then
    insert into public.imza_maci_tavsiyesi (
      display_date,
      match_info,
      prediction,
      odds,
      status
    )
    values (
      nullif(trim(coalesce(v_payload->>'display_date', '')), '')::date,
      nullif(trim(coalesce(v_payload->>'match_info', '')), ''),
      nullif(trim(coalesce(v_payload->>'prediction', '')), ''),
      nullif(trim(coalesce(v_payload->>'odds', '')), '')::numeric,
      nullif(trim(coalesce(v_payload->>'status', '')), '')
    )
    returning id into v_entry_id;

    return jsonb_build_object('success', true, 'id', v_entry_id);
  end if;

  if v_action = 'create_kombine' then
    v_is_roll := coalesce((v_payload->>'isRoll')::boolean, false);
    v_header_payload := v_payload->'headerPayload';
    v_match_rows := v_payload->'matchRows';

    if v_header_payload is null or jsonb_typeof(v_header_payload) <> 'object'
      or v_match_rows is null or jsonb_typeof(v_match_rows) <> 'array'
      or jsonb_array_length(v_match_rows) < 2 then
      raise exception 'Bad request: Invalid kombine payload';
    end if;

    select public.create_ticket_bundle(v_is_roll, v_header_payload, v_match_rows)
    into v_header_id;

    if v_is_roll then
      v_match_date := coalesce(
        nullif(trim(coalesce(v_header_payload->>'display_date', '')), '')::date,
        nullif(trim(coalesce(v_header_payload->>'roll_date', '')), '')::date
      );
    else
      v_match_date := coalesce(
        nullif(trim(coalesce(v_header_payload->>'display_date', '')), '')::date,
        nullif(trim(coalesce(v_header_payload->>'kombine_date', '')), '')::date
      );
    end if;

    v_result_status := nullif(trim(coalesce(v_header_payload->>'result_status', '')), '');
    v_score_sync_status := case
      when lower(coalesce(v_result_status, '')) in ('kazandı', 'kaybetti')
        and v_match_date is not null
        and v_match_date >= date '2026-05-01' then 'pending'
      else 'idle'
    end;

    if v_is_roll then
      update public.whatsapp_roll_matches
      set
        score_sync_status = v_score_sync_status,
        score_last_checked_at = null,
        score_source = null,
        score_source_url = null,
        score_sync_failure_reason = null,
        score_resolved_at = case when v_score_sync_status = 'resolved' then v_now else null end
      where roll_id = v_header_id;
    else
      update public.gunun_kombinesi_matches
      set
        score_sync_status = v_score_sync_status,
        score_last_checked_at = null,
        score_source = null,
        score_source_url = null,
        score_sync_failure_reason = null,
        score_resolved_at = case when v_score_sync_status = 'resolved' then v_now else null end
      where kombine_id = v_header_id;
    end if;

    return jsonb_build_object('success', true, 'id', v_header_id);
  end if;

  if v_action = 'delete_entry' then
    v_entry_type := coalesce(v_payload->>'entry_type', '');
    v_entry_id := nullif(trim(coalesce(v_payload->>'id', '')), '')::bigint;

    if v_entry_type = '' or v_entry_id is null then
      raise exception 'Bad request: Missing entry delete payload';
    end if;

    if v_entry_type = 'daily_match' then
      delete from public.daily_matches where id = v_entry_id;
    elsif v_entry_type = 'player_prediction' then
      delete from public.player_predictions where id = v_entry_id;
    elsif v_entry_type = 'gunun_kombinesi' then
      delete from public.gunun_kombinesi_matches where kombine_id = v_entry_id;
      delete from public.gunun_kombinesi where id = v_entry_id;
    elsif v_entry_type = 'whatsapp_roll' then
      delete from public.whatsapp_roll_matches where roll_id = v_entry_id;
      delete from public.whatsapp_special_rolls where id = v_entry_id;
    else
      raise exception 'Unknown entry type: %', v_entry_type;
    end if;

    return jsonb_build_object('success', true);
  end if;

  if v_action = 'update_entry' then
    v_entry_type := coalesce(v_payload->>'entry_type', '');
    v_entry_id := nullif(trim(coalesce(v_payload->>'id', '')), '')::bigint;
    v_values := v_payload->'values';

    if v_entry_type = '' or v_entry_id is null or v_values is null or jsonb_typeof(v_values) <> 'object' then
      raise exception 'Bad request: Missing entry update payload';
    end if;

    if v_entry_type = 'daily_match' then
      v_match_date := nullif(trim(coalesce(v_values->>'match_date', '')), '')::date;
      v_result_status := nullif(trim(coalesce(v_values->>'result_status', '')), '');
      v_match_score := nullif(trim(coalesce(v_values->>'match_score', '')), '');
      v_score_sync_status := case
        when v_match_score is not null then 'resolved'
        when lower(coalesce(v_result_status, '')) in ('kazandı', 'kaybetti')
          and v_match_date is not null
          and v_match_date >= date '2026-05-01' then 'pending'
        else 'idle'
      end;

      update public.daily_matches
      set
        home_team = nullif(trim(coalesce(v_values->>'home_team', '')), ''),
        away_team = nullif(trim(coalesce(v_values->>'away_team', '')), ''),
        match_date = v_match_date,
        match_time = nullif(trim(coalesce(v_values->>'match_time', '')), ''),
        category = nullif(trim(coalesce(v_values->>'category', '')), ''),
        prediction = nullif(trim(coalesce(v_values->>'prediction', '')), ''),
        analysis = nullif(trim(coalesce(v_values->>'analysis', '')), ''),
        confidence = nullif(trim(coalesce(v_values->>'confidence', '')), '')::numeric,
        required_tickets = coalesce(nullif(trim(coalesce(v_values->>'required_tickets', '')), '')::integer, 1),
        base_odd = nullif(trim(coalesce(v_values->>'base_odd', '')), '')::numeric,
        analyst_name = nullif(trim(coalesce(v_values->>'analyst_name', '')), ''),
        result_status = coalesce(v_result_status, 'Bekleniyor'),
        match_score = v_match_score,
        is_signature_match = coalesce((v_values->>'is_signature_match')::boolean, false),
        score_sync_status = v_score_sync_status,
        score_resolved_at = case when v_score_sync_status = 'resolved' then v_now else null end,
        score_sync_failure_reason = null
      where id = v_entry_id;

      return jsonb_build_object('success', true);
    end if;

    if v_entry_type = 'player_prediction' then
      update public.player_predictions
      set
        player_name = nullif(trim(coalesce(v_values->>'player_name', '')), ''),
        display_date = nullif(trim(coalesce(v_values->>'display_date', '')), '')::date,
        match_time = nullif(trim(coalesce(v_values->>'match_time', '')), ''),
        category = nullif(trim(coalesce(v_values->>'category', '')), ''),
        prediction = nullif(trim(coalesce(v_values->>'prediction', '')), ''),
        analysis = nullif(trim(coalesce(v_values->>'analysis', '')), ''),
        confidence = nullif(trim(coalesce(v_values->>'confidence', '')), '')::numeric,
        required_tickets = coalesce(nullif(trim(coalesce(v_values->>'required_tickets', '')), '')::integer, 1),
        odds = nullif(trim(coalesce(v_values->>'odds', '')), '')::numeric,
        result_status = coalesce(nullif(trim(coalesce(v_values->>'result_status', '')), ''), 'Bekleniyor'),
        is_content_locked = coalesce((v_values->>'is_content_locked')::boolean, true)
      where id = v_entry_id;

      return jsonb_build_object('success', true);
    end if;

    if v_entry_type = 'gunun_kombinesi' then
      update public.gunun_kombinesi
      set
        title = nullif(trim(coalesce(v_values->>'title', '')), ''),
        category = nullif(trim(coalesce(v_values->>'category', '')), ''),
        required_tickets = coalesce(nullif(trim(coalesce(v_values->>'required_tickets', '')), '')::integer, 1),
        confidence = nullif(trim(coalesce(v_values->>'confidence', '')), '')::numeric,
        start_time = nullif(trim(coalesce(v_values->>'start_time', '')), ''),
        total_odd_iddaa = nullif(trim(coalesce(v_values->>'total_odd_iddaa', '')), '')::numeric,
        total_odd_abroad = nullif(trim(coalesce(v_values->>'total_odd_abroad', '')), '')::numeric,
        result_status = coalesce(nullif(trim(coalesce(v_values->>'result_status', '')), ''), 'Bekleniyor'),
        kombine_date = nullif(trim(coalesce(v_values->>'kombine_date', '')), '')::date
      where id = v_entry_id;

      if jsonb_typeof(v_values->'child_matches') = 'array' then
        update public.gunun_kombinesi_matches as gkm
        set
          home_team = nullif(trim(coalesce(child.value->>'home_team', '')), ''),
          away_team = nullif(trim(coalesce(child.value->>'away_team', '')), ''),
          prediction = nullif(trim(coalesce(child.value->>'prediction', '')), ''),
          match_time = nullif(trim(coalesce(child.value->>'match_time', '')), ''),
          match_score = nullif(trim(coalesce(child.value->>'match_score', '')), '')
        from jsonb_array_elements(v_values->'child_matches') as child(value)
        where gkm.id = nullif(trim(coalesce(child.value->>'id', '')), '')::bigint
          and gkm.kombine_id = v_entry_id;
      end if;

      v_match_date := nullif(trim(coalesce(v_values->>'kombine_date', '')), '')::date;
      v_result_status := nullif(trim(coalesce(v_values->>'result_status', '')), '');
      v_score_sync_status := case
        when lower(coalesce(v_result_status, '')) in ('kazandı', 'kaybetti')
          and v_match_date is not null
          and v_match_date >= date '2026-05-01' then 'pending'
        else 'idle'
      end;

      update public.gunun_kombinesi_matches
      set
        score_sync_status = v_score_sync_status,
        score_last_checked_at = null,
        score_source = null,
        score_source_url = null,
        score_sync_failure_reason = null,
        score_resolved_at = case when v_score_sync_status = 'resolved' then v_now else null end
      where kombine_id = v_entry_id;

      return jsonb_build_object('success', true);
    end if;

    if v_entry_type = 'whatsapp_roll' then
      update public.whatsapp_special_rolls
      set
        title = nullif(trim(coalesce(v_values->>'title', '')), ''),
        category = nullif(trim(coalesce(v_values->>'category', '')), ''),
        required_tickets = coalesce(nullif(trim(coalesce(v_values->>'required_tickets', '')), '')::integer, 1),
        confidence = nullif(trim(coalesce(v_values->>'confidence', '')), '')::numeric,
        start_time = nullif(trim(coalesce(v_values->>'start_time', '')), ''),
        total_odd_iddaa = nullif(trim(coalesce(v_values->>'total_odd_iddaa', '')), '')::numeric,
        total_odd_abroad = nullif(trim(coalesce(v_values->>'total_odd_abroad', '')), '')::numeric,
        result_status = coalesce(nullif(trim(coalesce(v_values->>'result_status', '')), ''), 'Bekleniyor'),
        roll_date = nullif(trim(coalesce(v_values->>'roll_date', '')), '')::date
      where id = v_entry_id;

      if jsonb_typeof(v_values->'child_matches') = 'array' then
        update public.whatsapp_roll_matches as wrm
        set
          home_team = nullif(trim(coalesce(child.value->>'home_team', '')), ''),
          away_team = nullif(trim(coalesce(child.value->>'away_team', '')), ''),
          prediction = nullif(trim(coalesce(child.value->>'prediction', '')), ''),
          match_time = nullif(trim(coalesce(child.value->>'match_time', '')), ''),
          match_score = nullif(trim(coalesce(child.value->>'match_score', '')), '')
        from jsonb_array_elements(v_values->'child_matches') as child(value)
        where wrm.id = nullif(trim(coalesce(child.value->>'id', '')), '')::bigint
          and wrm.roll_id = v_entry_id;
      end if;

      v_match_date := nullif(trim(coalesce(v_values->>'roll_date', '')), '')::date;
      v_result_status := nullif(trim(coalesce(v_values->>'result_status', '')), '');
      v_score_sync_status := case
        when lower(coalesce(v_result_status, '')) in ('kazandı', 'kaybetti')
          and v_match_date is not null
          and v_match_date >= date '2026-05-01' then 'pending'
        else 'idle'
      end;

      update public.whatsapp_roll_matches
      set
        score_sync_status = v_score_sync_status,
        score_last_checked_at = null,
        score_source = null,
        score_source_url = null,
        score_sync_failure_reason = null,
        score_resolved_at = case when v_score_sync_status = 'resolved' then v_now else null end
      where roll_id = v_entry_id;

      return jsonb_build_object('success', true);
    end if;

    raise exception 'Unknown entry type: %', v_entry_type;
  end if;

  if v_action = 'manual_score_sync_resolution' then
    v_source_type := coalesce(v_payload->>'source_type', '');
    v_entry_id := nullif(trim(coalesce(v_payload->>'id', '')), '')::bigint;
    v_normalized_score := regexp_replace(replace(coalesce(v_payload->>'match_score', ''), '-', ':'), '\s+', '', 'g');

    if v_source_type = '' or v_entry_id is null or v_normalized_score !~ '^\d+:\d+$' then
      raise exception 'Bad request: Missing manual score resolution payload';
    end if;

    if v_source_type = 'daily_match' then
      update public.daily_matches
      set
        match_score = v_normalized_score,
        score_sync_status = 'resolved',
        score_last_checked_at = v_now,
        score_resolved_at = v_now,
        score_source = 'admin-manual',
        score_source_url = null,
        score_sync_failure_reason = null
      where id = v_entry_id;
    elsif v_source_type = 'gunun_kombinesi_match' then
      update public.gunun_kombinesi_matches
      set
        match_score = v_normalized_score,
        score_sync_status = 'resolved',
        score_last_checked_at = v_now,
        score_resolved_at = v_now,
        score_source = 'admin-manual',
        score_source_url = null,
        score_sync_failure_reason = null
      where id = v_entry_id;
    elsif v_source_type = 'whatsapp_roll_match' then
      update public.whatsapp_roll_matches
      set
        match_score = v_normalized_score,
        score_sync_status = 'resolved',
        score_last_checked_at = v_now,
        score_resolved_at = v_now,
        score_source = 'admin-manual',
        score_source_url = null,
        score_sync_failure_reason = null
      where id = v_entry_id;
    else
      raise exception 'Unknown source type: %', v_source_type;
    end if;

    return jsonb_build_object('success', true, 'match_score', v_normalized_score);
  end if;

  raise exception 'Unknown action: %', v_action;
end;
$$;

revoke all on function public.admin_manage_entry(text, jsonb) from public;
grant execute on function public.admin_manage_entry(text, jsonb) to authenticated;
