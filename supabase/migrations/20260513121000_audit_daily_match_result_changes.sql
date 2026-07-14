-- Audit log was dormant because the only writer (`update_match_result` RPC)
-- has a Turkish/English contract mismatch with its caller and never reaches
-- success. The real admin path (`admin_manage_entry.update_entry`) writes
-- straight to daily_matches without an audit call.
--
-- Rather than retrofit every RPC, attach an AFTER UPDATE trigger on
-- daily_matches that fires `log_match_result_change` whenever result_status
-- or match_score change AND the change is human-driven (auth.uid() set).
--
-- This captures:
--   - admin_manage_entry.update_entry (authenticated admin/moderator)
--   - any future RPC that performs a daily_matches update under user JWT
--
-- This skips:
--   - service_role / worker writes (auth.uid() is null)
--   - pg_cron / postgres direct writes (auth.uid() is null)
--   - mackolik-live-sync ingest (writes live_* only, no result/score change)

create or replace function public.audit_daily_match_result_change()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_admin_id uuid := auth.uid();
begin
  if (old.result_status is distinct from new.result_status)
     or (old.match_score is distinct from new.match_score) then
    if v_admin_id is not null then
      perform public.log_match_result_change(
        new.id,
        old.result_status,
        new.result_status,
        old.match_score,
        new.match_score,
        v_admin_id
      );
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists daily_match_result_audit on public.daily_matches;
create trigger daily_match_result_audit
  after update on public.daily_matches
  for each row
  execute function public.audit_daily_match_result_change();
