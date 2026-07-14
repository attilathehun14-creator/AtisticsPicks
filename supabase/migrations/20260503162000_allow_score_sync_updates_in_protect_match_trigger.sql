create or replace function public.protect_match_result_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  user_role text;
  is_admin boolean;
  client_ip text;
  client_user_agent text;
  is_score_sync_update boolean;
begin
  user_role := auth.role();

  begin
    client_ip := current_setting('request.headers', true)::json->>'x-forwarded-for';
    client_user_agent := current_setting('request.headers', true)::json->>'user-agent';
  exception when others then
    client_ip := null;
    client_user_agent := null;
  end;

  select exists (
    select 1
    from public.profiles_private pp
    where pp.id = auth.uid()
      and pp.role = 'admin'
  ) into is_admin;

  if user_role = 'service_role' or is_admin then
    return new;
  end if;

  is_score_sync_update :=
    old.result_status is not distinct from new.result_status
    and old.match_score is distinct from new.match_score
    and old.score_sync_status = 'pending'
    and new.score_sync_status = 'resolved'
    and coalesce(new.score_source, '') like 'flashscore%';

  if is_score_sync_update then
    return new;
  end if;

  if old.result_status is distinct from new.result_status then
    insert into public.security_violations (
      user_id, violation_type, details, ip_address, created_at
    ) values (
      auth.uid(),
      'unauthorized_match_result_change',
      jsonb_build_object(
        'match_id', old.id,
        'old_result_status', old.result_status,
        'attempted_new_result_status', new.result_status,
        'timestamp', now(),
        'role', user_role
      ),
      client_ip,
      now()
    );
    raise exception 'Maç sonuçları sadece yönetici tarafından değiştirilebilir';
  end if;

  if old.match_score is distinct from new.match_score then
    insert into public.security_violations (
      user_id, violation_type, details, ip_address, created_at
    ) values (
      auth.uid(),
      'unauthorized_match_score_change',
      jsonb_build_object(
        'match_id', old.id,
        'old_match_score', old.match_score,
        'attempted_new_match_score', new.match_score,
        'timestamp', now(),
        'role', user_role
      ),
      client_ip,
      now()
    );
    raise exception 'Maç skoru sadece yönetici tarafından değiştirilebilir';
  end if;

  return new;
end;
$$;
