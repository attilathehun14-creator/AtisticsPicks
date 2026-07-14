-- Admin: Denetim Günlüğü + Güvenlik Olayları + KPI/Analitik (2026-06-05)
-- Hepsi okuma-ağırlıklı (is_admin() gateli SECURITY DEFINER). Tek yeni yazan parça:
-- user_active_days (DAU/MAU için kalıcı tablo) + günlük snapshot cron'u (analytics;
-- live-score ile İLGİSİZ — cron.job'da böyle bir iş yoktu, çakışma yok).
--
-- NOT: prod'a psql ile DOĞRUDAN uygulandı (history desync; db push DEĞİL).

BEGIN;

-- ════════════ 1) DAU/MAU kalıcı tablo (presence 7g'de siliniyor) ════════════
CREATE TABLE IF NOT EXISTS public.user_active_days (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day     date NOT NULL,
  PRIMARY KEY (user_id, day)
);
CREATE INDEX IF NOT EXISTS user_active_days_day_idx ON public.user_active_days (day);
ALTER TABLE public.user_active_days ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_active_days FROM anon, authenticated;

-- presence'taki tüm günleri (şu an ~7g) user_active_days'e taşır; her gün çalışır,
-- ON CONFLICT ile kendini onarır (bir gün kaçsa bile presence'ta dururken yakalar).
CREATE OR REPLACE FUNCTION public.snapshot_active_users()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  INSERT INTO public.user_active_days (user_id, day)
  SELECT DISTINCT aup.user_id, aup.last_seen_at::date
  FROM public.active_user_presence aup
  WHERE aup.user_id IS NOT NULL
  ON CONFLICT (user_id, day) DO NOTHING;
$function$;

-- Hemen backfill (mevcut ~7 günü doldur)
SELECT public.snapshot_active_users();

-- Günlük cron — presence temizliğinden (04:17) ÖNCE, 04:05'te.
SELECT cron.schedule('snapshot-active-users-daily', '5 4 * * *', $$ SELECT public.snapshot_active_users(); $$);

-- ════════════ 2) DENETİM GÜNLÜĞÜ (birleşik: maç + duyuru + ticket) ════════════
CREATE OR REPLACE FUNCTION public.admin_list_audit_log(
  p_kind text DEFAULT NULL,        -- 'match' | 'announcement' | 'ticket' | NULL(hepsi)
  p_since timestamptz DEFAULT NULL,
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
RETURNS TABLE(event_time timestamptz, kind text, actor_email text, target text, summary text, ip_address text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_limit int := greatest(1, least(coalesce(p_limit,50), 500));
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

  RETURN QUERY
  WITH unified AS (
    -- Maç sonucu değişiklikleri
    SELECT m.changed_at AS event_time, 'match'::text AS kind,
           coalesce(au.email::text, 'sistem') AS actor_email,
           ('Maç #' || m.match_id)::text AS target,
           (coalesce(m.old_result_status,'-') || ' → ' || coalesce(m.new_result_status,'-')
             || coalesce(' / skor ' || nullif(m.new_match_score,''), '')) AS summary,
           m.ip_address
    FROM public.match_result_audit_log m
    LEFT JOIN auth.users au ON au.id = m.admin_id
    -- Duyuru değişiklikleri
    UNION ALL
    SELECT a.changed_at, 'announcement'::text,
           coalesce(au.email::text, 'sistem'),
           ('Duyuru #' || a.announcement_id)::text,
           (a.action || coalesce(': ' || nullif(a.new_title, ''), '')),
           a.ip_address
    FROM public.announcement_audit_log a
    LEFT JOIN auth.users au ON au.id = a.admin_id
    -- Ticket yükleme/çıkarma
    UNION ALL
    SELECT t.created_at, 'ticket'::text,
           coalesce(actor.email::text, 'sistem'),
           coalesce(tgt.email::text, t.target_user_id::text),
           (CASE t.operation WHEN 'add' THEN '+' ELSE '-' END || abs(t.amount)::text
             || ' bilet (' || coalesce(t.source,'admin') || ')'),
           NULL::text
    FROM public.ticket_transactions t
    LEFT JOIN auth.users actor ON actor.id = t.admin_user_id
    LEFT JOIN auth.users tgt   ON tgt.id   = t.target_user_id
  )
  SELECT u.event_time, u.kind, u.actor_email, u.target, u.summary, u.ip_address
  FROM unified u
  WHERE (p_kind IS NULL OR u.kind = p_kind)
    AND (p_since IS NULL OR u.event_time >= p_since)
  ORDER BY u.event_time DESC
  LIMIT v_limit OFFSET greatest(0, coalesce(p_offset,0));
END;
$function$;

-- ════════════ 3) GÜVENLİK OLAYLARI ════════════
CREATE OR REPLACE FUNCTION public.admin_list_security_violations(
  p_type text DEFAULT NULL,
  p_since timestamptz DEFAULT NULL,
  p_limit int DEFAULT 100,
  p_offset int DEFAULT 0
)
RETURNS TABLE(id int, created_at timestamptz, user_id uuid, user_email text, violation_type text, ip_address text, details jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_limit int := greatest(1, least(coalesce(p_limit,100), 500));
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

  RETURN QUERY
  SELECT v.id, v.created_at, v.user_id, au.email::text, v.violation_type, v.ip_address, v.details
  FROM public.security_violations v
  LEFT JOIN auth.users au ON au.id = v.user_id
  WHERE (p_type IS NULL OR v.violation_type = p_type)
    AND (p_since IS NULL OR v.created_at >= p_since)
  ORDER BY v.created_at DESC
  LIMIT v_limit OFFSET greatest(0, coalesce(p_offset,0));
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_security_violation_summary()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE r jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

  SELECT jsonb_build_object(
    'total',    (SELECT count(*) FROM public.security_violations),
    'last_24h', (SELECT count(*) FROM public.security_violations WHERE created_at >= now() - interval '24 hours'),
    'last_7d',  (SELECT count(*) FROM public.security_violations WHERE created_at >= now() - interval '7 days'),
    'by_type',  (SELECT coalesce(jsonb_object_agg(violation_type, c), '{}'::jsonb)
                 FROM (SELECT violation_type, count(*) c FROM public.security_violations GROUP BY 1) s),
    'note', '30 günden eski kayıtlar otomatik temizlenir (rolling pencere).'
  ) INTO r;
  RETURN r;
END;
$function$;

-- ════════════ 4) KPI / ANALİTİK ════════════
CREATE OR REPLACE FUNCTION public.admin_kpi_overview()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE r jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

  SELECT jsonb_build_object(
    'total_users',        (SELECT count(*) FROM public.profiles_private),
    'new_7d',             (SELECT count(*) FROM public.profiles_private WHERE created_at >= now() - interval '7 days'),
    'new_30d',            (SELECT count(*) FROM public.profiles_private WHERE created_at >= now() - interval '30 days'),
    'active_now',         (SELECT count(DISTINCT user_id) FROM public.active_user_presence WHERE last_seen_at >= now() - interval '90 seconds'),
    'dau_today',          (SELECT count(DISTINCT user_id) FROM public.active_user_presence WHERE last_seen_at::date = current_date),
    'mau_30d',            (SELECT count(DISTINCT user_id) FROM public.user_active_days WHERE day >= current_date - 30),
    'mau_since',          (SELECT min(day)::text FROM public.user_active_days),
    'tickets_loaded_7d',  (SELECT coalesce(sum(amount),0) FROM public.ticket_transactions WHERE operation='add' AND created_at >= now() - interval '7 days'),
    'tickets_loaded_30d', (SELECT coalesce(sum(amount),0) FROM public.ticket_transactions WHERE operation='add' AND created_at >= now() - interval '30 days'),
    'unlocks_7d',         (SELECT count(*) FROM public.ticket_usage_log WHERE created_at >= now() - interval '7 days'),
    'unlocks_30d',        (SELECT count(*) FROM public.ticket_usage_log WHERE created_at >= now() - interval '30 days')
  ) INTO r;
  RETURN r;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_kpi_timeseries(p_days int DEFAULT 30)
RETURNS TABLE(day date, new_users int, tickets_loaded int, unlocks int, dau int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_days int := greatest(1, least(coalesce(p_days,30), 180));
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

  RETURN QUERY
  WITH d AS (
    SELECT generate_series(current_date - (v_days - 1), current_date, interval '1 day')::date AS dt
  ),
  nu AS (SELECT created_at::date AS dt, count(*) AS c FROM public.profiles_private
         WHERE created_at >= current_date - v_days GROUP BY 1),
  tl AS (SELECT created_at::date AS dt, sum(amount) AS c FROM public.ticket_transactions
         WHERE operation='add' AND created_at >= current_date - v_days GROUP BY 1),
  ul AS (SELECT created_at::date AS dt, count(*) AS c FROM public.ticket_usage_log
         WHERE created_at >= current_date - v_days GROUP BY 1),
  da AS (SELECT uad.day AS dt, count(DISTINCT uad.user_id) AS c FROM public.user_active_days uad
         WHERE uad.day >= current_date - v_days GROUP BY 1)
  SELECT d.dt,
         coalesce(nu.c,0)::int, coalesce(tl.c,0)::int, coalesce(ul.c,0)::int, coalesce(da.c,0)::int
  FROM d
  LEFT JOIN nu ON nu.dt = d.dt
  LEFT JOIN tl ON tl.dt = d.dt
  LEFT JOIN ul ON ul.dt = d.dt
  LEFT JOIN da ON da.dt = d.dt
  ORDER BY d.dt;
END;
$function$;

-- ════════════ 5) Grant'ler ════════════
REVOKE ALL ON FUNCTION public.admin_list_audit_log(text, timestamptz, int, int)          FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_list_security_violations(text, timestamptz, int, int) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_security_violation_summary()                          FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_kpi_overview()                                        FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_kpi_timeseries(int)                                   FROM PUBLIC;
REVOKE ALL ON FUNCTION public.snapshot_active_users()                                     FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.admin_list_audit_log(text, timestamptz, int, int)          TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_security_violations(text, timestamptz, int, int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_security_violation_summary()                          TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_kpi_overview()                                        TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_kpi_timeseries(int)                                   TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
