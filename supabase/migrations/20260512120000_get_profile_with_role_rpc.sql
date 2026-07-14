-- Single-call profile+role fetch for AuthContext.
-- Previously the client did Promise.all([profiles, profiles_private]) which is
-- 2 separate REST round-trips and 2 places to maintain auth checks. This RPC
-- enforces "caller can only read their own row" in one place and returns a
-- single merged jsonb.

create or replace function public.get_profile_with_role(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_profile jsonb;
  v_role text;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'unauthorized';
  end if;

  select to_jsonb(p) into v_profile
    from public.profiles p
    where p.id = p_user_id;

  if v_profile is null then
    return null;
  end if;

  select pp.role into v_role
    from public.profiles_private pp
    where pp.id = p_user_id;

  return v_profile || jsonb_build_object('role', v_role);
end
$$;

revoke all on function public.get_profile_with_role(uuid) from public, anon;
grant execute on function public.get_profile_with_role(uuid) to authenticated;

comment on function public.get_profile_with_role(uuid) is
  'Returns the profile row merged with role (from profiles_private). Caller may only request their own user id.';
