create or replace function public.admin_list_polls()
returns table (
  id bigint,
  question text,
  is_active boolean,
  created_at timestamptz,
  total_votes bigint,
  options jsonb
)
language sql
security definer
set search_path = public
as $$
  select
    p.id,
    p.question,
    p.is_active,
    p.created_at,
    coalesce(sum(po.votes), 0)::bigint as total_votes,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', po.id,
          'option_text', po.option_text,
          'votes', po.votes
        )
        order by po.id
      ) filter (where po.id is not null),
      '[]'::jsonb
    ) as options
  from public.polls p
  left join public.poll_options po on po.poll_id = p.id
  where public.is_admin()
  group by p.id, p.question, p.is_active, p.created_at
  order by p.created_at desc, p.id desc;
$$;

create or replace function public.admin_save_poll(
  p_poll_id bigint default null,
  p_question text default null,
  p_is_active boolean default false,
  p_options jsonb default '[]'::jsonb
)
returns table (
  success boolean,
  poll_id bigint,
  message text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_poll_id bigint;
  v_question text := nullif(btrim(coalesce(p_question, '')), '');
  v_option jsonb;
  v_option_text text;
begin
  if not public.is_admin() then
    raise exception 'Forbidden';
  end if;

  if v_question is null then
    raise exception 'Soru bos olamaz';
  end if;

  if jsonb_typeof(coalesce(p_options, '[]'::jsonb)) <> 'array' then
    raise exception 'Secenek listesi gecersiz';
  end if;

  if jsonb_array_length(coalesce(p_options, '[]'::jsonb)) < 2 then
    raise exception 'En az iki secenek gereklidir';
  end if;

  if p_poll_id is null then
    insert into public.polls (question, is_active)
    values (v_question, coalesce(p_is_active, false))
    returning id into v_poll_id;
  else
    update public.polls
    set question = v_question,
        is_active = coalesce(p_is_active, false)
    where id = p_poll_id;

    if not found then
      raise exception 'Anket bulunamadi';
    end if;

    v_poll_id := p_poll_id;

    delete from public.poll_options
    where poll_id = v_poll_id;

    delete from public.poll_votes
    where poll_id = v_poll_id;
  end if;

  for v_option in select * from jsonb_array_elements(coalesce(p_options, '[]'::jsonb))
  loop
    v_option_text := nullif(btrim(coalesce(v_option->>'option_text', '')), '');
    if v_option_text is null then
      raise exception 'Bos secenek kaydedilemez';
    end if;

    insert into public.poll_options (poll_id, option_text, votes)
    values (v_poll_id, v_option_text, greatest(coalesce((v_option->>'votes')::int, 0), 0));
  end loop;

  if coalesce(p_is_active, false) then
    update public.polls
    set is_active = false
    where id <> v_poll_id
      and is_active = true;
  end if;

  return query
  select true, v_poll_id, case when p_poll_id is null then 'Anket olusturuldu' else 'Anket guncellendi' end;
end;
$$;

create or replace function public.admin_delete_poll(
  p_poll_id bigint
)
returns table (
  success boolean,
  message text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden';
  end if;

  delete from public.polls
  where id = p_poll_id;

  if not found then
    raise exception 'Anket bulunamadi';
  end if;

  return query select true, 'Anket silindi';
end;
$$;

create or replace function public.admin_set_active_poll(
  p_poll_id bigint,
  p_is_active boolean default true
)
returns table (
  success boolean,
  message text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden';
  end if;

  if p_is_active then
    update public.polls
    set is_active = false
    where is_active = true
      and id <> p_poll_id;
  end if;

  update public.polls
  set is_active = p_is_active
  where id = p_poll_id;

  if not found then
    raise exception 'Anket bulunamadi';
  end if;

  return query
  select true, case when p_is_active then 'Anket aktif edildi' else 'Anket pasif edildi' end;
end;
$$;

revoke all on function public.admin_list_polls() from anon, authenticated;
grant execute on function public.admin_list_polls() to authenticated;

revoke all on function public.admin_save_poll(bigint, text, boolean, jsonb) from anon, authenticated;
grant execute on function public.admin_save_poll(bigint, text, boolean, jsonb) to authenticated;

revoke all on function public.admin_delete_poll(bigint) from anon, authenticated;
grant execute on function public.admin_delete_poll(bigint) to authenticated;

revoke all on function public.admin_set_active_poll(bigint, boolean) from anon, authenticated;
grant execute on function public.admin_set_active_poll(bigint, boolean) to authenticated;

notify pgrst, 'reload schema';
