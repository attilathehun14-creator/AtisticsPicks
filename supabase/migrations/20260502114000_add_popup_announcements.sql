ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'banner',
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS display_seconds integer NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

UPDATE public.announcements
SET type = 'banner'
WHERE type IS NULL OR type NOT IN ('banner', 'popup');

UPDATE public.announcements
SET display_seconds = 10
WHERE display_seconds IS NULL OR display_seconds < 1 OR display_seconds > 60;

ALTER TABLE public.announcements
  DROP CONSTRAINT IF EXISTS announcements_type_check;

ALTER TABLE public.announcements
  ADD CONSTRAINT announcements_type_check
  CHECK (type IN ('banner', 'popup'));

ALTER TABLE public.announcements
  DROP CONSTRAINT IF EXISTS announcements_display_seconds_check;

ALTER TABLE public.announcements
  ADD CONSTRAINT announcements_display_seconds_check
  CHECK (display_seconds BETWEEN 1 AND 60);

CREATE OR REPLACE FUNCTION public.create_announcement(
  p_title text,
  p_content text,
  p_type text DEFAULT 'banner',
  p_image_url text DEFAULT NULL,
  p_display_seconds integer DEFAULT 10,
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
BEGIN
  INSERT INTO public.announcements (title, content, type, image_url, display_seconds, is_active)
  VALUES (p_title, p_content, v_type, NULLIF(BTRIM(p_image_url), ''), v_display_seconds, true)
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
    is_active = true,
    updated_at = v_updated_at
  WHERE id = p_announcement_id;

  RETURN QUERY
  SELECT true, 'Duyuru güncellendi', v_old_title, p_title, v_updated_at, NULL::text;
END;
$$;

NOTIFY pgrst, 'reload schema';
