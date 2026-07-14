create or replace function public.protect_match_result_status()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  user_role text;
  profile_role text;
  is_admin boolean;
  is_moderator boolean;
  client_ip text;
  client_user_agent text;
  is_score_sync_update boolean;
  is_manual_staff_score_update boolean;
  is_staff_result_update boolean;
  is_cli_manual_score_update boolean;
  is_cli_score_sync_update boolean;
begin
  user_role := auth.role();

  begin
    client_ip := current_setting('request.headers', true)::json->>'x-forwarded-for';
    client_user_agent := current_setting('request.headers', true)::json->>'user-agent';
  exception when others then
    client_ip := null;
    client_user_agent := null;
  end;

  select pp.role
  into profile_role
  from public.profiles_private pp
  where pp.id = auth.uid();

  is_admin := profile_role = 'admin';
  is_moderator := profile_role = 'moderator';

  if user_role = 'service_role' or is_admin then
    return new;
  end if;

  is_cli_manual_score_update :=
    auth.uid() is null
    and current_user in ('cli_login_postgres', 'postgres')
    and old.result_status is not distinct from new.result_status
    and old.match_score is distinct from new.match_score
    and new.score_sync_status = 'resolved'
    and coalesce(new.score_source, '') = 'admin-manual';

  if is_cli_manual_score_update then
    return new;
  end if;

  is_cli_score_sync_update :=
    auth.uid() is null
    and current_user in ('cli_login_postgres', 'postgres')
    and old.result_status is not distinct from new.result_status
    and old.match_score is distinct from new.match_score
    and new.score_sync_status = 'resolved'
    and coalesce(new.score_source, '') like 'flashscore%';

  if is_cli_score_sync_update then
    return new;
  end if;

  is_staff_result_update :=
    is_moderator
    and old.result_status is distinct from new.result_status;

  if is_staff_result_update then
    return new;
  end if;

  is_score_sync_update :=
    old.result_status is not distinct from new.result_status
    and old.match_score is distinct from new.match_score
    and old.score_sync_status in ('pending', 'failed')
    and new.score_sync_status = 'resolved'
    and coalesce(new.score_source, '') like 'flashscore%';

  if is_score_sync_update then
    return new;
  end if;

  is_manual_staff_score_update :=
    is_moderator
    and old.result_status is not distinct from new.result_status
    and old.match_score is distinct from new.match_score
    and new.score_sync_status = 'resolved'
    and coalesce(new.score_source, '') = 'admin-manual';

  if is_manual_staff_score_update then
    return new;
  end if;

  if old.result_status is distinct from new.result_status then
    raise exception 'Maç sonuçları sadece yönetici tarafından değiştirilebilir';
  end if;

  if old.match_score is distinct from new.match_score then
    raise exception 'Maç skoru sadece yönetici tarafından değiştirilebilir';
  end if;

  return new;
end;
$function$;
