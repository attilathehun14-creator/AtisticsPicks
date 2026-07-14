drop function if exists public.admin_save_tuttolig_settings(integer, integer, text, text);
drop function if exists public.admin_save_tuttolig_leaderboard(integer, text, numeric, integer);

create or replace function public.admin_save_tuttolig_settings(
  p_id bigint,
  p_season integer,
  p_current_week_title text,
  p_update_info_text text
)
returns table(id bigint, season integer, current_week_title text, update_info_text text)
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

  if length(trim(coalesce(p_current_week_title, ''))) = 0 then
    raise exception 'Hafta başlığı boş olamaz';
  end if;

  if coalesce(p_id, 0) > 0 then
    update public.tuttolig_settings
    set
      season = coalesce(p_season, public.tuttolig_settings.season),
      current_week_title = trim(p_current_week_title),
      update_info_text = nullif(trim(coalesce(p_update_info_text, '')), ''),
      updated_at = now()
    where public.tuttolig_settings.id = p_id
    returning public.tuttolig_settings.id into v_id;
  else
    insert into public.tuttolig_settings(season, current_week_title, update_info_text)
    values (
      coalesce(p_season, 3),
      trim(p_current_week_title),
      nullif(trim(coalesce(p_update_info_text, '')), '')
    )
    returning public.tuttolig_settings.id into v_id;
  end if;

  return query
  select ts.id, ts.season, ts.current_week_title, ts.update_info_text
  from public.tuttolig_settings ts
  where ts.id = v_id
  limit 1;
end;
$$;

revoke all on function public.admin_save_tuttolig_settings(bigint, integer, text, text) from public;
grant execute on function public.admin_save_tuttolig_settings(bigint, integer, text, text) to authenticated;

create or replace function public.admin_save_tuttolig_leaderboard(
  p_id bigint,
  p_youtube_username text,
  p_points numeric,
  p_season integer
)
returns table(id bigint, youtube_username text, points numeric, season integer)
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

revoke all on function public.admin_save_tuttolig_leaderboard(bigint, text, numeric, integer) from public;
grant execute on function public.admin_save_tuttolig_leaderboard(bigint, text, numeric, integer) to authenticated;
