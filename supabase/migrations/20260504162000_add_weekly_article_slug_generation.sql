with normalized as (
  select
    wa.id,
    lower(
      trim(
        regexp_replace(
          regexp_replace(
            translate(
              coalesce(wa.title, ''),
              'çğıöşüÇĞİÖŞÜ',
              'cgiosuCGIOSU'
            ),
            '[^a-zA-Z0-9]+',
            '-',
            'g'
          ),
          '(^-+|-+$)',
          '',
          'g'
        )
      )
    ) as base_slug
  from public.weekly_articles wa
)
update public.weekly_articles wa
set slug = case
  when coalesce(n.base_slug, '') = '' then 'article-' || wa.id::text
  else n.base_slug || '-' || wa.id::text
end
from normalized n
where wa.id = n.id
  and coalesce(trim(wa.slug), '') = '';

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
  v_base_slug text;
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

  v_base_slug := lower(
    trim(
      regexp_replace(
        regexp_replace(
          translate(
            coalesce(p_title, ''),
            'çğıöşüÇĞİÖŞÜ',
            'cgiosuCGIOSU'
          ),
          '[^a-zA-Z0-9]+',
          '-',
          'g'
        ),
        '(^-+|-+$)',
        '',
        'g'
      )
    )
  );

  if p_article_id is null or p_article_id <= 0 then
    perform setval(
      pg_get_serial_sequence('public.weekly_articles', 'id'),
      coalesce((select max(wa.id) from public.weekly_articles wa), 1),
      true
    );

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

    update public.weekly_articles wa
    set slug = case
      when coalesce(v_base_slug, '') = '' then 'article-' || wa.id::text
      else v_base_slug || '-' || wa.id::text
    end
    where wa.id = v_article_id;

    return query select v_article_id as id, true as created;
    return;
  end if;

  update public.weekly_articles
  set
    title = trim(p_title),
    content = p_content,
    author = nullif(trim(coalesce(p_author, '')), ''),
    is_active = coalesce(p_is_active, false),
    slug = case
      when coalesce(v_base_slug, '') = '' then 'article-' || public.weekly_articles.id::text
      else v_base_slug || '-' || public.weekly_articles.id::text
    end,
    updated_at = now()
  where public.weekly_articles.id = p_article_id
  returning public.weekly_articles.id into v_article_id;

  if v_article_id is null then
    raise exception 'Article not found';
  end if;

  return query select v_article_id as id, false as created;
end;
$$;

revoke all on function public.admin_save_weekly_article(integer, text, text, text, boolean) from public;
grant execute on function public.admin_save_weekly_article(integer, text, text, text, boolean) to authenticated;

notify pgrst, 'reload schema';
