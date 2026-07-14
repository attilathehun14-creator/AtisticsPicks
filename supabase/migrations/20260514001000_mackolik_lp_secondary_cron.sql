-- Aşama B redundancy: ikinci long-poll abonesi.
--
-- The PM2 mackolik-live-runner on the VDS is the primary subscriber (<2s
-- latency). This pg_cron job invokes the mackolik-lp-secondary edge function
-- once per minute. When the VDS is healthy, this is a no-op (idempotent
-- apply_live_snapshots). When the VDS is down, the failover keeps live
-- ingest going at ~60s latency.
--
-- Two pre-requisites:
--   1. Vault secret `mackolik_cron_secret` matches the value set in:
--        - Supabase Edge functions env (MACKOLIK_CRON_SECRET)
--        - VDS shell env (/etc/profile.d/atisticspicks.sh)
--   2. Vault secret `mackolik_cron_anon_jwt` already exists (used by
--      net.http_post for the apikey/authorization headers).
--
-- This migration only sets up the cron schedule; the secret itself is
-- created out-of-band via:
--   SELECT vault.create_secret('<value>', 'mackolik_cron_secret');

-- Idempotent: drop+recreate. cron.schedule does not support upsert.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'mackolik-lp-secondary-every-minute') then
    perform cron.unschedule('mackolik-lp-secondary-every-minute');
  end if;
end
$$;

select cron.schedule(
  'mackolik-lp-secondary-every-minute',
  '* * * * *',
  $cron$
    select net.http_post(
      url := 'https://ksyklydaapcnucqxanam.supabase.co/functions/v1/mackolik-lp-secondary',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'mackolik_cron_anon_jwt'),
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'mackolik_cron_anon_jwt'),
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'mackolik_cron_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 20000
    ) as request_id;
  $cron$
);
