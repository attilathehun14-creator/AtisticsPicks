ALTER PUBLICATION supabase_realtime
ADD TABLE public.popup_announcements;

DROP FUNCTION IF EXISTS public.get_active_popup_announcement();

CREATE FUNCTION public.get_active_popup_announcement()
RETURNS TABLE (
  id integer,
  title text,
  content text,
  created_at timestamptz,
  updated_at timestamptz,
  image_url text,
  display_seconds integer,
  is_active boolean,
  target_type text,
  target_user_id uuid
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id,
    p.title,
    p.content,
    p.created_at,
    p.updated_at,
    p.image_url,
    p.display_seconds,
    p.is_active,
    p.target_type,
    p.target_user_id
  FROM public.popup_announcements AS p
  WHERE p.is_active = true
    AND (
      p.target_type = 'all'
      OR (p.target_type = 'user' AND p.target_user_id = auth.uid())
    )
  ORDER BY p.created_at DESC
  LIMIT 1;
$$;

NOTIFY pgrst, 'reload schema';
