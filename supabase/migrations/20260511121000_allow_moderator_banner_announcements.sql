drop function if exists public.delete_announcement(bigint, uuid);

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
  v_type text := case when p_type = 'popup' then 'popup' else 'banner' end;
  v_display_seconds integer := least(greatest(coalesce(p_display_seconds, 10), 1), 60);
  v_target_type text := case when p_target_type = 'user' then 'user' else 'all' end;
  v_target_user_id uuid := case when p_target_type = 'user' then p_target_user_id else null end;
begin
  select pp.role into v_role
  from public.profiles_private pp
  where pp.id = coalesce(p_admin_id, auth.uid());

  if coalesce(v_role, '') not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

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
  v_type text := case when p_type = 'popup' then 'popup' else 'banner' end;
  v_display_seconds integer := least(greatest(coalesce(p_display_seconds, 10), 1), 60);
  v_target_type text := case when p_target_type = 'user' then 'user' else 'all' end;
  v_target_user_id uuid := case when p_target_type = 'user' then p_target_user_id else null end;
begin
  select pp.role into v_role
  from public.profiles_private pp
  where pp.id = coalesce(p_admin_id, auth.uid());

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
  v_deleted_at timestamptz := timezone('utc'::text, now());
begin
  select pp.role into v_role
  from public.profiles_private pp
  where pp.id = coalesce(p_admin_id, auth.uid());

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

revoke all on function public.create_announcement(text, text, text, text, integer, text, uuid, uuid) from public;
grant execute on function public.create_announcement(text, text, text, text, integer, text, uuid, uuid) to authenticated;

revoke all on function public.update_announcement(integer, text, text, text, text, integer, text, uuid, uuid) from public;
grant execute on function public.update_announcement(integer, text, text, text, text, integer, text, uuid, uuid) to authenticated;

revoke all on function public.delete_announcement(bigint, uuid) from public;
grant execute on function public.delete_announcement(bigint, uuid) to authenticated;

notify pgrst, 'reload schema';
