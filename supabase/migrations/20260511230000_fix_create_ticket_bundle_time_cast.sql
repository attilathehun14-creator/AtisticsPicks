-- create_ticket_bundle içindeki start_time ve match_time INSERT'lerinde
-- text -> time cast eksikti. PostgreSQL implicit cast etmiyor, hata:
-- "column 'start_time' is of type time without time zone but expression is of type text"

create or replace function public.create_ticket_bundle(p_is_roll boolean, p_header_payload jsonb, p_match_rows jsonb)
returns bigint
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_header_id bigint;
  v_row jsonb;
begin
  if p_header_payload is null or jsonb_typeof(p_header_payload) <> 'object' then
    raise exception 'Invalid header payload';
  end if;

  if p_match_rows is null or jsonb_typeof(p_match_rows) <> 'array' or jsonb_array_length(p_match_rows) < 2 then
    raise exception 'At least 2 match rows are required';
  end if;

  if p_is_roll then
    insert into public.whatsapp_special_rolls (
      title, roll_date, display_date, start_time, total_odd_iddaa, total_odd_abroad,
      required_tickets, category, analyst_name, confidence, result_status, is_content_locked
    )
    values (
      nullif(trim(coalesce(p_header_payload->>'title', '')), ''),
      (p_header_payload->>'roll_date')::date,
      coalesce((p_header_payload->>'display_date')::date, (p_header_payload->>'roll_date')::date),
      nullif(trim(coalesce(p_header_payload->>'start_time', '')), '')::time,
      nullif(trim(coalesce(p_header_payload->>'total_odd_iddaa', '')), '')::numeric,
      nullif(trim(coalesce(p_header_payload->>'total_odd_abroad', '')), '')::numeric,
      coalesce(nullif(trim(coalesce(p_header_payload->>'required_tickets', '')), '')::integer, 2),
      nullif(trim(coalesce(p_header_payload->>'category', '')), ''),
      nullif(trim(coalesce(p_header_payload->>'analyst_name', '')), ''),
      nullif(trim(coalesce(p_header_payload->>'confidence', '')), '')::numeric,
      coalesce(nullif(trim(coalesce(p_header_payload->>'result_status', '')), ''), 'Bekleniyor'),
      coalesce((p_header_payload->>'is_content_locked')::boolean, true)
    )
    returning id into v_header_id;

    for v_row in select value from jsonb_array_elements(p_match_rows)
    loop
      insert into public.whatsapp_roll_matches (
        roll_id, home_team, away_team, home_team_unique_key, away_team_unique_key, prediction, match_time
      )
      values (
        v_header_id,
        nullif(trim(coalesce(v_row->>'home_team', '')), ''),
        nullif(trim(coalesce(v_row->>'away_team', '')), ''),
        nullif(trim(coalesce(v_row->>'home_team_unique_key', '')), ''),
        nullif(trim(coalesce(v_row->>'away_team_unique_key', '')), ''),
        nullif(trim(coalesce(v_row->>'prediction', '')), ''),
        nullif(trim(coalesce(v_row->>'match_time', '')), '')::time
      );
    end loop;
  else
    insert into public.gunun_kombinesi (
      title, kombine_date, display_date, start_time, total_odd_iddaa, total_odd_abroad,
      required_tickets, category, analyst_name, confidence, result_status, is_content_locked
    )
    values (
      nullif(trim(coalesce(p_header_payload->>'title', '')), ''),
      (p_header_payload->>'kombine_date')::date,
      coalesce((p_header_payload->>'display_date')::date, (p_header_payload->>'kombine_date')::date),
      nullif(trim(coalesce(p_header_payload->>'start_time', '')), '')::time,
      nullif(trim(coalesce(p_header_payload->>'total_odd_iddaa', '')), '')::numeric,
      nullif(trim(coalesce(p_header_payload->>'total_odd_abroad', '')), '')::numeric,
      coalesce(nullif(trim(coalesce(p_header_payload->>'required_tickets', '')), '')::integer, 1),
      nullif(trim(coalesce(p_header_payload->>'category', '')), ''),
      nullif(trim(coalesce(p_header_payload->>'analyst_name', '')), ''),
      nullif(trim(coalesce(p_header_payload->>'confidence', '')), '')::numeric,
      coalesce(nullif(trim(coalesce(p_header_payload->>'result_status', '')), ''), 'Bekleniyor'),
      coalesce((p_header_payload->>'is_content_locked')::boolean, true)
    )
    returning id into v_header_id;

    for v_row in select value from jsonb_array_elements(p_match_rows)
    loop
      insert into public.gunun_kombinesi_matches (
        kombine_id, home_team, away_team, home_team_unique_key, away_team_unique_key, prediction, match_time
      )
      values (
        v_header_id,
        nullif(trim(coalesce(v_row->>'home_team', '')), ''),
        nullif(trim(coalesce(v_row->>'away_team', '')), ''),
        nullif(trim(coalesce(v_row->>'home_team_unique_key', '')), ''),
        nullif(trim(coalesce(v_row->>'away_team_unique_key', '')), ''),
        nullif(trim(coalesce(v_row->>'prediction', '')), ''),
        nullif(trim(coalesce(v_row->>'match_time', '')), '')::time
      );
    end loop;
  end if;

  return v_header_id;
end;
$$;
