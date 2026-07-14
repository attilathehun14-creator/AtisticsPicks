-- Admin moderasyon araçları (2026-06-05)
-- Mute (gerçek yaptırım), Ban (native auth.users.banned_until), oturum/cihaz geçmişi,
-- çoklu-hesap tespiti, kullanıcı admin notları.
--
-- NOT (migration history desync): Bu dosya prod'a `supabase db push` ile DEĞİL,
-- doğrudan `psql "$DATABASE_URL" -f` ile uygulandı. Dosya kaynak gerçeği olarak repoda.
--
-- Forum yazma RPC'lerinin gövdeleri prod'un GERÇEK (pg_get_functiondef) halinden
-- birebir alınmış; yalnızca tek satır `assert_forum_write_allowed` guard'ı eklenmiştir.

BEGIN;

-- ───────────────────────── 1) Ek kolonlar (reason'lar) ─────────────────────────
-- Ban süresi native auth.users.banned_until'da tutulur; burada sadece sebep/etiket.
ALTER TABLE public.profiles_private ADD COLUMN IF NOT EXISTS muted_reason  text;
ALTER TABLE public.profiles_private ADD COLUMN IF NOT EXISTS banned_reason text;

-- ───────────────── 2) Forum yazım guard'ı (mute + ban defense-in-depth) ─────────────────
CREATE OR REPLACE FUNCTION public.assert_forum_write_allowed(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_muted  timestamptz;
  v_banned timestamptz;
BEGIN
  SELECT muted_until INTO v_muted FROM public.profiles_private WHERE id = p_user_id;
  IF v_muted IS NOT NULL AND v_muted > now() THEN
    RAISE EXCEPTION 'Hesabınız susturulmuş; % tarihine kadar forumda yazamazsınız.',
      to_char(v_muted AT TIME ZONE 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI');
  END IF;

  SELECT banned_until INTO v_banned FROM auth.users WHERE id = p_user_id;
  IF v_banned IS NOT NULL AND v_banned > now() THEN
    RAISE EXCEPTION 'Hesabınız askıya alınmıştır.';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.assert_forum_write_allowed(uuid) FROM PUBLIC;

-- ───────────────── 3) Forum RPC'leri — birebir + guard satırı ─────────────────
CREATE OR REPLACE FUNCTION public.forum_create_post(p_thread_id bigint, p_content text)
 RETURNS TABLE(post_id bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_post_id bigint;
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  PERFORM public.assert_forum_write_allowed(v_user_id);  -- mute/ban guard (2026-06-05)

  IF p_content IS NULL OR length(trim(p_content)) = 0 THEN
    RAISE EXCEPTION 'Content is required';
  END IF;

  PERFORM 1
  FROM public.forum_threads ft
  WHERE ft.id = p_thread_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Thread not found';
  END IF;

  INSERT INTO public.forum_posts (
    thread_id,
    user_id,
    content
  )
  VALUES (
    p_thread_id,
    v_user_id,
    trim(p_content)
  )
  RETURNING id INTO v_post_id;

  RETURN QUERY SELECT v_post_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.forum_create_thread_with_post(p_title text, p_category_id bigint, p_content text)
 RETURNS TABLE(thread_id bigint, post_id bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_thread_id bigint;
  v_post_id bigint;
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  PERFORM public.assert_forum_write_allowed(v_user_id);  -- mute/ban guard (2026-06-05)

  IF p_title IS NULL OR length(trim(p_title)) = 0 THEN
    RAISE EXCEPTION 'Title is required';
  END IF;

  IF p_content IS NULL OR length(trim(p_content)) = 0 THEN
    RAISE EXCEPTION 'Content is required';
  END IF;

  INSERT INTO public.forum_threads (
    title,
    category_id,
    user_id
  )
  VALUES (
    trim(p_title),
    p_category_id,
    v_user_id
  )
  RETURNING id INTO v_thread_id;

  INSERT INTO public.forum_posts (
    thread_id,
    user_id,
    content
  )
  VALUES (
    v_thread_id,
    v_user_id,
    trim(p_content)
  )
  RETURNING id INTO v_post_id;

  RETURN QUERY SELECT v_thread_id, v_post_id;
END;
$function$;

-- ───────────────── 4) Mute yönetimi (admin) ─────────────────
-- p_until: NULL → susturmayı kaldır; aksi halde o tarihe kadar sustur.
CREATE OR REPLACE FUNCTION public.admin_set_user_muted(p_user_id uuid, p_until timestamptz, p_reason text DEFAULT NULL)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

  UPDATE public.profiles_private
     SET muted_until = p_until,
         muted_reason = CASE WHEN p_until IS NULL THEN NULL ELSE NULLIF(trim(coalesce(p_reason,'')), '') END,
         updated_at = now()
   WHERE id = p_user_id;

  IF NOT FOUND THEN RAISE EXCEPTION 'Kullanıcı bulunamadı'; END IF;
  RETURN p_until;
END;
$function$;

-- ───────────────── 5) Ban / askıya alma (admin, native auth.users.banned_until) ─────────────────
-- p_until: NULL → ban kaldır; aksi halde o tarihe kadar banla + mevcut oturumları sonlandır.
CREATE OR REPLACE FUNCTION public.admin_set_user_banned(p_user_id uuid, p_until timestamptz, p_reason text DEFAULT NULL)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF p_user_id = auth.uid() THEN RAISE EXCEPTION 'Kendinizi banlayamazsınız'; END IF;

  SELECT role INTO v_role FROM public.profiles_private WHERE id = p_user_id;
  IF v_role IS NULL THEN RAISE EXCEPTION 'Kullanıcı bulunamadı'; END IF;
  IF p_until IS NOT NULL AND v_role IN ('admin','moderator') THEN
    RAISE EXCEPTION 'Yönetici/moderatör banlanamaz (önce rolünü düşürün).';
  END IF;

  UPDATE auth.users SET banned_until = p_until WHERE id = p_user_id;
  UPDATE public.profiles_private
     SET banned_reason = CASE WHEN p_until IS NULL THEN NULL ELSE NULLIF(trim(coalesce(p_reason,'')), '') END,
         updated_at = now()
   WHERE id = p_user_id;

  IF p_until IS NOT NULL THEN
    DELETE FROM auth.sessions WHERE user_id = p_user_id;  -- anında etki (mevcut token'lar yenilenemez)
  END IF;

  RETURN p_until;
END;
$function$;

-- ───────────────── 6) Oturum & cihaz geçmişi (admin) ─────────────────
CREATE OR REPLACE FUNCTION public.admin_get_user_session_history(p_user_id uuid)
RETURNS TABLE(
  session_id text,
  last_seen_at timestamptz,
  ip_address_masked text,
  country_name text,
  country_code text,
  device_label text,
  browser_label text,
  current_path text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

  RETURN QUERY
  SELECT a.session_id, a.last_seen_at, a.ip_address_masked, a.country_name,
         a.country_code, a.device_label, a.browser_label, a.current_path
  FROM public.active_user_presence a
  WHERE a.user_id = p_user_id
  ORDER BY a.last_seen_at DESC
  LIMIT 50;
END;
$function$;

-- ───────────────── 7) Çoklu / şüpheli hesap tespiti (aynı maskeli IP) ─────────────────
CREATE OR REPLACE FUNCTION public.admin_detect_shared_accounts(p_user_id uuid)
RETURNS TABLE(
  user_id uuid,
  email text,
  name text,
  shared_ip text,
  sessions bigint,
  last_seen_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

  RETURN QUERY
  SELECT o.user_id, pp.email, pp.name, o.ip_address_masked AS shared_ip,
         count(DISTINCT o.session_id) AS sessions, max(o.last_seen_at) AS last_seen_at
  FROM public.active_user_presence me
  JOIN public.active_user_presence o
    ON o.ip_address_masked = me.ip_address_masked
   AND o.user_id <> me.user_id
  JOIN public.profiles_private pp ON pp.id = o.user_id
  WHERE me.user_id = p_user_id
    AND me.ip_address_masked IS NOT NULL
  GROUP BY o.user_id, pp.email, pp.name, o.ip_address_masked
  ORDER BY max(o.last_seen_at) DESC
  LIMIT 50;
END;
$function$;

-- ───────────────── 8) Kullanıcı admin notları ─────────────────
CREATE TABLE IF NOT EXISTS public.user_admin_notes (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  admin_id   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  note       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_admin_notes_user_idx
  ON public.user_admin_notes (user_id, created_at DESC);

ALTER TABLE public.user_admin_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_admin_notes FROM anon, authenticated;
-- Erişim yalnızca aşağıdaki SECURITY DEFINER RPC'ler üzerinden.

CREATE OR REPLACE FUNCTION public.admin_add_user_note(p_user_id uuid, p_note text)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_id bigint;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF p_note IS NULL OR length(trim(p_note)) = 0 THEN RAISE EXCEPTION 'Not boş olamaz'; END IF;

  INSERT INTO public.user_admin_notes (user_id, admin_id, note)
  VALUES (p_user_id, auth.uid(), left(trim(p_note), 2000))
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_list_user_notes(p_user_id uuid)
RETURNS TABLE(id bigint, note text, admin_email text, created_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;

  RETURN QUERY
  SELECT n.id, n.note, au.email::text, n.created_at
  FROM public.user_admin_notes n
  LEFT JOIN auth.users au ON au.id = n.admin_id
  WHERE n.user_id = p_user_id
  ORDER BY n.created_at DESC
  LIMIT 200;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_delete_user_note(p_note_id bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Forbidden'; END IF;
  DELETE FROM public.user_admin_notes WHERE id = p_note_id;
END;
$function$;

-- ───────────────── 9) Grant'ler ─────────────────
REVOKE ALL ON FUNCTION public.admin_set_user_muted(uuid, timestamptz, text)        FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_user_banned(uuid, timestamptz, text)       FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_get_user_session_history(uuid)                 FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_detect_shared_accounts(uuid)                   FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_add_user_note(uuid, text)                      FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_list_user_notes(uuid)                          FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_delete_user_note(bigint)                       FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.admin_set_user_muted(uuid, timestamptz, text)      TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_banned(uuid, timestamptz, text)     TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_user_session_history(uuid)               TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_detect_shared_accounts(uuid)                 TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_add_user_note(uuid, text)                    TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_user_notes(uuid)                        TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_user_note(bigint)                     TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
