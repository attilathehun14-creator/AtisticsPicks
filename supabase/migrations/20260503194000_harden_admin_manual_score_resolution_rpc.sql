create or replace function public.admin_manual_score_sync_resolution(
  p_source_type text,
  p_id bigint,
  p_match_score text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_score text;
  v_updated_id bigint;
begin
  select pp.role
  into v_role
  from public.profiles_private pp
  where pp.id = auth.uid();

  if v_role not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  v_score := regexp_replace(replace(coalesce(p_match_score, ''), '-', ':'), '\s+', '', 'g');
  if v_score !~ '^\d+:\d+$' then
    raise exception 'Invalid score format';
  end if;

  if p_source_type = 'daily_match' then
    update public.daily_matches
    set
      match_score = v_score,
      score_sync_status = 'resolved',
      score_last_checked_at = now(),
      score_resolved_at = now(),
      score_source = 'admin-manual',
      score_source_url = null,
      score_sync_failure_reason = null
    where id = p_id
    returning id into v_updated_id;
  elsif p_source_type = 'gunun_kombinesi_match' then
    update public.gunun_kombinesi_matches
    set
      match_score = v_score,
      score_sync_status = 'resolved',
      score_last_checked_at = now(),
      score_resolved_at = now(),
      score_source = 'admin-manual',
      score_source_url = null,
      score_sync_failure_reason = null
    where id = p_id
    returning id into v_updated_id;
  elsif p_source_type = 'whatsapp_roll_match' then
    update public.whatsapp_roll_matches
    set
      match_score = v_score,
      score_sync_status = 'resolved',
      score_last_checked_at = now(),
      score_resolved_at = now(),
      score_source = 'admin-manual',
      score_source_url = null,
      score_sync_failure_reason = null
    where id = p_id
    returning id into v_updated_id;
  else
    raise exception 'Unknown source type';
  end if;

  if v_updated_id is null then
    raise exception 'Manual score record was not updated';
  end if;

  return jsonb_build_object(
    'success', true,
    'id', v_updated_id,
    'match_score', v_score
  );
end;
$$;

revoke all on function public.admin_manual_score_sync_resolution(text, bigint, text) from public;
grant execute on function public.admin_manual_score_sync_resolution(text, bigint, text) to authenticated;
