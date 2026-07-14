-- ╔══════════════════════════════════════════════════════════════════╗
-- ║  SCORE-SYNC WORKER DB SETUP                                      ║
-- ║                                                                  ║
-- ║  ⚠ SECURITY: Replace placeholders with real values from Vault   ║
-- ║  or environment, never commit real secrets to this file.         ║
-- ║                                                                  ║
-- ║  Recommended setup:                                              ║
-- ║    1. Store secrets in Supabase Vault:                           ║
-- ║         select vault.create_secret('<JWT>', 'sync_anon_jwt');    ║
-- ║         select vault.create_secret('<SECRET>', 'sync_worker_secret'); ║
-- ║    2. Read them in cron via:                                     ║
-- ║         select decrypted_secret from vault.decrypted_secrets     ║
-- ║         where name = 'sync_anon_jwt';                            ║
-- ╚══════════════════════════════════════════════════════════════════╝

-- TEMPORARY fallback for environments without Vault.
-- DO NOT commit real values. Use psql variables or env substitution.
-- Example: psql ... -v anon_key="'$VITE_SUPABASE_ANON_KEY'" -f score-sync-db-settings.sql

alter database postgres set app.settings.score_sync_worker_url = 'https://ksyklydaapcnucqxanam.supabase.co/functions/v1/score-sync-worker';
alter database postgres set app.settings.score_sync_worker_anon_key = :anon_key;
alter database postgres set app.settings.score_sync_worker_secret = :worker_secret;

select
  current_setting('app.settings.score_sync_worker_url', true) as worker_url,
  '<<vaulted>>' as anon_key,
  '<<vaulted>>' as worker_secret;
