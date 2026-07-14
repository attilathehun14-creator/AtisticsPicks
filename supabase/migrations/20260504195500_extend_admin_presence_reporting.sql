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
      lp.user_id,
      count(*)::integer as active_sessions
    from live_presence lp
    where lp.last_seen_at >= now() - interval '90 seconds'
    group by lp.user_id
  ),
  ranked_presence as (
    select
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
        partition by lp.user_id
        order by lp.last_seen_at desc, lp.updated_at desc, lp.id desc
      ) as rn
    from live_presence lp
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
    rp.ip_address_masked,
    rp.country_code,
    rp.country_name,
    coalesce(sc.active_sessions, 0) as active_sessions,
    rp.last_seen_at,
    greatest(0, floor(extract(epoch from (now() - rp.last_seen_at)))::integer) as seconds_since_seen,
    (rp.last_seen_at >= now() - interval '90 seconds') as is_online
  from ranked_presence rp
  join public.profiles p on p.id = rp.user_id
  left join session_counts sc on sc.user_id = rp.user_id
  where rp.rn = 1
    and rp.last_seen_at >= now() - interval '90 seconds'
  order by rp.last_seen_at desc;
end;
$$;

revoke all on function public.admin_list_active_user_presence() from public;
grant execute on function public.admin_list_active_user_presence() to authenticated;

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
    select distinct on (aup.user_id)
      aup.user_id,
      aup.current_path
    from public.active_user_presence aup
    where aup.last_seen_at >= now() - interval '90 seconds'
    order by aup.user_id, aup.last_seen_at desc, aup.updated_at desc, aup.id desc
  )
  select
    ll.current_path,
    count(*)::integer as active_users
  from latest_live ll
  group by ll.current_path
  order by active_users desc, current_path asc;
end;
$$;

revoke all on function public.admin_active_user_presence_page_counts() from public;
grant execute on function public.admin_active_user_presence_page_counts() to authenticated;

notify pgrst, 'reload schema';
