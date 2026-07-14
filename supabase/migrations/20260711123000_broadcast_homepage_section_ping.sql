-- Restore Realtime homepage updates WITHOUT re-opening the leak closed in
-- 20260711120000_revoke_anon_select_locked_prediction_leak.sql.
--
-- postgres_changes requires table-level SELECT on the anon/authenticated
-- roles to deliver anything (see 20260513133000). That grant is what
-- exposed the full, unmasked row (including locked `prediction` text) via
-- direct PostgREST table access. We do NOT re-grant it.
--
-- Instead: broadcast a content-free "this row changed" ping (table name +
-- id only — zero prediction/analysis/odds data, so there is nothing to
-- leak) via realtime.send() on a public channel. The FE's
-- useHomepageSectionRealtime hook already ignores the postgres_changes
-- payload entirely and just calls a debounced refetch through the
-- existing RLS/unlock-aware safe RPCs (get_daily_matches_safe,
-- get_whatsapp_rolls_safe, get_gunun_kombinesi_safe) — so swapping the
-- transport from postgres_changes to Broadcast is a no-op for what data
-- ends up on screen, it only changes how the client learns "go refetch".
--
-- Bonus: unlike the old parent-bump workaround (trg_bump_whatsapp_roll /
-- trg_bump_gunun_kombinesi), this pings directly on the child tables too,
-- so pending/non-unlocked viewers now get prompted to refetch on inner
-- match changes as well (previously RLS silently dropped postgres_changes
-- events for those rows even via the workaround's own child-table watch).

create or replace function public.broadcast_homepage_section_ping()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $function$
begin
  perform realtime.send(
    jsonb_build_object('table', TG_TABLE_NAME, 'id', coalesce(new.id, old.id)),
    'change',
    'homepage-section-changes',
    false
  );
  return coalesce(new, old);
end;
$function$;

drop trigger if exists trg_broadcast_homepage_ping on public.daily_matches;
create trigger trg_broadcast_homepage_ping
  after insert or update or delete on public.daily_matches
  for each row execute function public.broadcast_homepage_section_ping();

drop trigger if exists trg_broadcast_homepage_ping on public.gunun_kombinesi;
create trigger trg_broadcast_homepage_ping
  after insert or update or delete on public.gunun_kombinesi
  for each row execute function public.broadcast_homepage_section_ping();

drop trigger if exists trg_broadcast_homepage_ping on public.gunun_kombinesi_matches;
create trigger trg_broadcast_homepage_ping
  after insert or update or delete on public.gunun_kombinesi_matches
  for each row execute function public.broadcast_homepage_section_ping();

drop trigger if exists trg_broadcast_homepage_ping on public.whatsapp_special_rolls;
create trigger trg_broadcast_homepage_ping
  after insert or update or delete on public.whatsapp_special_rolls
  for each row execute function public.broadcast_homepage_section_ping();

drop trigger if exists trg_broadcast_homepage_ping on public.whatsapp_roll_matches;
create trigger trg_broadcast_homepage_ping
  after insert or update or delete on public.whatsapp_roll_matches
  for each row execute function public.broadcast_homepage_section_ping();
