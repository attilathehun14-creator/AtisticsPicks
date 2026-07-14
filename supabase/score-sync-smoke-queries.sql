-- Daily match inspection
select id, home_team, away_team, match_date, match_time, result_status, match_score, score_sync_status from public.daily_matches where match_date >= date '2026-05-01' order by match_date desc, id desc limit 20;

-- Cron inspection
select jobid, jobname, schedule from cron.job where jobname = 'score-sync-worker-every-15-minutes';
