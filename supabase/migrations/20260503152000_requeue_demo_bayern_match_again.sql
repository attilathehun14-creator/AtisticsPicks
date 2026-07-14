update public.whatsapp_roll_matches
set
  score_sync_status = 'pending',
  score_last_checked_at = null,
  score_resolved_at = null,
  score_source = null,
  score_source_url = null
where id = 615
  and home_team = 'Bayern Münih'
  and away_team = 'Heidenheim'
  and match_score is null;
