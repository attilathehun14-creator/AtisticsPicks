alter table public.active_user_presence
  alter column user_id drop not null;

alter table public.active_user_presence
  add column if not exists actor_key text;

update public.active_user_presence
set actor_key = case
  when user_id is not null then 'user:' || user_id::text
  else 'legacy:' || id::text
end
where actor_key is null;

alter table public.active_user_presence
  alter column actor_key set not null;

alter table public.active_user_presence
  drop constraint if exists active_user_presence_user_id_session_id_key;

create unique index if not exists active_user_presence_actor_session_uidx
  on public.active_user_presence (actor_key, session_id);

create index if not exists active_user_presence_actor_idx
  on public.active_user_presence (actor_key);

drop function if exists public.clear_active_user_presence(text);

create or replace function public.clear_active_user_presence(
  p_session_id text,
  p_actor_key text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_session_id text;
  v_actor_key text;
begin
  v_user_id := auth.uid();
  v_session_id := left(trim(coalesce(p_session_id, '')), 120);
  v_actor_key := left(trim(coalesce(p_actor_key, '')), 160);

  if v_session_id = '' then
    return;
  end if;

  if v_actor_key = '' and v_user_id is not null then
    v_actor_key := 'user:' || v_user_id::text;
  end if;

  if v_actor_key = '' then
    return;
  end if;

  if v_user_id is not null and v_actor_key like 'user:%' and v_actor_key <> ('user:' || v_user_id::text) then
    raise exception 'Forbidden';
  end if;

  delete from public.active_user_presence aup
  where aup.actor_key = v_actor_key
    and aup.session_id = v_session_id;
end;
$$;

drop function if exists public.admin_list_active_user_presence();

create function public.admin_list_active_user_presence()
returns table(
  actor_key text,
  user_id uuid,
  display_name text,
  email text,
  current_path text,
  page_title text,
  browser_label text,
  device_label text,
  client_locale text,
  client_timezone text,
  ip_address_masked text,
  country_code text,
  country_name text,
  active_sessions integer,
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
  with live_presence as (
    select *
    from public.active_user_presence aup
    where aup.last_seen_at >= now() - interval '15 minutes'
  ),
  session_counts as (
    select
      lp.actor_key,
      count(*)::integer as active_sessions
    from live_presence lp
    where lp.last_seen_at >= now() - interval '90 seconds'
    group by lp.actor_key
  ),
  ranked_presence as (
    select
      lp.actor_key,
      lp.user_id,
      lp.current_path,
      lp.page_title,
      lp.browser_label,
      lp.device_label,
      lp.client_locale,
      lp.client_timezone,
      lp.ip_address_masked,
      lp.country_code,
      lp.country_name,
      lp.last_seen_at,
      row_number() over (
        partition by lp.actor_key
        order by lp.last_seen_at desc, lp.updated_at desc, lp.id desc
      ) as rn
    from live_presence lp
  )
  select
    rp.actor_key,
    rp.user_id,
    case
      when rp.user_id is not null then coalesce(nullif(trim(p.name), ''), split_part(coalesce(au.email, ''), '@', 1), 'Bilinmeyen Kullanıcı')
      else 'Misafir Ziyaretçi'
    end as display_name,
    case when rp.user_id is not null then au.email::text else null end as email,
    rp.current_path,
    rp.page_title,
    rp.browser_label,
    rp.device_label,
    rp.client_locale,
    rp.client_timezone,
    rp.ip_address_masked,
    rp.country_code,
    rp.country_name,
    coalesce(sc.active_sessions, 0) as active_sessions,
    rp.last_seen_at,
    greatest(0, floor(extract(epoch from (now() - rp.last_seen_at)))::integer) as seconds_since_seen,
    (rp.last_seen_at >= now() - interval '90 seconds') as is_online
  from ranked_presence rp
  left join public.profiles p on p.id = rp.user_id
  left join auth.users au on au.id = rp.user_id
  left join session_counts sc on sc.actor_key = rp.actor_key
  where rp.rn = 1
    and rp.last_seen_at >= now() - interval '90 seconds'
  order by rp.last_seen_at desc;
end;
$$;

drop function if exists public.admin_active_user_presence_page_counts();

create or replace function public.admin_active_user_presence_page_counts()
returns table(
  current_path text,
  active_users integer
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
  with latest_live as (
    select distinct on (aup.actor_key)
      aup.actor_key,
      aup.current_path
    from public.active_user_presence aup
    where aup.last_seen_at >= now() - interval '90 seconds'
    order by aup.actor_key, aup.last_seen_at desc, aup.updated_at desc, aup.id desc
  )
  select
    ll.current_path,
    count(*)::integer as active_users
  from latest_live ll
  group by ll.current_path
  order by active_users desc, current_path asc;
end;
$$;

drop function if exists public.admin_get_active_user_presence_history(uuid);

create or replace function public.admin_get_active_user_presence_history(
  p_actor_key text
)
returns table(
  current_path text,
  page_title text,
  browser_label text,
  device_label text,
  country_name text,
  ip_address_masked text,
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
  select
    aup.current_path,
    aup.page_title,
    aup.browser_label,
    aup.device_label,
    aup.country_name,
    aup.ip_address_masked,
    aup.last_seen_at,
    greatest(0, floor(extract(epoch from (now() - aup.last_seen_at)))::integer) as seconds_since_seen,
    (aup.last_seen_at >= now() - interval '90 seconds') as is_online
  from public.active_user_presence aup
  where aup.actor_key = p_actor_key
    and aup.last_seen_at >= now() - interval '15 minutes'
  order by aup.last_seen_at desc, aup.updated_at desc, aup.id desc
  limit 30;
end;
$$;

revoke all on function public.clear_active_user_presence(text, text) from public;
grant execute on function public.clear_active_user_presence(text, text) to anon, authenticated;

revoke all on function public.admin_list_active_user_presence() from public;
grant execute on function public.admin_list_active_user_presence() to authenticated;

revoke all on function public.admin_active_user_presence_page_counts() from public;
grant execute on function public.admin_active_user_presence_page_counts() to authenticated;

revoke all on function public.admin_get_active_user_presence_history(text) from public;
grant execute on function public.admin_get_active_user_presence_history(text) to authenticated;

notify pgrst, 'reload schema';
