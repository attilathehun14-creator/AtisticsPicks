create or replace function public.get_top_ticket_holders()
returns table(id uuid, name text, tickets integer)
language plpgsql
security definer
as $function$
begin
  return query
  select p.id, p.name, p.tickets
  from public.profiles p
  where not exists (
    select 1
    from public.profiles_private pp
    where pp.id = p.id
      and pp.role in ('admin', 'moderator')
  )
  order by p.tickets desc nulls last
  limit 15;
end;
$function$;
