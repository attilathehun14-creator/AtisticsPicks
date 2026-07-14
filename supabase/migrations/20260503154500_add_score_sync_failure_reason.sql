alter table public.daily_matches
  add column if not exists score_sync_failure_reason text;

alter table public.gunun_kombinesi_matches
  add column if not exists score_sync_failure_reason text;

alter table public.whatsapp_roll_matches
  add column if not exists score_sync_failure_reason text;

update public.daily_matches
set score_sync_failure_reason = null
where score_sync_status in ('idle', 'pending', 'resolved');

update public.gunun_kombinesi_matches
set score_sync_failure_reason = null
where score_sync_status in ('idle', 'pending', 'resolved');

update public.whatsapp_roll_matches
set score_sync_failure_reason = null
where score_sync_status in ('idle', 'pending', 'resolved');

grant select(score_sync_failure_reason)
on table public.daily_matches to anon, authenticated, service_role;

grant select(score_sync_failure_reason)
on table public.gunun_kombinesi_matches to anon, authenticated, service_role;

grant select(score_sync_failure_reason)
on table public.whatsapp_roll_matches to anon, authenticated, service_role;
