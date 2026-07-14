module.exports = {
  apps: [
    {
      // Frontend production server. Without this entry, `pm2 resurrect` on
      // boot could not recreate the AtisticPicks process (script path was
      // unknown when registered via `pm2 start npm ...`) — meaning a server
      // reboot would leave the site down. Defining it here makes the boot
      // chain (systemd pm2-root.service → pm2 resurrect → ecosystem) reliable.
      name: 'AtisticPicks',
      script: 'npm',
      args: 'run preview',
      cwd: __dirname,
      interpreter: 'none',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
      },
    },
    {
      name: 'mackolik-live-runner',
      script: './tools/mackolik-live-runner.mjs',
      cwd: __dirname,
      interpreter: 'node',
      autorestart: true,
      watch: false,
      max_memory_restart: '300M',
      env: {
        SUPABASE_URL: 'https://ksyklydaapcnucqxanam.supabase.co',
        MACKOLIK_LIVE_SYNC_ENDPOINT: 'https://ksyklydaapcnucqxanam.supabase.co/functions/v1/mackolik-live-sync',
        // Reconcile (?date= snapshot scan via edge fn) is now the safety net,
        // not the primary path. Long-poll handles live updates; reconcile runs
        // every 5 min to catch cold-bind / pre-match / long-poll outages.
        MACKOLIK_RECONCILE_INTERVAL_MS: '300000',
        MACKOLIK_LIVE_SYNC_TIMEOUT_MS: '45000',
        MACKOLIK_WATCH_REFRESH_MS: '60000',
        MACKOLIK_LP_TIMEOUT_MS: '65000',
        SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_50u3WyS4hUyuuHIioflqiw_sUnfRCQ_',
        // Secrets MUST be sourced from the VDS shell env — never committed:
        //   export MACKOLIK_CRON_SECRET='...'        (lp / edge-fn shared secret)
        //   export SUPABASE_SERVICE_ROLE_KEY='...'   (runner → apply_live_snapshots RPC)
        // In /etc/profile.d/atisticspicks.sh, then:
        //   source /etc/profile.d/atisticspicks.sh
        //   pm2 startOrReload ecosystem.config.cjs --update-env
        MACKOLIK_CRON_SECRET: process.env.MACKOLIK_CRON_SECRET || '',
        SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
      },
    },
  ],
};
