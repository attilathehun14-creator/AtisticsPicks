update public.whatsapp_roll_matches
set
  score_sync_status = 'pending',
  score_last_checked_at = null,
  score_resolved_at = null,
  score_source = null,
  score_source_url = null
where id = 613
  and home_team = 'Samsunspor'
  and away_team = 'Galatasaray'
  and match_score is null;
