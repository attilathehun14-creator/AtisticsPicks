-- Admin Dashboard Quick Stats + Recent Activity RPC fonksiyonları
-- Sadece admin/moderator çağırabilir. Tek query'de bütün dashboard verisini döndürür.

create or replace function public.admin_dashboard_overview()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_role text;
  v_today date := current_date;
  result jsonb;
begin
  select pp.role into v_role from public.profiles_private pp where pp.id = auth.uid();
  if v_role is null or v_role not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  select jsonb_build_object(
    -- Maç istatistikleri
    'matches', jsonb_build_object(
      'today_total',     (select count(*) from public.daily_matches where match_date = v_today),
      'today_pending',   (select count(*) from public.daily_matches where match_date = v_today and result_status = 'Bekleniyor'),
      'live_now',        (select count(*) from public.daily_matches where match_date between v_today - 1 and v_today + 1 and live_status_code in (1,2,3) and result_status = 'Bekleniyor'),
      'finished_today',  (select count(*) from public.daily_matches where match_date = v_today and live_status_code = 4),
      'stale_pending',   (select count(*) from public.daily_matches where result_status = 'Bekleniyor' and match_date < v_today - 1)
    ),
    -- Kullanıcı istatistikleri
    'users', jsonb_build_object(
      'total',           (select count(*) from public.profiles_private),
      'new_today',       (select count(*) from public.profiles_private where created_at::date = v_today),
      'new_this_week',   (select count(*) from public.profiles_private where created_at > now() - interval '7 days'),
      'active_now',      (select count(distinct coalesce(user_id::text, actor_key)) from public.active_user_presence where last_seen_at > now() - interval '5 minutes'),
      'active_today',    (select count(distinct coalesce(user_id::text, actor_key)) from public.active_user_presence where last_seen_at > v_today::timestamp)
    ),
    -- Ticket istatistikleri
    'tickets', jsonb_build_object(
      'unlocked_today',  (select count(*) from public.unlocked_analyses where created_at::date = v_today),
      'unlocked_week',   (select count(*) from public.unlocked_analyses where created_at > now() - interval '7 days'),
      'added_today',     (select coalesce(sum(amount), 0) from public.ticket_transactions where operation = 'add' and created_at::date = v_today),
      'pending_payments',(select count(*) from public.payment_notifications where is_handled = false)
    ),
    -- Sistem
    'system', jsonb_build_object(
      'generated_at',    now(),
      'role',            v_role
    )
  ) into result;

  return result;
end;
$$;

revoke execute on function public.admin_dashboard_overview() from anon;
grant execute on function public.admin_dashboard_overview() to authenticated;


-- Recent admin activity feed — son N işlemi tek union'da getirir
create or replace function public.admin_dashboard_activity(p_limit integer default 20)
returns table (
  ts timestamptz,
  kind text,
  actor_id uuid,
  actor_name text,
  summary text,
  context jsonb
)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_role text;
  v_lim integer := least(greatest(coalesce(p_limit, 20), 1), 100);
begin
  select pp.role into v_role from public.profiles_private pp where pp.id = auth.uid();
  if v_role is null or v_role not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  return query
  with feed as (
    -- Maç sonucu değişiklikleri
    select
      mra.changed_at as ts,
      'match_result'::text as kind,
      mra.admin_id as actor_id,
      mra.match_id::text || ': ' ||
        coalesce(mra.old_result_status, '?') || ' → ' || coalesce(mra.new_result_status, '?') ||
        case when mra.new_match_score is not null and mra.new_match_score <> coalesce(mra.old_match_score, '')
             then ' (' || mra.new_match_score || ')' else '' end as summary,
      jsonb_build_object(
        'match_id', mra.match_id,
        'old_result_status', mra.old_result_status,
        'new_result_status', mra.new_result_status,
        'old_match_score', mra.old_match_score,
        'new_match_score', mra.new_match_score
      ) as context
    from public.match_result_audit_log mra

    union all

    -- Duyuru değişiklikleri
    select
      aal.changed_at as ts,
      'announcement'::text as kind,
      aal.admin_id as actor_id,
      coalesce(aal.action, 'update') || ': ' || coalesce(aal.new_title, aal.old_title, '(başlıksız)') as summary,
      jsonb_build_object(
        'announcement_id', aal.announcement_id,
        'action', aal.action,
        'old_title', aal.old_title,
        'new_title', aal.new_title
      ) as context
    from public.announcement_audit_log aal

    union all

    -- Ticket işlemleri
    select
      tt.created_at as ts,
      'ticket'::text as kind,
      tt.admin_user_id as actor_id,
      (case when tt.operation = 'add' then '+' else '-' end) || abs(tt.amount)::text ||
        ' ticket → user ' || substr(tt.target_user_id::text, 1, 8) as summary,
      jsonb_build_object(
        'target_user_id', tt.target_user_id,
        'amount', tt.amount,
        'operation', tt.operation
      ) as context
    from public.ticket_transactions tt
  )
  select
    feed.ts,
    feed.kind,
    feed.actor_id,
    pp.name as actor_name,
    feed.summary,
    feed.context
  from feed
  left join public.profiles_private pp on pp.id = feed.actor_id
  order by feed.ts desc
  limit v_lim;
end;
$$;

revoke execute on function public.admin_dashboard_activity(integer) from anon;
grant execute on function public.admin_dashboard_activity(integer) to authenticated;
