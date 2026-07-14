-- admin_list_active_user_presence RPC'sine zaman aralığı parametresi ekle.
-- Backwards-compatible: p_since=null → mevcut davranış (son 15 dk).
-- Bonus: moderator rolüne de izin ver (varsa daha geniş yönetim).

drop function if exists public.admin_list_active_user_presence();
drop function if exists public.admin_list_active_user_presence(timestamptz);

create or replace function public.admin_list_active_user_presence(p_since timestamptz default null)
returns table (
  actor_key text, user_id uuid, display_name text, email text,
  current_path text, page_title text, browser_label text, device_label text,
  client_locale text, client_timezone text, ip_address_masked text,
  country_code text, country_name text, active_sessions integer,
  last_seen_at timestamptz, seconds_since_seen integer, is_online boolean
)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_role text;
  v_window_start timestamptz := coalesce(p_since, now() - interval '15 minutes');
  v_is_historical boolean := p_since is not null;
begin
  select pp.role into v_role from public.profiles_private pp where pp.id = auth.uid();
  if v_role is null or v_role not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  return query
  with window_presence as (
    select *
    from public.active_user_presence aup
    where aup.last_seen_at >= v_window_start
  ),
  session_counts as (
    -- Sadece "now" görünümünde 90sn aktif session say; historical'da tüm pencere
    select
      wp.actor_key,
      count(*)::integer as active_sessions
    from window_presence wp
    where v_is_historical or wp.last_seen_at >= now() - interval '90 seconds'
    group by wp.actor_key
  ),
  ranked_presence as (
    select
      wp.actor_key, wp.user_id,
      wp.current_path, wp.page_title,
      wp.browser_label, wp.device_label,
      wp.client_locale, wp.client_timezone,
      wp.ip_address_masked, wp.country_code, wp.country_name,
      wp.last_seen_at,
      row_number() over (
        partition by wp.actor_key
        order by wp.last_seen_at desc
      ) as rn
    from window_presence wp
  )
  select
    rp.actor_key,
    rp.user_id,
    coalesce(
      nullif(trim(pp.name), ''),
      nullif(split_part(au.email::text, '@', 1), ''),
      case when rp.user_id is null then 'Misafir Ziyaretçi' else 'İsimsiz Üye' end
    )::text as display_name,
    au.email::text as email,
    rp.current_path, rp.page_title,
    rp.browser_label, rp.device_label,
    rp.client_locale, rp.client_timezone,
    rp.ip_address_masked, rp.country_code, rp.country_name,
    coalesce(sc.active_sessions, 0) as active_sessions,
    rp.last_seen_at,
    greatest(0, extract(epoch from (now() - rp.last_seen_at))::integer) as seconds_since_seen,
    case when v_is_historical then false
         else rp.last_seen_at >= now() - interval '90 seconds' end as is_online
  from ranked_presence rp
  left join session_counts sc on sc.actor_key = rp.actor_key
  left join public.profiles_private pp on pp.id = rp.user_id
  left join auth.users au on au.id = rp.user_id
  where rp.rn = 1
  order by rp.last_seen_at desc;
end;
$$;

revoke execute on function public.admin_list_active_user_presence(timestamptz) from anon;
grant execute on function public.admin_list_active_user_presence(timestamptz) to authenticated;
