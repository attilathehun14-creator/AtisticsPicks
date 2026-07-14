create table if not exists public.active_user_presence (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id text not null,
  current_path text not null default '/',
  page_title text null,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, session_id)
);

create index if not exists active_user_presence_last_seen_idx
  on public.active_user_presence (last_seen_at desc);

create index if not exists active_user_presence_user_idx
  on public.active_user_presence (user_id);

alter table public.active_user_presence enable row level security;

drop policy if exists "active_user_presence_deny_all" on public.active_user_presence;
create policy "active_user_presence_deny_all"
on public.active_user_presence
for all
using (false)
with check (false);

create or replace function public.upsert_active_user_presence(
  p_session_id text,
  p_current_path text,
  p_page_title text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_session_id text;
  v_path text;
  v_title text;
begin
  v_user_id := auth.uid();

  if v_user_id is null then
    raise exception 'Unauthorized';
  end if;

  v_session_id := left(trim(coalesce(p_session_id, '')), 120);
  v_path := left(coalesce(nullif(trim(p_current_path), ''), '/'), 512);
  v_title := left(nullif(trim(coalesce(p_page_title, '')), ''), 160);

  if v_session_id = '' then
    raise exception 'Session id required';
  end if;

  insert into public.active_user_presence as aup (
    user_id,
    session_id,
    current_path,
    page_title,
    last_seen_at,
    updated_at
  )
  values (
    v_user_id,
    v_session_id,
    v_path,
    v_title,
    now(),
    now()
  )
  on conflict (user_id, session_id)
  do update set
    current_path = excluded.current_path,
    page_title = excluded.page_title,
    last_seen_at = excluded.last_seen_at,
    updated_at = now();
end;
$$;

create or replace function public.clear_active_user_presence(
  p_session_id text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_session_id text;
begin
  v_user_id := auth.uid();

  if v_user_id is null then
    raise exception 'Unauthorized';
  end if;

  v_session_id := left(trim(coalesce(p_session_id, '')), 120);

  if v_session_id = '' then
    return;
  end if;

  delete from public.active_user_presence aup
  where aup.user_id = v_user_id
    and aup.session_id = v_session_id;
end;
$$;

create or replace function public.admin_list_active_user_presence()
returns table(
  user_id uuid,
  display_name text,
  email text,
  current_path text,
  page_title text,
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

revoke all on public.active_user_presence from public;
revoke all on public.active_user_presence from anon;
revoke all on public.active_user_presence from authenticated;

revoke all on function public.upsert_active_user_presence(text, text, text) from public;
grant execute on function public.upsert_active_user_presence(text, text, text) to authenticated;

revoke all on function public.clear_active_user_presence(text) from public;
grant execute on function public.clear_active_user_presence(text) to authenticated;

revoke all on function public.admin_list_active_user_presence() from public;
grant execute on function public.admin_list_active_user_presence() to authenticated;

notify pgrst, 'reload schema';
