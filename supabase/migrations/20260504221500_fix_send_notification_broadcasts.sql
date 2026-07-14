alter table public.notifications
add column if not exists batch_id uuid;

create index if not exists notifications_batch_id_idx
on public.notifications(batch_id);

drop function if exists public.send_notification(text, text, text, uuid);
drop function if exists public.send_notification(text, text, text, uuid[]);

create or replace function public.send_notification(
  p_title text,
  p_body text,
  p_target_type text,
  p_target_user_ids uuid[] default null
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_batch_id uuid := gen_random_uuid();
begin
  if not exists (
    select 1
    from public.profiles_private
    where id = auth.uid()
      and role = 'admin'
  ) then
    raise exception 'Unauthorized';
  end if;

  if p_target_type not in ('all', 'user', 'admins', 'regular') then
    raise exception 'Invalid target_type';
  end if;

  if char_length(trim(coalesce(p_title, ''))) = 0
     or char_length(trim(coalesce(p_body, ''))) = 0 then
    raise exception 'Title and body required';
  end if;

  if p_target_type = 'user' and coalesce(array_length(p_target_user_ids, 1), 0) = 0 then
    raise exception 'target_user_ids required for user target';
  end if;

  with recipients as (
    select distinct pp.id as user_id
    from public.profiles_private pp
    where (
      p_target_type = 'all'
      or (p_target_type = 'admins' and pp.role = 'admin')
      or (p_target_type = 'regular' and coalesce(pp.role, 'regular') <> 'admin')
      or (p_target_type = 'user' and pp.id = any(p_target_user_ids))
    )
  )
  insert into public.notifications (
    id,
    batch_id,
    user_id,
    title,
    message,
    is_read,
    created_at,
    target_type,
    target_user_id,
    created_by
  )
  select
    gen_random_uuid(),
    v_batch_id,
    r.user_id,
    trim(p_title),
    trim(p_body),
    false,
    now(),
    p_target_type,
    case
      when p_target_type = 'user' and coalesce(array_length(p_target_user_ids, 1), 0) = 1
        then p_target_user_ids[1]
      else null
    end,
    auth.uid()
  from recipients r;

  return v_batch_id;
end;
$function$;

create or replace function public.admin_get_sent_notifications()
returns table(
  id uuid,
  title text,
  message text,
  target_type text,
  target_user_id uuid,
  created_at timestamptz
)
language sql
security definer
set search_path to 'public'
as $function$
  with authorized as (
    select 1
    from public.profiles_private
    where id = auth.uid()
      and role = 'admin'
  ),
  grouped as (
    select
      coalesce(n.batch_id, n.id) as grouped_id,
      max(n.title) as title,
      max(n.message) as message,
      max(n.target_type) as target_type,
      (array_remove(array_agg(n.target_user_id order by n.created_at desc), null))[1] as target_user_id,
      max(n.created_at) as created_at
    from public.notifications n
    where exists (select 1 from authorized)
    group by coalesce(n.batch_id, n.id)
  )
  select
    g.grouped_id as id,
    g.title,
    g.message,
    g.target_type,
    g.target_user_id,
    g.created_at
  from grouped g
  order by g.created_at desc
  limit 30;
$function$;
