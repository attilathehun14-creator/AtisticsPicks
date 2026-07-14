create or replace function public.admin_trigger_score_sync_now(
  p_limit integer default 20
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 100);
  v_worker_url text := coalesce(
    nullif(current_setting('app.settings.score_sync_worker_url', true), ''),
    'https://ksyklydaapcnucqxanam.supabase.co/functions/v1/score-sync-worker'
  );
  v_anon_key text := coalesce(
    nullif(current_setting('app.settings.score_sync_worker_anon_key', true), ''),
    '<<ANON_JWT_REDACTED>>'
  );
  v_worker_secret text := coalesce(
    nullif(current_setting('app.settings.score_sync_worker_secret', true), ''),
    '<<WORKER_SECRET_REDACTED>>'
  );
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
$$;
