CREATE OR REPLACE FUNCTION public.create_popup_announcement(
  p_title text,
  p_content text,
  p_image_url text DEFAULT NULL,
  p_display_seconds integer DEFAULT 10,
  p_target_type text DEFAULT 'all',
  p_target_user_id uuid DEFAULT NULL,
  p_admin_id uuid DEFAULT NULL
)
RETURNS TABLE (
  success boolean,
  message text,
  popup_id integer,
  created_at timestamptz,
  error text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_popup_id integer;
  v_created_at timestamptz;
  v_display_seconds integer := LEAST(GREATEST(COALESCE(p_display_seconds, 10), 1), 60);
  v_target_type text := CASE WHEN p_target_type = 'user' THEN 'user' ELSE 'all' END;
  v_target_user_id uuid := CASE WHEN p_target_type = 'user' THEN p_target_user_id ELSE NULL END;
BEGIN
  IF NOT public.is_admin() THEN
    RETURN QUERY
    SELECT false, 'Yetkisiz işlem', NULL::integer, NULL::timestamptz, 'FORBIDDEN'::text;
    RETURN;
  END IF;

  INSERT INTO public.popup_announcements (
    title, content, image_url, display_seconds, target_type, target_user_id, is_active
  )
  VALUES (
    p_title, p_content, NULLIF(BTRIM(p_image_url), ''), v_display_seconds, v_target_type, v_target_user_id, true
  )
  RETURNING id, popup_announcements.created_at INTO v_popup_id, v_created_at;

  RETURN QUERY
  SELECT true, 'Pop-up duyurusu oluşturuldu', v_popup_id, v_created_at, NULL::text;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_popup_announcement(
  p_popup_id integer,
  p_title text,
  p_content text,
  p_image_url text DEFAULT NULL,
  p_display_seconds integer DEFAULT 10,
  p_target_type text DEFAULT 'all',
  p_target_user_id uuid DEFAULT NULL,
  p_admin_id uuid DEFAULT NULL
)
RETURNS TABLE (
  success boolean,
  message text,
  updated_at timestamptz,
  error text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated_at timestamptz := timezone('utc'::text, now());
  v_exists integer;
  v_display_seconds integer := LEAST(GREATEST(COALESCE(p_display_seconds, 10), 1), 60);
  v_target_type text := CASE WHEN p_target_type = 'user' THEN 'user' ELSE 'all' END;
  v_target_user_id uuid := CASE WHEN p_target_type = 'user' THEN p_target_user_id ELSE NULL END;
BEGIN
  IF NOT public.is_admin() THEN
    RETURN QUERY
    SELECT false, 'Yetkisiz işlem', NULL::timestamptz, 'FORBIDDEN'::text;
    RETURN;
  END IF;

  SELECT id INTO v_exists
  FROM public.popup_announcements
  WHERE id = p_popup_id;

  IF v_exists IS NULL THEN
    RETURN QUERY
    SELECT false, 'Pop-up duyurusu bulunamadı', NULL::timestamptz, 'NOT_FOUND'::text;
    RETURN;
  END IF;

  UPDATE public.popup_announcements
  SET
    title = p_title,
    content = p_content,
    image_url = NULLIF(BTRIM(p_image_url), ''),
    display_seconds = v_display_seconds,
    target_type = v_target_type,
    target_user_id = v_target_user_id,
    is_active = true,
    updated_at = v_updated_at
  WHERE id = p_popup_id;

  RETURN QUERY
  SELECT true, 'Pop-up duyurusu güncellendi', v_updated_at, NULL::text;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_popup_announcement(
  p_popup_id integer,
  p_admin_id uuid DEFAULT NULL
)
RETURNS TABLE (
  success boolean,
  message text,
  deleted_at timestamptz,
  error text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted_at timestamptz := timezone('utc'::text, now());
BEGIN
  IF NOT public.is_admin() THEN
    RETURN QUERY
    SELECT false, 'Yetkisiz işlem', NULL::timestamptz, 'FORBIDDEN'::text;
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.popup_announcements WHERE id = p_popup_id
  ) THEN
    RETURN QUERY
    SELECT false, 'Pop-up duyurusu bulunamadı', NULL::timestamptz, 'NOT_FOUND'::text;
    RETURN;
  END IF;

  DELETE FROM public.popup_announcements
  WHERE id = p_popup_id;

  RETURN QUERY
  SELECT true, 'Pop-up duyurusu silindi', v_deleted_at, NULL::text;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_all_popup_announcements()
RETURNS TABLE (
  id integer,
  title text,
  content text,
  image_url text,
  display_seconds integer,
  target_type text,
  target_user_id uuid,
  target_user_name text,
  target_user_email text,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id,
    p.title,
    p.content,
    p.image_url,
    p.display_seconds,
    p.target_type,
    p.target_user_id,
    pr.name AS target_user_name,
    pr.email AS target_user_email,
    p.is_active,
    p.created_at,
    p.updated_at
  FROM public.popup_announcements AS p
  LEFT JOIN public.profiles AS pr
    ON pr.id = p.target_user_id
  WHERE public.is_admin()
  ORDER BY p.created_at DESC;
$$;

NOTIFY pgrst, 'reload schema';
