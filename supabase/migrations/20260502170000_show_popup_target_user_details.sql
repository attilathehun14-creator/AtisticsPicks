DROP FUNCTION IF EXISTS public.get_all_popup_announcements();

CREATE FUNCTION public.get_all_popup_announcements()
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
    au.email::text AS target_user_email,
    p.is_active,
    p.created_at,
    p.updated_at
  FROM public.popup_announcements AS p
  LEFT JOIN public.profiles AS pr
    ON pr.id = p.target_user_id
  LEFT JOIN auth.users AS au
    ON au.id = p.target_user_id
  WHERE public.is_admin()
  ORDER BY p.created_at DESC;
$$;

NOTIFY pgrst, 'reload schema';
