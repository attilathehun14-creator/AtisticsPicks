create or replace function public.admin_save_weekly_article(
  p_article_id integer,
  p_title text,
  p_content text,
  p_author text,
  p_is_active boolean
)
returns table(id integer, created boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_article_id integer;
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

  if p_title is null or length(trim(p_title)) = 0 then
    raise exception 'Title is required';
  end if;

  if p_content is null or length(trim(p_content)) = 0 then
    raise exception 'Content is required';
  end if;

  if p_article_id is null or p_article_id <= 0 then
    insert into public.weekly_articles (
      title,
      content,
      author,
      is_active,
      created_at
    )
    values (
      trim(p_title),
      p_content,
      nullif(trim(coalesce(p_author, '')), ''),
      coalesce(p_is_active, false),
      now()
    )
    returning weekly_articles.id into v_article_id;

    return query select v_article_id, true;
    return;
  end if;

  update public.weekly_articles
  set
    title = trim(p_title),
    content = p_content,
    author = nullif(trim(coalesce(p_author, '')), ''),
    is_active = coalesce(p_is_active, false),
    updated_at = now()
  where weekly_articles.id = p_article_id
  returning weekly_articles.id into v_article_id;

  if v_article_id is null then
    raise exception 'Article not found';
  end if;

  return query select v_article_id, false;
end;
$$;

revoke all on function public.admin_save_weekly_article(integer, text, text, text, boolean) from public;
grant execute on function public.admin_save_weekly_article(integer, text, text, text, boolean) to authenticated;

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
    wa.updated_at
  from public.weekly_articles wa
  order by wa.created_at desc;
end;
$$;

revoke all on function public.admin_list_weekly_articles() from public;
grant execute on function public.admin_list_weekly_articles() to authenticated;

create or replace function public.admin_toggle_weekly_article_active(
  p_article_id integer,
  p_is_active boolean
)
returns table(id integer, is_active boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_article_id integer;
  v_is_active boolean;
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

  update public.weekly_articles
  set
    is_active = coalesce(p_is_active, false),
    updated_at = now()
  where weekly_articles.id = p_article_id
  returning weekly_articles.id, weekly_articles.is_active
  into v_article_id, v_is_active;

  if v_article_id is null then
    raise exception 'Article not found';
  end if;

  return query select v_article_id, v_is_active;
end;
$$;

revoke all on function public.admin_toggle_weekly_article_active(integer, boolean) from public;
grant execute on function public.admin_toggle_weekly_article_active(integer, boolean) to authenticated;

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
    wa.updated_at
  from public.weekly_articles wa
  where wa.id = p_article_id
  limit 1;
end;
$$;

revoke all on function public.admin_get_weekly_article_for_edit(integer) from public;
grant execute on function public.admin_get_weekly_article_for_edit(integer) to authenticated;

notify pgrst, 'reload schema';
