-- Ticket kullanım raporlarında admin + moderator rolündeki kullanıcıların
-- işlemleri "Kullanıcı Kullanımları" ve "Özet Rapor" sekmelerinden hariç
-- tutulur. Staff (admin/moderator) test/iç kullanım amaçlı açılan ticket'lar
-- gerçek kullanıcı tüketim metriklerini şişiriyordu.
--
-- Admin tab (admin_get_admin_unlock_usage_by_range) zaten yalnızca
-- pp.role = 'admin' filtreliyor; o RPC değişmedi. Moderator işlemleri şu an
-- iki sekmede de görünmüyor — ileride istenirse ayrı bir "Staff İşlemleri"
-- sekmesi açılır.

create or replace function public.admin_get_user_ticket_usage_by_range(p_start date, p_end date)
returns table(
  ul_id bigint,
  created_at timestamp with time zone,
  user_email text,
  analysis_type text,
  ticket_cost numeric
)
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if not exists (
    select 1 from public.profiles_private
    where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Unauthorized';
  end if;

  return query
  select
    ul.id,
    ul.created_at,
    au.email::text,
    ul.analysis_type::text,
    ul.ticket_cost::numeric
  from public.ticket_usage_log ul
  left join auth.users au on au.id = ul.user_id
  left join public.profiles_private pp on pp.id = ul.user_id
  where ul.created_at::date between p_start and p_end
    and coalesce(pp.role, 'user') not in ('admin', 'moderator')
  order by ul.created_at desc;
end;
$$;

create or replace function public.get_daily_ticket_report(p_report_date date)
returns table(
  analysis_type text,
  total_tickets_spent bigint,
  unlock_count bigint
)
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $$
begin
  if not exists (
    select 1 from public.profiles_private
    where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Forbidden';
  end if;

  return query
  select
    tl.analysis_type::text,
    sum(tl.ticket_cost) as total_tickets_spent,
    count(tl.id) as unlock_count
  from public.ticket_usage_log tl
  left join public.profiles_private pp on pp.id = tl.user_id
  where date(tl.created_at) = p_report_date
    and coalesce(pp.role, 'user') not in ('admin', 'moderator')
  group by tl.analysis_type
  order by total_tickets_spent desc;
end;
$$;
