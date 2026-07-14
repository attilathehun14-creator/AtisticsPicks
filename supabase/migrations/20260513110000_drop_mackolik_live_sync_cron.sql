-- Drop the pg_cron job that calls mackolik-live-sync every minute.
--
-- Background: the job was scheduled in 20260511112524_schedule_mackolik_live_sync_cron.sql
-- with placeholder values for the anon key, and it never sent the x-cron-secret
-- header that the function requires. Every call therefore returned 401 and
-- spammed net._http_response.
--
-- The PM2 runner on the VDS (tools/mackolik-live-runner.mjs, ecosystem.config.cjs)
-- already calls the endpoint every 30s with the correct secret, so the cron is
-- redundant. Removing it eliminates the noise and the false-alarm pathway.
do $$
declare
  existing_job_id bigint;
begin
  select jobid
  into existing_job_id
  from cron.job
  where jobname = 'mackolik-live-sync-every-minute';

  if existing_job_id is not null then
    perform cron.unschedule(existing_job_id);
  end if;
end $$;
