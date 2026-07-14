create or replace function public.handle_poll_vote_v2(
  p_poll_id bigint,
  p_poll_option_id bigint
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;

  if not exists (
    select 1
    from public.polls p
    where p.id = p_poll_id
      and p.is_active = true
  ) then
    raise exception 'Active poll not found';
  end if;

  if not exists (
    select 1
    from public.poll_options po
    where po.id = p_poll_option_id
      and po.poll_id = p_poll_id
  ) then
    raise exception 'Poll option not found';
  end if;

  if exists (
    select 1
    from public.poll_votes pv
    where pv.poll_id = p_poll_id
      and pv.user_id = auth.uid()
  ) then
    raise exception 'User has already voted in this poll';
  end if;

  insert into public.poll_votes (poll_id, user_id, poll_option_id)
  values (p_poll_id, auth.uid(), p_poll_option_id);

  update public.poll_options
  set votes = votes + 1
  where id = p_poll_option_id
    and poll_id = p_poll_id;
end;
$$;

revoke all on function public.handle_poll_vote_v2(bigint, bigint) from anon, authenticated;
grant execute on function public.handle_poll_vote_v2(bigint, bigint) to authenticated;

notify pgrst, 'reload schema';
