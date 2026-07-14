import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const cwd = process.cwd();
const args = new Set(process.argv.slice(2));

const requiredEnv = [
  'PROJECT_REF',
  'SUPABASE_ANON_KEY',
  'SCORE_SYNC_WORKER_SECRET',
];

const optionalEnv = {
  DAILY_MATCH_ID: '',
  KOMBINE_ID: '',
  ROLL_ID: '',
};

function getEnv(name) {
  return process.env[name] || optionalEnv[name] || '';
}

function ensureEnv() {
  const missing = requiredEnv.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error(`Missing required env vars: ${missing.join(', ')}`);
    process.exit(1);
  }
}

function buildWorkerUrl() {
  return `https://${getEnv('PROJECT_REF')}.supabase.co/functions/v1/score-sync-worker`;
}

function buildDbSettingsSql() {
  // SECURITY: this file is git-tracked — never interpolate real secrets into it.
  // Emit psql variables (:anon_key / :worker_secret) and let the operator substitute
  // them at runtime, e.g.:
  //   psql ... -v anon_key="'$SUPABASE_ANON_KEY'" -v worker_secret="'$SCORE_SYNC_WORKER_SECRET'" \
  //            -f supabase/score-sync-db-settings.sql
  // Preferred: store the values in Supabase Vault and read via vault.decrypted_secrets.
  return [
    '-- ⚠ SECURITY: do NOT commit real secrets. Pass values via psql -v variables (see above).',
    `alter database postgres set app.settings.score_sync_worker_url = '${buildWorkerUrl()}';`,
    'alter database postgres set app.settings.score_sync_worker_anon_key = :anon_key;',
    'alter database postgres set app.settings.score_sync_worker_secret = :worker_secret;',
    '',
    'select',
    "  current_setting('app.settings.score_sync_worker_url', true) as worker_url,",
    "  '<<vaulted>>' as anon_key,",
    "  '<<vaulted>>' as worker_secret;",
    '',
  ].join('\n');
}

function buildSmokeSql() {
  const dailyMatchId = getEnv('DAILY_MATCH_ID');
  const kombineId = getEnv('KOMBINE_ID');
  const rollId = getEnv('ROLL_ID');

  return [
    '-- Daily match inspection',
    dailyMatchId
      ? `select id, home_team, away_team, result_status, match_score, score_sync_status, score_resolved_at, score_last_checked_at, score_source, score_source_url from public.daily_matches where id = ${Number(dailyMatchId)};`
      : "select id, home_team, away_team, match_date, match_time, result_status, match_score, score_sync_status from public.daily_matches where match_date >= date '2026-05-01' order by match_date desc, id desc limit 20;",
    '',
    '-- Cron inspection',
    "select jobid, jobname, schedule from cron.job where jobname = 'score-sync-worker-every-15-minutes';",
    '',
    ...(kombineId
      ? [
          '-- Kombine child inspection',
          `select id, home_team, away_team, match_score, score_sync_status, score_last_checked_at from public.gunun_kombinesi_matches where kombine_id = ${Number(kombineId)} order by match_time;`,
          '',
        ]
      : []),
    ...(rollId
      ? [
          '-- Roll child inspection',
          `select id, home_team, away_team, match_score, score_sync_status, score_last_checked_at from public.whatsapp_roll_matches where roll_id = ${Number(rollId)} order by match_time;`,
          '',
        ]
      : []),
  ].join('\n');
}

function writeFile(relativePath, content) {
  const targetPath = path.join(cwd, relativePath);
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, content, 'utf8');
  console.log(`Wrote ${relativePath}`);
}

function run(command, commandArgs) {
  console.log(`\n> ${command} ${commandArgs.join(' ')}`);
  const result = spawnSync(command, commandArgs, {
    cwd,
    stdio: 'inherit',
    shell: false,
  });

  if (result.status !== 0) {
    process.exit(result.status || 1);
  }
}

function printPlan() {
  console.log('Score sync operation plan');
  console.log(`Worker URL: ${buildWorkerUrl()}`);
  console.log('Files to use:');
  console.log('- supabase/score-sync-db-settings.sql');
  console.log('- supabase/score-sync-smoke-queries.sql');
  console.log('- docs/score-sync-runbook.md');
}

function printCommands() {
  console.log('\nCommands to run');
  console.log(`supabase secrets set SCORE_SYNC_WORKER_SECRET=${getEnv('SCORE_SYNC_WORKER_SECRET')}`);
  console.log('supabase functions deploy score-sync-worker --no-verify-jwt');
  console.log('supabase db push');
  console.log(`curl -X POST "${buildWorkerUrl()}" -H "Content-Type: application/json" -H "x-worker-secret: ${getEnv('SCORE_SYNC_WORKER_SECRET')}" -d '{"limit":20}'`);
}

ensureEnv();

writeFile('supabase/score-sync-db-settings.sql', buildDbSettingsSql());
writeFile('supabase/score-sync-smoke-queries.sql', buildSmokeSql());

printPlan();
printCommands();

if (args.has('--deploy')) {
  run('supabase', ['secrets', 'set', `SCORE_SYNC_WORKER_SECRET=${getEnv('SCORE_SYNC_WORKER_SECRET')}`]);
  run('supabase', ['functions', 'deploy', 'score-sync-worker', '--no-verify-jwt']);
}

if (args.has('--db-push')) {
  run('supabase', ['db', 'push']);
}

if (args.has('--smoke')) {
  run('curl', [
    '-X', 'POST',
    buildWorkerUrl(),
    '-H', 'Content-Type: application/json',
    '-H', `x-worker-secret: ${getEnv('SCORE_SYNC_WORKER_SECRET')}`,
    '-d', '{"limit":20}',
  ]);
}
