update public.daily_matches
set
  score_sync_status = 'pending',
  score_last_checked_at = null,
  score_resolved_at = null,
  score_source = null,
  score_source_url = null
where score_sync_status = 'failed'
  and match_date >= date '2026-05-01';

update public.gunun_kombinesi_matches gm
set
  score_sync_status = 'pending',
  score_last_checked_at = null,
  score_resolved_at = null,
  score_source = null,
  score_source_url = null
from public.gunun_kombinesi gk
where gm.kombine_id = gk.id
  and gm.score_sync_status = 'failed'
  and coalesce(gk.display_date, gk.kombine_date) >= date '2026-05-01';

update public.whatsapp_roll_matches wm
set
  score_sync_status = 'pending',
  score_last_checked_at = null,
  score_resolved_at = null,
  score_source = null,
  score_source_url = null
from public.whatsapp_special_rolls wr
where wm.roll_id = wr.id
  and wm.score_sync_status = 'failed'
  and coalesce(wr.display_date, wr.roll_date) >= date '2026-05-01';
