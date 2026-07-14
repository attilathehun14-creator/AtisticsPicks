-- Perf: eksik index'ler — sık filtrelenen kolonlarda seq-scan'i bitir.
--
-- notifications: hem Realtime filtresi (user_id=eq.<id>) hem
--   fetchNotifications(userId) sorgusu user_id'ye göre filtreliyor; ama tabloda
--   sadece pkey + batch_id index'i vardı → 70k+ seq-scan (8k satır).
-- security_violations: temizlik işi created_at'e göre DELETE yapıyor
--   (pg_stat_statements'ta ~1.5sn ort.) ama created_at index'siz → seq-scan delete.

create index if not exists notifications_user_id_idx
  on public.notifications (user_id);

create index if not exists security_violations_created_at_idx
  on public.security_violations (created_at);
