-- admin_trigger_score_sync_now used to embed the worker URL, anon JWT and
-- worker secret as hardcoded fallbacks. Those values:
--   1) were visible to anyone who could read pg_proc (admin/moderator roles in
--      production),
--   2) had drifted from the live values stored in the function env / vault,
--      so the "Skoru Şimdi Sync Et" admin button was returning 401 from the
--      worker because the embedded secret no longer matched.
--
-- This migration rewrites the RPC to pull URL/JWT/secret strictly from the
-- vault, exactly the same way the pg_cron job for score-sync-worker does.
-- No fallback values. If a vault entry is missing the call raises a clear
-- error instead of silently using stale literals.

create or replace function public.admin_trigger_score_sync_now(p_limit integer default 20)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_role text;
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 100);
  v_worker_url text;
  v_anon_key text;
  v_worker_secret text;
  v_request_id bigint;
  v_daily_requeued integer := 0;
  v_kombine_requeued integer := 0;
  v_roll_requeued integer := 0;
begin
  select pp.role
  into v_role
  from public.profiles_private pp
  where pp.id = auth.uid();

  if v_role not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  select decrypted_secret into v_anon_key
  from vault.decrypted_secrets
  where name = 'mackolik_cron_anon_jwt';

  select decrypted_secret into v_worker_secret
  from vault.decrypted_secrets
  where name = 'score_sync_worker_secret';

  v_worker_url := 'https://ksyklydaapcnucqxanam.supabase.co/functions/v1/score-sync-worker';

  if v_anon_key is null or v_worker_secret is null then
    raise exception 'Vault is missing mackolik_cron_anon_jwt or score_sync_worker_secret';
  end if;

  update public.daily_matches
  set
    score_sync_status = 'pending',
    score_last_checked_at = null,
    score_resolved_at = null,
    score_source = null,
    score_source_url = null,
    score_sync_failure_reason = null
  where coalesce(result_status, '') in ('Kazandı', 'Kaybetti')
    and coalesce(match_score, '') = ''
    and match_date >= date '2026-05-01'
    and coalesce(score_sync_status, 'idle') in ('idle', 'failed');
  get diagnostics v_daily_requeued = row_count;

  update public.gunun_kombinesi_matches gm
  set
    score_sync_status = 'pending',
    score_last_checked_at = null,
    score_resolved_at = null,
    score_source = null,
    score_source_url = null,
    score_sync_failure_reason = null
  from public.gunun_kombinesi gk
  where gk.id = gm.kombine_id
    and coalesce(gk.result_status, '') in ('Kazandı', 'Kaybetti')
    and coalesce(gm.match_score, '') = ''
    and coalesce(gk.display_date, gk.kombine_date) >= date '2026-05-01'
    and coalesce(gm.score_sync_status, 'idle') in ('idle', 'failed');
  get diagnostics v_kombine_requeued = row_count;

  update public.whatsapp_roll_matches wm
  set
    score_sync_status = 'pending',
    score_last_checked_at = null,
    score_resolved_at = null,
    score_source = null,
    score_source_url = null,
    score_sync_failure_reason = null
  from public.whatsapp_special_rolls wr
  where wr.id = wm.roll_id
    and coalesce(wr.result_status, '') in ('Kazandı', 'Kaybetti')
    and coalesce(wm.match_score, '') = ''
    and coalesce(wr.display_date, wr.roll_date) >= date '2026-05-01'
    and coalesce(wm.score_sync_status, 'idle') in ('idle', 'failed');
  get diagnostics v_roll_requeued = row_count;

  select net.http_post(
    url := v_worker_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', v_anon_key,
      'Authorization', 'Bearer ' || v_anon_key,
      'x-worker-secret', v_worker_secret
    ),
    body := jsonb_build_object('limit', v_limit)
  )
  into v_request_id;

  return jsonb_build_object(
    'success', true,
    'request_id', v_request_id,
    'limit', v_limit,
    'requeued', jsonb_build_object(
      'daily_matches', v_daily_requeued,
      'gunun_kombinesi_matches', v_kombine_requeued,
      'whatsapp_roll_matches', v_roll_requeued,
      'total', v_daily_requeued + v_kombine_requeued + v_roll_requeued
    )
  );
end;
$function$;

revoke all on function public.admin_trigger_score_sync_now(integer) from public;
grant execute on function public.admin_trigger_score_sync_now(integer) to authenticated;
