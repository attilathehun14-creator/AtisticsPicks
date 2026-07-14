-- Restore GoalNotificationManager's goal-popup detection WITHOUT re-opening
-- the leak closed in 20260711120000_revoke_anon_select_locked_prediction_leak.sql.
--
-- Unlike useHomepageSectionRealtime (see 20260711123000, content-free ping),
-- this consumer genuinely needs row content: it diffs old vs new
-- live_home_goals/live_away_goals to detect a goal. A ping-then-refetch
-- shape doesn't fit (there's no per-match "give me this one row" RPC here,
-- and we don't want to add one just to route around this).
--
-- The fix is NOT to reach for realtime.broadcast_changes() — that helper
-- serializes the *entire* NEW/OLD row, and for daily_matches that row
-- includes the locked `prediction` column. Using it here would just
-- reopen the same leak through a different transport.
--
-- Instead: broadcast an explicit, hand-picked whitelist of columns that
-- were never locked/premium content to begin with (team names + live score
-- + live status — exactly what an unlocked-card already shows in the UI).
-- `prediction`, `analysis`, and every other column are never touched by
-- this function, by construction — there is nothing to leak by omission.

create or replace function public.broadcast_goal_watch_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $function$
begin
  perform realtime.send(
    jsonb_build_object(
      'new', jsonb_build_object(
        'id', new.id,
        'home_team', new.home_team,
        'away_team', new.away_team,
        'live_home_goals', new.live_home_goals,
        'live_away_goals', new.live_away_goals,
        'live_status_code', new.live_status_code,
        'live_status_label', new.live_status_label
      ),
      'old', jsonb_build_object(
        'live_home_goals', old.live_home_goals,
        'live_away_goals', old.live_away_goals
      )
    ),
    'goal-check',
    'goal-popup-watch',
    false
  );
  return new;
end;
$function$;

drop trigger if exists trg_broadcast_goal_watch on public.daily_matches;
create trigger trg_broadcast_goal_watch
  after update on public.daily_matches
  for each row execute function public.broadcast_goal_watch_update();

drop trigger if exists trg_broadcast_goal_watch on public.gunun_kombinesi_matches;
create trigger trg_broadcast_goal_watch
  after update on public.gunun_kombinesi_matches
  for each row execute function public.broadcast_goal_watch_update();

drop trigger if exists trg_broadcast_goal_watch on public.whatsapp_roll_matches;
create trigger trg_broadcast_goal_watch
  after update on public.whatsapp_roll_matches
  for each row execute function public.broadcast_goal_watch_update();
