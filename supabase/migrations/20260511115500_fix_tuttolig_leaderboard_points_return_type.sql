drop function if exists public.admin_save_tuttolig_leaderboard(bigint, text, numeric, integer);

create or replace function public.admin_save_tuttolig_leaderboard(
  p_id bigint,
  p_youtube_username text,
  p_points integer,
  p_season integer
)
returns table(id bigint, youtube_username text, points integer, season integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_id bigint;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;

  select pp.role into v_role
  from public.profiles_private pp
  where pp.id = auth.uid();

  if coalesce(v_role, '') not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  if length(trim(coalesce(p_youtube_username, ''))) = 0 then
    raise exception 'Kullanıcı adı boş olamaz';
  end if;

  if coalesce(p_id, 0) > 0 then
    update public.tuttolig_leaderboard
    set
      youtube_username = trim(p_youtube_username),
      points = coalesce(p_points, 0),
      season = coalesce(p_season, public.tuttolig_leaderboard.season),
      last_updated_at = now()
    where public.tuttolig_leaderboard.id = p_id
    returning public.tuttolig_leaderboard.id into v_id;
  else
    insert into public.tuttolig_leaderboard(youtube_username, points, season)
    values (
      trim(p_youtube_username),
      coalesce(p_points, 0),
      coalesce(p_season, 3)
    )
    returning public.tuttolig_leaderboard.id into v_id;
  end if;

  return query
  select tl.id, tl.youtube_username, tl.points, tl.season
  from public.tuttolig_leaderboard tl
  where tl.id = v_id
  limit 1;
end;
$$;

revoke all on function public.admin_save_tuttolig_leaderboard(bigint, text, integer, integer) from public;
grant execute on function public.admin_save_tuttolig_leaderboard(bigint, text, integer, integer) to authenticated;
