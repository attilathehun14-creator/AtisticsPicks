create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
declare
  existing_job_id bigint;
  worker_url text := nullif(current_setting('app.settings.score_sync_worker_url', true), '');
  anon_key text := nullif(current_setting('app.settings.score_sync_worker_anon_key', true), '');
  worker_secret text := nullif(current_setting('app.settings.score_sync_worker_secret', true), '');
begin
  if worker_url is null or anon_key is null or worker_secret is null then
    raise exception using
      message = 'Missing score sync cron settings',
      detail = 'Configure app.settings.score_sync_worker_url, app.settings.score_sync_worker_anon_key, and app.settings.score_sync_worker_secret before running this migration.';
  end if;

  select jobid
  into existing_job_id
  from cron.job
  where jobname = 'score-sync-worker-every-15-minutes';

  if existing_job_id is not null then
    perform cron.unschedule(existing_job_id);
  end if;

  perform cron.schedule(
    'score-sync-worker-every-15-minutes',
    '*/15 * * * *',
    format(
      $cron$
      select
        net.http_post(
          url := %L,
          headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'apikey', %L,
            'Authorization', 'Bearer ' || %L,
            'x-worker-secret', %L
          ),
          body := '{"limit":20}'::jsonb
        ) as request_id;
      $cron$,
      worker_url,
      anon_key,
      anon_key,
      worker_secret
    )
  );
end $$;
