create or replace function public.admin_delete_weekly_article(
  p_article_id integer
)
returns table(id integer, deleted boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_article_id integer;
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

  delete from public.weekly_articles wa
  where wa.id = p_article_id
  returning wa.id into v_article_id;

  if v_article_id is null then
    raise exception 'Article not found';
  end if;

  return query select v_article_id, true;
end;
$$;

revoke all on function public.admin_delete_weekly_article(integer) from public;
grant execute on function public.admin_delete_weekly_article(integer) to authenticated;

notify pgrst, 'reload schema';
