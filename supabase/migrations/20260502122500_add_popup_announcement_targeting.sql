ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS target_type text NOT NULL DEFAULT 'all',
  ADD COLUMN IF NOT EXISTS target_user_id uuid;

UPDATE public.announcements
SET target_type = 'all'
WHERE target_type IS NULL OR target_type NOT IN ('all', 'user');

ALTER TABLE public.announcements
  DROP CONSTRAINT IF EXISTS announcements_target_type_check;

ALTER TABLE public.announcements
  ADD CONSTRAINT announcements_target_type_check
  CHECK (target_type IN ('all', 'user'));

CREATE OR REPLACE FUNCTION public.create_announcement(
  p_title text,
  p_content text,
  p_type text DEFAULT 'banner',
  p_image_url text DEFAULT NULL,
  p_display_seconds integer DEFAULT 10,
  p_target_type text DEFAULT 'all',
  p_target_user_id uuid DEFAULT NULL,
  p_admin_id uuid DEFAULT NULL
)
RETURNS TABLE (
  success boolean,
  message text,
  announcement_id integer,
  created_at timestamptz,
  error text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_announcement_id integer;
  v_created_at timestamptz;
  v_type text := CASE WHEN p_type = 'popup' THEN 'popup' ELSE 'banner' END;
  v_display_seconds integer := LEAST(GREATEST(COALESCE(p_display_seconds, 10), 1), 60);
  v_target_type text := CASE WHEN p_target_type = 'user' THEN 'user' ELSE 'all' END;
  v_target_user_id uuid := CASE WHEN p_target_type = 'user' THEN p_target_user_id ELSE NULL END;
BEGIN
  INSERT INTO public.announcements (
    title,
    content,
    type,
    image_url,
    display_seconds,
    target_type,
    target_user_id,
    is_active
  )
  VALUES (
    p_title,
    p_content,
    v_type,
    NULLIF(BTRIM(p_image_url), ''),
    v_display_seconds,
    v_target_type,
    v_target_user_id,
    true
  )
  RETURNING id, announcements.created_at INTO v_announcement_id, v_created_at;

  RETURN QUERY
  SELECT true, 'Duyuru oluşturuldu', v_announcement_id, v_created_at, NULL::text;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_announcement(
  p_announcement_id integer,
  p_title text,
  p_content text,
  p_type text DEFAULT 'banner',
  p_image_url text DEFAULT NULL,
  p_display_seconds integer DEFAULT 10,
  p_target_type text DEFAULT 'all',
  p_target_user_id uuid DEFAULT NULL,
  p_admin_id uuid DEFAULT NULL
)
RETURNS TABLE (
  success boolean,
  message text,
  old_title text,
  new_title text,
  updated_at timestamptz,
  error text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_title text;
  v_updated_at timestamptz := timezone('utc'::text, now());
  v_type text := CASE WHEN p_type = 'popup' THEN 'popup' ELSE 'banner' END;
  v_display_seconds integer := LEAST(GREATEST(COALESCE(p_display_seconds, 10), 1), 60);
  v_target_type text := CASE WHEN p_target_type = 'user' THEN 'user' ELSE 'all' END;
  v_target_user_id uuid := CASE WHEN p_target_type = 'user' THEN p_target_user_id ELSE NULL END;
BEGIN
  SELECT title INTO v_old_title
  FROM public.announcements
  WHERE id = p_announcement_id;

  IF v_old_title IS NULL THEN
    RETURN QUERY
    SELECT false, 'Duyuru bulunamadı', NULL::text, NULL::text, NULL::timestamptz, 'NOT_FOUND'::text;
    RETURN;
  END IF;

  UPDATE public.announcements
  SET
    title = p_title,
    content = p_content,
    type = v_type,
    image_url = NULLIF(BTRIM(p_image_url), ''),
    display_seconds = v_display_seconds,
    target_type = v_target_type,
    target_user_id = v_target_user_id,
    is_active = true,
    updated_at = v_updated_at
  WHERE id = p_announcement_id;

  RETURN QUERY
  SELECT true, 'Duyuru güncellendi', v_old_title, p_title, v_updated_at, NULL::text;
END;
$$;

NOTIFY pgrst, 'reload schema';
