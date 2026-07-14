-- Ticket yükleme denetimi (audit): her yüklemenin "kim + ne zaman + kaynak"
-- bilgisini kalıcı kaydet ve Kullanıcı Geçmişi panelinde göster.
--
-- Önce: yüklemeyi denetleyen tek yol admin_add_tickets idi. Satın alma
-- (create_payment_handled_notification) ve kayıt (handle_new_user) hiç kayıt
-- yazmıyordu → 3028 bakiyeli kullanıcının 2996'sında "kim/ne zaman yükledi"
-- görünmüyordu.
--
-- Bu migration:
--   1. ticket_transactions'a 'source' sütunu ekler (admin/payment/signup/legacy).
--      Mevcut satırlar + gelecek admin_add/remove otomatik 'admin' olur.
--   2. Kayıt ve satın alma yollarına denetim INSERT'i ekler.
--   3. Kullanıcı Geçmişi RPC'sini kaynağı gösterecek şekilde günceller.
--   4. Admin RAPORLARINI source='admin' ile filtreler — legacy/payment/signup
--      satırları "admin işlemi" gibi raporlara SIZMAZ. Kullanıcı-bazlı görünümler
--      (geçmiş paneli, profil) tüm kaynakları gösterir.
--   5. Mevcut bakiyeler için tek seferlik 'legacy' açılış kaydı yazar.
--      Miktar = güncel bakiye + kayıtlı harcamalar (mutabık: legacy − harcama = bakiye),
--      tarih = hesap açılışı. "kim" bilinmiyor (admin_user_id NULL). İdempotent.

BEGIN;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1) source sütunu
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.ticket_transactions
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'admin';

-- Sistem kaynaklı yüklemelerin (signup / payment-cron / legacy) admini yoktur.
-- admin_user_id'yi nullable yap (FK yok; mevcut satırların hepsinde değer var, etkilenmez).
ALTER TABLE public.ticket_transactions
  ALTER COLUMN admin_user_id DROP NOT NULL;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2) Kayıt (signup) yükleme denetimi — handle_new_user
--    Mevcut gövde korunur; sadece yeni profil oluştuysa 1 ticket'lik denetim yazılır.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_name text;
BEGIN
  v_name := COALESCE(NULLIF(TRIM(new.raw_user_meta_data->>'name'), ''), '');

  INSERT INTO public.profiles_private (id, email, name, tickets, daily_comment_count, last_comment_date)
  VALUES (new.id, new.email, v_name, 1, 0, NOW())
  ON CONFLICT (id) DO NOTHING;

  -- audit: kayıt bonusu (yalnızca yeni profil oluştuysa; çift kayıt önlenir)
  IF FOUND THEN
    INSERT INTO public.ticket_transactions
      (target_user_id, admin_user_id, amount, operation, created_at, source)
    VALUES (new.id, NULL, 1, 'add', NOW(), 'signup');
  END IF;

  RETURN new;
END;
$function$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3) Satın alma (payment) yükleme denetimi — create_payment_handled_notification
--    Mevcut gövde korunur; ticket eklendiğinde denetim yazılır.
--    admin_user_id = auth.uid() (is_handled'ı true yapan admin); cron/sistem ise NULL.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.create_payment_handled_notification()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  extracted_ticket_amount INTEGER := 0;
BEGIN
  IF OLD.is_handled = FALSE AND NEW.is_handled = TRUE THEN

    BEGIN
      extracted_ticket_amount := COALESCE(NULLIF(regexp_replace(NEW.package_name, '\D', '', 'g'), ''), '0')::INTEGER;
    EXCEPTION WHEN OTHERS THEN
      extracted_ticket_amount := 0;
    END;

    IF extracted_ticket_amount > 0 THEN
       UPDATE public.profiles
       SET tickets = COALESCE(tickets, 0) + extracted_ticket_amount
       WHERE id = NEW.user_id;

       -- audit: satın alma ile yükleme
       INSERT INTO public.ticket_transactions
         (target_user_id, admin_user_id, amount, operation, created_at, source)
       VALUES (NEW.user_id, auth.uid(), extracted_ticket_amount, 'add', NOW(), 'payment');
    END IF;

    INSERT INTO public.notifications (id, user_id, title, message, is_read, created_at)
    VALUES (
      gen_random_uuid(),
      NEW.user_id,
      'Ticket Talebiniz İşleme Alındı',
      'Ödemeniz onaylandı ve ticketlarınız hesabınıza tanımlandı. Bol şanslar!',
      FALSE,
      NOW()
    );
  END IF;
  RETURN NEW;
END;
$function$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4) Kullanıcı Geçmişi — kaynağı "Detay"da göster (frontend değişikliği gerekmez)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.admin_get_user_full_history(p_user_id uuid)
 RETURNS TABLE(event_time timestamp with time zone, event_type text, description text, amount integer, actor_email text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles_private WHERE profiles_private.id = auth.uid() AND profiles_private.role = 'admin') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY

  -- Yükleme / silme (kaynak etiketli)
  SELECT
    tt.created_at AS event_time,
    CASE WHEN tt.operation = 'add' THEN 'ticket_add' ELSE 'ticket_remove' END AS event_type,
    CASE
      WHEN tt.operation = 'add' THEN
        CASE COALESCE(tt.source, 'admin')
          WHEN 'admin'   THEN 'Ticket Yüklendi (Admin)'
          WHEN 'payment' THEN 'Ticket Yüklendi (Satın alma)'
          WHEN 'signup'  THEN 'Ticket Yüklendi (Kayıt bonusu)'
          WHEN 'legacy'  THEN 'Açılış bakiyesi (kaynak bilinmiyor)'
          ELSE 'Ticket Yüklendi'
        END
      ELSE 'Ticket Silindi'
    END AS description,
    tt.amount,
    au.email::text AS actor_email
  FROM ticket_transactions tt
  LEFT JOIN auth.users au ON au.id = tt.admin_user_id
  WHERE tt.target_user_id = p_user_id

  UNION ALL

  -- Kullanıcı analiz açma (ticket harcama)
  SELECT
    ul.created_at AS event_time,
    'ticket_spent' AS event_type,
    ('Analiz Açıldı: ' || ul.analysis_type)::text AS description,
    ul.ticket_cost::integer AS amount,
    au.email::text AS actor_email
  FROM ticket_usage_log ul
  LEFT JOIN auth.users au ON au.id = ul.user_id
  WHERE ul.user_id = p_user_id

  UNION ALL

  -- Admin analiz açma (unlocked_analyses'daki admin kayıtları)
  SELECT
    ua.unlocked_at AS event_time,
    'match_unlocked' AS event_type,
    ('Maç Açıldı: ' || ua.analysis_type)::text AS description,
    ua.ticket_cost_paid AS amount,
    au.email::text AS actor_email
  FROM unlocked_analyses ua
  LEFT JOIN auth.users au ON au.id = ua.user_id
  INNER JOIN profiles_private pp ON pp.id = ua.user_id AND pp.role = 'admin'
  WHERE ua.user_id = p_user_id

  ORDER BY event_time DESC;
END;
$function$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5) Admin RAPORLARI: yalnız source='admin' (legacy/payment/signup sızmaz)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.admin_get_ticket_transactions_by_range(p_start date, p_end date)
 RETURNS TABLE(tx_id uuid, created_at timestamp with time zone, admin_email text, target_user_email text, operation text, amount integer)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles_private WHERE profiles_private.id = auth.uid() AND profiles_private.role = 'admin') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  RETURN QUERY
  SELECT tt.id, tt.created_at, au_admin.email::text, au_target.email::text, tt.operation::text, tt.amount
  FROM ticket_transactions tt
  LEFT JOIN auth.users au_admin  ON au_admin.id  = tt.admin_user_id
  LEFT JOIN auth.users au_target ON au_target.id = tt.target_user_id
  WHERE tt.created_at::date BETWEEN p_start AND p_end
    AND tt.source = 'admin'
  ORDER BY tt.created_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_ticket_transactions_by_date(p_date date)
 RETURNS TABLE(tx_id uuid, created_at timestamp with time zone, admin_email text, target_user_email text, operation text, amount integer)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles_private WHERE profiles_private.id = auth.uid() AND profiles_private.role = 'admin') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  RETURN QUERY
  SELECT tt.id, tt.created_at, au_admin.email::text, au_target.email::text, tt.operation::text, tt.amount
  FROM ticket_transactions tt
  LEFT JOIN auth.users au_admin  ON au_admin.id  = tt.admin_user_id
  LEFT JOIN auth.users au_target ON au_target.id = tt.target_user_id
  WHERE tt.created_at::date = p_date
    AND tt.source = 'admin'
  ORDER BY tt.created_at DESC;
END;
$function$;

-- Dashboard "added_today" istatistiği yalnız admin eklemelerini saysın
CREATE OR REPLACE FUNCTION public.admin_dashboard_overview()
 RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_role text;
  v_today date := current_date;
  result jsonb;
begin
  select pp.role into v_role from public.profiles_private pp where pp.id = auth.uid();
  if v_role is null or v_role not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  select jsonb_build_object(
    'matches', jsonb_build_object(
      'today_total',     (select count(*) from public.daily_matches where match_date = v_today),
      'today_pending',   (select count(*) from public.daily_matches where match_date = v_today and result_status = 'Bekleniyor'),
      'live_now',        (select count(*) from public.daily_matches where match_date between v_today - 1 and v_today + 1 and live_status_code in (1,2,3) and result_status = 'Bekleniyor'),
      'finished_today',  (select count(*) from public.daily_matches where match_date = v_today and live_status_code = 4),
      'stale_pending',   (select count(*) from public.daily_matches where result_status = 'Bekleniyor' and match_date < v_today - 1)
    ),
    'users', jsonb_build_object(
      'total',           (select count(*) from public.profiles_private),
      'new_today',       (select count(*) from public.profiles_private where created_at::date = v_today),
      'new_this_week',   (select count(*) from public.profiles_private where created_at > now() - interval '7 days'),
      'active_now',      (select count(distinct coalesce(user_id::text, actor_key)) from public.active_user_presence where last_seen_at > now() - interval '5 minutes'),
      'active_today',    (select count(distinct coalesce(user_id::text, actor_key)) from public.active_user_presence where last_seen_at > v_today::timestamp)
    ),
    'tickets', jsonb_build_object(
      'unlocked_today',  (select count(*) from public.unlocked_analyses where created_at::date = v_today),
      'unlocked_week',   (select count(*) from public.unlocked_analyses where created_at > now() - interval '7 days'),
      'added_today',     (select coalesce(sum(amount), 0) from public.ticket_transactions where operation = 'add' and source = 'admin' and created_at::date = v_today),
      'pending_payments',(select count(*) from public.payment_notifications where is_handled = false)
    ),
    'system', jsonb_build_object(
      'generated_at',    now(),
      'role',            v_role
    )
  ) into result;

  return result;
end;
$function$;

-- Dashboard aktivite akışı: ticket bölümü yalnız admin işlemleri
CREATE OR REPLACE FUNCTION public.admin_dashboard_activity(p_limit integer DEFAULT 20)
 RETURNS TABLE(ts timestamp with time zone, kind text, actor_id uuid, actor_name text, summary text, context jsonb)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_role text;
  v_lim integer := least(greatest(coalesce(p_limit, 20), 1), 100);
begin
  select pp.role into v_role from public.profiles_private pp where pp.id = auth.uid();
  if v_role is null or v_role not in ('admin', 'moderator') then
    raise exception 'Forbidden';
  end if;

  return query
  with feed as (
    select
      mra.changed_at as ts, 'match_result'::text as kind, mra.admin_id as actor_id,
      mra.match_id::text || ': ' || coalesce(mra.old_result_status, '?') || ' → ' || coalesce(mra.new_result_status, '?') ||
        case when mra.new_match_score is not null and mra.new_match_score <> coalesce(mra.old_match_score, '')
             then ' (' || mra.new_match_score || ')' else '' end as summary,
      jsonb_build_object('match_id', mra.match_id, 'old_result_status', mra.old_result_status, 'new_result_status', mra.new_result_status, 'old_match_score', mra.old_match_score, 'new_match_score', mra.new_match_score) as context
    from public.match_result_audit_log mra
    union all
    select
      aal.changed_at as ts, 'announcement'::text as kind, aal.admin_id as actor_id,
      coalesce(aal.action, 'update') || ': ' || coalesce(aal.new_title, aal.old_title, '(başlıksız)') as summary,
      jsonb_build_object('announcement_id', aal.announcement_id, 'action', aal.action, 'old_title', aal.old_title, 'new_title', aal.new_title) as context
    from public.announcement_audit_log aal
    union all
    select
      tt.created_at as ts, 'ticket'::text as kind, tt.admin_user_id as actor_id,
      (case when tt.operation = 'add' then '+' else '-' end) || abs(tt.amount)::text || ' ticket → user ' || substr(tt.target_user_id::text, 1, 8) as summary,
      jsonb_build_object('target_user_id', tt.target_user_id, 'amount', tt.amount, 'operation', tt.operation) as context
    from public.ticket_transactions tt
    where tt.source = 'admin'
  )
  select feed.ts, feed.kind, feed.actor_id, pp.name as actor_name, feed.summary, feed.context
  from feed
  left join public.profiles_private pp on pp.id = feed.actor_id
  order by feed.ts desc
  limit v_lim;
end;
$function$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 6) Tek seferlik LEGACY açılış kaydı (idempotent, mutabık miktar)
--    Hedef: bakiyesi>0 ve HİÇ ticket_transactions kaydı olmayan kullanıcılar.
--    amount = güncel bakiye + kayıtlı harcama  →  legacy − harcama = güncel bakiye.
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO public.ticket_transactions
  (target_user_id, admin_user_id, amount, operation, created_at, source)
SELECT
  pp.id,
  NULL,
  (pp.tickets
     + COALESCE((SELECT SUM(ul.ticket_cost)::int FROM public.ticket_usage_log ul WHERE ul.user_id = pp.id), 0))::int,
  'add',
  pp.created_at,
  'legacy'
FROM public.profiles_private pp
WHERE COALESCE(pp.tickets, 0) > 0
  AND NOT EXISTS (SELECT 1 FROM public.ticket_transactions tt WHERE tt.target_user_id = pp.id);

COMMIT;

NOTIFY pgrst, 'reload schema';
