grant select(id, kombine_id, home_team, away_team, prediction, match_time, match_score, score_sync_status)
on table public.gunun_kombinesi_matches to anon, authenticated, service_role;

grant select(id, roll_id, home_team, away_team, prediction, match_time, match_score, score_sync_status)
on table public.whatsapp_roll_matches to anon, authenticated, service_role;
