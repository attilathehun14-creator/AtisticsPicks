-- Fix: privilege escalation in banner announcement RPCs.
--
-- Problem: create_announcement / update_announcement / delete_announcement
-- derived the authorization role from `coalesce(p_admin_id, auth.uid())`.
-- Because the functions were also GRANTed to `authenticated`, any logged-in
-- (non-admin) user could call them directly via PostgREST and pass a known
-- admin/moderator UUID as p_admin_id to pass the role gate — full vertical
-- privilege escalation over site-wide announcements (and an XSS delivery
-- vector). The protect_announcement_integrity trigger was bypassed the same
-- way (it trusts the forged app.admin_id).
--
-- Legitimate flow (unchanged): the create-/update-/delete-announcement edge
-- functions verify the caller's JWT, re-check role in profiles_private using
-- the service_role client, then call these RPCs as service_role passing
-- p_admin_id = user.id.
--
-- Fix (defence in depth):
--   1) In-function: honour p_admin_id ONLY when the caller is service_role
--      (i.e. the edge functions, which have already authenticated the admin).
--      Any other caller (authenticated/anon) is bound to its own auth.uid(),
--      so forging p_admin_id is useless.
--   2) Grants: revoke EXECUTE from authenticated and grant it to service_role
--      only, removing the direct PostgREST attack surface entirely. The edge
--      functions run as service_role and are unaffected.
--   3) Drop the dead, ungated update_announcement(bigint,text,text,uuid)
--      legacy overload (granted to authenticated, unused by the app).
--
-- Signatures, return shapes, validation, clamping and the app.admin_id
-- set_config (consumed by protect_announcement_integrity) are preserved.

create or replace function public.create_announcement(
  p_title text,
  p_content text,
  p_type text default 'banner',
  p_image_url text default null,
  p_display_seconds integer default 10,
  p_target_type text default 'all',
  p_target_user_id uuid default null,
  p_admin_id uuid default null
)
returns table (
  success boolean,
  message text,
  announcement_id integer,
  created_at timestamptz,
  error text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_announcement_id integer;
  v_created_at timestamptz;
  v_role text;
  v_actor_id uuid;
  v_type text := case when p_type = 'popup' then 'popup' else 'banner' end;
  v_display_seconds integer := least(greatest(coalesce(p_display_seconds, 10), 1), 60);
  v_target_type text := case when p_target_type = 'user' then 'user' else 'all' end;
  v_target_user_id uuid := case when p_target_type = 'user' then p_target_user_id else null end;
begin
  -- p_admin_id is trusted ONLY for the service_role edge-function path
  -- (admin already authenticated there). Everyone else acts as themselves.
  v_actor_id := case
    when auth.role() = 'service_role' then coalesce(p_admin_id, auth.uid())
    else auth.uid()
  end;

  select pp.role into v_role
  from public.profiles_private pp
  where pp.id = v_actor_id;

  if coalesce(v_role, '') not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  perform set_config('app.admin_id', v_actor_id::text, true);

  insert into public.announcements (
    title,
    content,
    type,
    image_url,
    display_seconds,
    target_type,
    target_user_id,
    is_active
  )
  values (
    p_title,
    p_content,
    v_type,
    nullif(btrim(p_image_url), ''),
    v_display_seconds,
    v_target_type,
    v_target_user_id,
    true
  )
  returning id, announcements.created_at into v_announcement_id, v_created_at;

  return query
  select true, 'Duyuru oluşturuldu', v_announcement_id, v_created_at, null::text;
end;
$$;

create or replace function public.update_announcement(
  p_announcement_id integer,
  p_title text,
  p_content text,
  p_type text default 'banner',
  p_image_url text default null,
  p_display_seconds integer default 10,
  p_target_type text default 'all',
  p_target_user_id uuid default null,
  p_admin_id uuid default null
)
returns table (
  success boolean,
  message text,
  old_title text,
  new_title text,
  updated_at timestamptz,
  error text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old_title text;
  v_updated_at timestamptz := timezone('utc'::text, now());
  v_role text;
  v_actor_id uuid;
  v_type text := case when p_type = 'popup' then 'popup' else 'banner' end;
  v_display_seconds integer := least(greatest(coalesce(p_display_seconds, 10), 1), 60);
  v_target_type text := case when p_target_type = 'user' then 'user' else 'all' end;
  v_target_user_id uuid := case when p_target_type = 'user' then p_target_user_id else null end;
begin
  v_actor_id := case
    when auth.role() = 'service_role' then coalesce(p_admin_id, auth.uid())
    else auth.uid()
  end;

  select pp.role into v_role
  from public.profiles_private pp
  where pp.id = v_actor_id;

  if coalesce(v_role, '') not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  select title into v_old_title
  from public.announcements
  where id = p_announcement_id;

  if v_old_title is null then
    return query
    select false, 'Duyuru bulunamadı', null::text, null::text, null::timestamptz, 'NOT_FOUND'::text;
    return;
  end if;

  perform set_config('app.admin_id', v_actor_id::text, true);

  update public.announcements
  set
    title = p_title,
    content = p_content,
    type = v_type,
    image_url = nullif(btrim(p_image_url), ''),
    display_seconds = v_display_seconds,
    target_type = v_target_type,
    target_user_id = v_target_user_id,
    is_active = true,
    updated_at = v_updated_at
  where id = p_announcement_id;

  return query
  select true, 'Duyuru güncellendi', v_old_title, p_title, v_updated_at, null::text;
end;
$$;

create or replace function public.delete_announcement(
  p_announcement_id bigint,
  p_admin_id uuid default null
)
returns table (
  success boolean,
  message text,
  deleted_at timestamptz,
  error text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_actor_id uuid;
  v_deleted_at timestamptz := timezone('utc'::text, now());
begin
  v_actor_id := case
    when auth.role() = 'service_role' then coalesce(p_admin_id, auth.uid())
    else auth.uid()
  end;

  select pp.role into v_role
  from public.profiles_private pp
  where pp.id = v_actor_id;

  if coalesce(v_role, '') not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  if not exists (
    select 1 from public.announcements where id = p_announcement_id
  ) then
    return query
    select false, 'Duyuru bulunamadı', null::timestamptz, 'NOT_FOUND'::text;
    return;
  end if;

  delete from public.announcements
  where id = p_announcement_id;

  return query
  select true, 'Duyuru silindi', v_deleted_at, null::text;
end;
$$;

-- Close the direct PostgREST path: only the service_role edge functions may
-- execute these RPCs. The in-function check above is the primary guard; this
-- grant change is defence in depth.
revoke execute on function public.create_announcement(text, text, text, text, integer, text, uuid, uuid) from authenticated, anon;
grant execute on function public.create_announcement(text, text, text, text, integer, text, uuid, uuid) to service_role;

revoke execute on function public.update_announcement(integer, text, text, text, text, integer, text, uuid, uuid) from authenticated, anon;
grant execute on function public.update_announcement(integer, text, text, text, text, integer, text, uuid, uuid) to service_role;

revoke execute on function public.delete_announcement(bigint, uuid) from authenticated, anon;
grant execute on function public.delete_announcement(bigint, uuid) to service_role;

-- Remove the dead, ungated legacy overload (was granted to authenticated,
-- not called by the app — only the 9-arg update_announcement is used).
drop function if exists public.update_announcement(bigint, text, text, uuid);

notify pgrst, 'reload schema';
