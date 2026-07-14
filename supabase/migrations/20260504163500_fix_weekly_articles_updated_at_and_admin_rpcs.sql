alter table if exists public.weekly_articles
  add column if not exists updated_at timestamptz not null default now();

update public.weekly_articles
set updated_at = coalesce(updated_at, created_at, now())
where updated_at is null;

create or replace function public.admin_list_weekly_articles()
returns table(
  id integer,
  title text,
  author text,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;

  select pp.role
  into v_role
  from public.profiles_private pp
  where pp.id = auth.uid();

  if coalesce(v_role, '') not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  return query
  select
    wa.id,
    wa.title,
    wa.author,
    wa.is_active,
    wa.created_at,
    coalesce(wa.updated_at, wa.created_at)
  from public.weekly_articles wa
  order by wa.created_at desc;
end;
$$;

revoke all on function public.admin_list_weekly_articles() from public;
grant execute on function public.admin_list_weekly_articles() to authenticated;

drop function if exists public.admin_get_weekly_article_for_edit(integer);

create or replace function public.admin_get_weekly_article_for_edit(
  p_article_id integer
)
returns table(
  id integer,
  title text,
  content text,
  author text,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;

  select pp.role
  into v_role
  from public.profiles_private pp
  where pp.id = auth.uid();

  if coalesce(v_role, '') not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  return query
  select
    wa.id,
    wa.title,
    wa.content,
    wa.author,
    wa.is_active,
    wa.created_at,
    coalesce(wa.updated_at, wa.created_at)
  from public.weekly_articles wa
  where wa.id = p_article_id
  limit 1;
end;
$$;

revoke all on function public.admin_get_weekly_article_for_edit(integer) from public;
grant execute on function public.admin_get_weekly_article_for_edit(integer) to authenticated;

notify pgrst, 'reload schema';
