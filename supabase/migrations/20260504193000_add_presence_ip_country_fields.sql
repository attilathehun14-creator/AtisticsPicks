alter table if exists public.active_user_presence
  add column if not exists ip_address_masked text,
  add column if not exists country_code text,
  add column if not exists country_name text;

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
      aup.ip_address_masked,
      aup.country_code,
      aup.country_name,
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
    rp.ip_address_masked,
    rp.country_code,
    rp.country_name,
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

revoke all on function public.admin_list_active_user_presence() from public;
grant execute on function public.admin_list_active_user_presence() to authenticated;

notify pgrst, 'reload schema';
