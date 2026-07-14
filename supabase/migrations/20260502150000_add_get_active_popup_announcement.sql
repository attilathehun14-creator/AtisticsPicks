CREATE OR REPLACE FUNCTION public.get_active_popup_announcement()
RETURNS TABLE (
  id integer,
  title text,
  content text,
  created_at timestamptz,
  type text,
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
    a.id,
    a.title,
    a.content,
    a.created_at,
    a.type,
    a.image_url,
    a.display_seconds,
    a.is_active,
    a.target_type,
    a.target_user_id
  FROM public.announcements AS a
  WHERE a.type = 'popup'
    AND a.is_active = true
    AND (
      a.target_type = 'all'
      OR (
        a.target_type = 'user'
        AND a.target_user_id = auth.uid()
      )
    )
  ORDER BY a.created_at DESC
  LIMIT 1;
$$;

NOTIFY pgrst, 'reload schema';
