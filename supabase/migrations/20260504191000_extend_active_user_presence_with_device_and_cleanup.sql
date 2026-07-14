alter table if exists public.active_user_presence
  add column if not exists user_agent text,
  add column if not exists browser_label text,
  add column if not exists device_label text,
  add column if not exists client_locale text,
  add column if not exists client_timezone text;

create or replace function public.upsert_active_user_presence(
  p_session_id text,
  p_current_path text,
  p_page_title text default null,
  p_user_agent text default null,
  p_browser_label text default null,
  p_device_label text default null,
  p_client_locale text default null,
  p_client_timezone text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_session_id text;
  v_path text;
  v_title text;
begin
  v_user_id := auth.uid();

  if v_user_id is null then
    raise exception 'Unauthorized';
  end if;

  v_session_id := left(trim(coalesce(p_session_id, '')), 120);
  v_path := left(coalesce(nullif(trim(p_current_path), ''), '/'), 512);
  v_title := left(nullif(trim(coalesce(p_page_title, '')), ''), 160);

  if v_session_id = '' then
    raise exception 'Session id required';
  end if;

  insert into public.active_user_presence as aup (
    user_id,
    session_id,
    current_path,
    page_title,
    user_agent,
    browser_label,
    device_label,
    client_locale,
    client_timezone,
    last_seen_at,
    updated_at
  )
  values (
    v_user_id,
    v_session_id,
    v_path,
    v_title,
    left(nullif(trim(coalesce(p_user_agent, '')), ''), 1024),
    left(nullif(trim(coalesce(p_browser_label, '')), ''), 80),
    left(nullif(trim(coalesce(p_device_label, '')), ''), 80),
    left(nullif(trim(coalesce(p_client_locale, '')), ''), 32),
    left(nullif(trim(coalesce(p_client_timezone, '')), ''), 64),
    now(),
    now()
  )
  on conflict (user_id, session_id)
  do update set
    current_path = excluded.current_path,
    page_title = excluded.page_title,
    user_agent = excluded.user_agent,
    browser_label = excluded.browser_label,
    device_label = excluded.device_label,
    client_locale = excluded.client_locale,
    client_timezone = excluded.client_timezone,
    last_seen_at = excluded.last_seen_at,
    updated_at = now();
end;
$$;

drop function if exists public.admin_list_active_user_presence();

create function public.admin_list_active_user_presence()
returns table(
  user_id uuid,
  display_name text,
  email text,
  current_path text,
  page_title text,
  browser_label text,
  device_label text,
  client_locale text,
  client_timezone text,
  last_seen_at timestamptz,
  seconds_since_seen integer,
  is_online boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  select pp.role
  into v_role
  from public.profiles_private pp
  where pp.id = auth.uid();

  if v_role <> 'admin' then
    raise exception 'Forbidden';
  end if;

  return query
  with ranked_presence as (
    select
      aup.user_id,
      aup.current_path,
      aup.page_title,
      aup.browser_label,
      aup.device_label,
      aup.client_locale,
      aup.client_timezone,
      aup.last_seen_at,
      row_number() over (
        partition by aup.user_id
        order by aup.last_seen_at desc, aup.updated_at desc, aup.id desc
      ) as rn
    from public.active_user_presence aup
    where aup.last_seen_at >= now() - interval '15 minutes'
  )
  select
    rp.user_id,
    coalesce(nullif(trim(p.name), ''), nullif(trim(p.username), ''), split_part(coalesce(p.email, ''), '@', 1), 'Bilinmeyen Kullanıcı') as display_name,
    p.email::text as email,
    rp.current_path,
    rp.page_title,
    rp.browser_label,
    rp.device_label,
    rp.client_locale,
    rp.client_timezone,
    rp.last_seen_at,
    greatest(0, floor(extract(epoch from (now() - rp.last_seen_at)))::integer) as seconds_since_seen,
    (rp.last_seen_at >= now() - interval '90 seconds') as is_online
  from ranked_presence rp
  join public.profiles p on p.id = rp.user_id
  where rp.rn = 1
    and rp.last_seen_at >= now() - interval '90 seconds'
  order by rp.last_seen_at desc;
end;
$$;

create or replace function public.cleanup_stale_active_user_presence()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer := 0;
begin
  delete from public.active_user_presence
  where last_seen_at < now() - interval '7 days';

  get diagnostics v_deleted = row_count;
  return coalesce(v_deleted, 0);
end;
$$;

revoke all on function public.upsert_active_user_presence(text, text, text, text, text, text, text, text) from public;
grant execute on function public.upsert_active_user_presence(text, text, text, text, text, text, text, text) to authenticated;

revoke all on function public.admin_list_active_user_presence() from public;
grant execute on function public.admin_list_active_user_presence() to authenticated;

revoke all on function public.cleanup_stale_active_user_presence() from public;
grant execute on function public.cleanup_stale_active_user_presence() to authenticated;

create extension if not exists pg_cron;

do $$
declare
  existing_job_id bigint;
begin
  select jobid
  into existing_job_id
  from cron.job
  where jobname = 'cleanup-stale-active-user-presence-daily';

  if existing_job_id is not null then
    perform cron.unschedule(existing_job_id);
  end if;

  perform cron.schedule(
    'cleanup-stale-active-user-presence-daily',
    '17 4 * * *',
    'select public.cleanup_stale_active_user_presence();'
  );
end $$;

notify pgrst, 'reload schema';
