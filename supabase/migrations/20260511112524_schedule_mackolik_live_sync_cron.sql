create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
declare
  existing_job_id bigint;
  sync_url constant text := 'https://ksyklydaapcnucqxanam.supabase.co/functions/v1/mackolik-live-sync';
  anon_key constant text := '<<ANON_JWT_REDACTED>>';
begin
  select jobid
  into existing_job_id
  from cron.job
  where jobname = 'mackolik-live-sync-every-minute';

  if existing_job_id is not null then
    perform cron.unschedule(existing_job_id);
  end if;

  perform cron.schedule(
    'mackolik-live-sync-every-minute',
    '* * * * *',
    format(
      $cron$
      select
        net.http_post(
          url := %L,
          headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'apikey', %L,
            'Authorization', 'Bearer ' || %L
          ),
          body := '{}'::jsonb,
          timeout_milliseconds := 25000
        ) as request_id;
      $cron$,
      sync_url,
      anon_key,
      anon_key
    )
  );
end $$;
