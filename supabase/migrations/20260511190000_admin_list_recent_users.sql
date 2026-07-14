-- Admin/moderator için üye listesi RPC'si.
-- p_since: created_at >= bu tarihten beri kayıt olanlar (null ise tümü)
-- p_search: name veya email içinde geçen
-- p_limit: maks. 200

create or replace function public.admin_list_recent_users(
  p_since timestamptz default null,
  p_search text default null,
  p_limit integer default 100
)
returns table (
  id uuid,
  name text,
  email text,
  role text,
  tickets integer,
  created_at timestamptz,
  last_login_at timestamptz,
  muted_until timestamptz
)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_role text;
  v_limit integer := least(greatest(coalesce(p_limit, 100), 1), 200);
  v_search text := nullif(trim(coalesce(p_search, '')), '');
begin
  select pp.role into v_role from public.profiles_private pp where pp.id = auth.uid();
  if v_role is null or v_role not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  return query
  select
    pp.id,
    coalesce(nullif(trim(pp.name), ''), nullif(split_part(pp.email, '@', 1), ''), 'İsimsiz Üye')::text as name,
    pp.email::text as email,
    coalesce(pp.role, 'user')::text as role,
    coalesce(pp.tickets, 0)::integer as tickets,
    pp.created_at,
    pp.last_login_at,
    pp.muted_until
  from public.profiles_private pp
  where (p_since is null or pp.created_at >= p_since)
    and (
      v_search is null
      or pp.name ilike '%' || v_search || '%'
      or pp.email ilike '%' || v_search || '%'
    )
  order by pp.created_at desc nulls last
  limit v_limit;
end;
$$;

revoke execute on function public.admin_list_recent_users(timestamptz, text, integer) from anon;
grant execute on function public.admin_list_recent_users(timestamptz, text, integer) to authenticated;
