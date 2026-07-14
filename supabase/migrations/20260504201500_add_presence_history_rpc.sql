create or replace function public.admin_get_active_user_presence_history(
  p_user_id uuid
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
  where aup.user_id = p_user_id
    and aup.last_seen_at >= now() - interval '15 minutes'
  order by aup.last_seen_at desc, aup.updated_at desc, aup.id desc
  limit 30;
end;
$$;

revoke all on function public.admin_get_active_user_presence_history(uuid) from public;
grant execute on function public.admin_get_active_user_presence_history(uuid) to authenticated;

notify pgrst, 'reload schema';
