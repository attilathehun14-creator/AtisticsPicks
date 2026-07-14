create or replace function public.protect_announcement_integrity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  user_role text;
  app_admin_id uuid;
  app_admin_role text;
  client_ip text;
  client_user_agent text;
begin
  user_role := auth.role();

  begin
    app_admin_id := nullif(current_setting('app.admin_id', true), '')::uuid;
  exception when others then
    app_admin_id := null;
  end;

  if app_admin_id is not null then
    select pp.role into app_admin_role
    from public.profiles_private pp
    where pp.id = app_admin_id;
  elsif auth.uid() is not null then
    select pp.role into app_admin_role
    from public.profiles_private pp
    where pp.id = auth.uid();
  end if;

  begin
    client_ip := current_setting('request.headers', true)::json->>'x-forwarded-for';
    client_user_agent := current_setting('request.headers', true)::json->>'user-agent';
  exception when others then
    client_ip := null;
    client_user_agent := null;
  end;

  if user_role is distinct from 'service_role'
     and coalesce(app_admin_role, '') not in ('admin', 'moderator') then
    insert into public.security_violations (
      user_id,
      violation_type,
      details,
      ip_address,
      created_at
    ) values (
      coalesce(app_admin_id, auth.uid()),
      'unauthorized_announcement_modification',
      jsonb_build_object(
        'operation', tg_op,
        'announcement_id', case when tg_op = 'UPDATE' then old.id else null end,
        'attempted_title', new.title,
        'attempted_content', new.content,
        'timestamp', now(),
        'role', user_role,
        'profile_role', app_admin_role
      ),
      client_ip,
      now()
    );

    raise exception 'Duyurular sadece yönetici veya moderator tarafından oluşturulabilir ve değiştirilebilir';
  end if;

  if new.title is null or trim(new.title) = '' then
    raise exception 'Duyuru başlığı boş olamaz';
  end if;

  if new.content is null or trim(new.content) = '' then
    raise exception 'Duyuru içeriği boş olamaz';
  end if;

  if length(new.title) > 255 then
    raise exception 'Duyuru başlığı 255 karakterden uzun olamaz';
  end if;

  if length(new.content) > 5000 then
    raise exception 'Duyuru içeriği 5000 karakterden uzun olamaz';
  end if;

  if tg_op = 'INSERT' and new.created_at is null then
    new.created_at := now();
  end if;

  if tg_op = 'UPDATE' and old.title = new.title and old.content = new.content then
    raise exception 'Güncelleme gerekmiyor - içerik değişmedi';
  end if;

  return new;
end;
$$;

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

  perform set_config('app.admin_id', coalesce(p_admin_id, auth.uid())::text, true);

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

  perform set_config('app.admin_id', coalesce(p_admin_id, auth.uid())::text, true);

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

notify pgrst, 'reload schema';
