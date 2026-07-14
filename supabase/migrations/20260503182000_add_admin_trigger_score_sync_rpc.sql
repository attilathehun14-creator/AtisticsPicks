create extension if not exists pg_net;

create or replace function public.admin_trigger_score_sync_now(
  p_limit integer default 20
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 100);
  v_worker_url text := coalesce(
    nullif(current_setting('app.settings.score_sync_worker_url', true), ''),
    'https://ksyklydaapcnucqxanam.supabase.co/functions/v1/score-sync-worker'
  );
  v_anon_key text := coalesce(
    nullif(current_setting('app.settings.score_sync_worker_anon_key', true), ''),
    '<<ANON_JWT_REDACTED>>'
  );
  v_worker_secret text := coalesce(
    nullif(current_setting('app.settings.score_sync_worker_secret', true), ''),
    '<<WORKER_SECRET_REDACTED>>'
  );
  v_request_id bigint;
begin
  select pp.role
  into v_role
  from public.profiles_private pp
  where pp.id = auth.uid();

  if v_role not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  select net.http_post(
    url := v_worker_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', v_anon_key,
      'Authorization', 'Bearer ' || v_anon_key,
      'x-worker-secret', v_worker_secret
    ),
    body := jsonb_build_object('limit', v_limit)
  )
  into v_request_id;

  return jsonb_build_object(
    'success', true,
    'request_id', v_request_id,
    'limit', v_limit
  );
end;
$$;

revoke all on function public.admin_trigger_score_sync_now(integer) from public;
grant execute on function public.admin_trigger_score_sync_now(integer) to authenticated;
