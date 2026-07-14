CREATE OR REPLACE FUNCTION public.admin_list_staff_profiles()
RETURNS TABLE(
  id uuid,
  name text,
  email text,
  username text,
  role text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    p.name,
    au.email::text,
    NULL::text,
    pp.role,
    p.created_at,
    p.updated_at
  FROM public.profiles p
  JOIN public.profiles_private pp
    ON pp.id = p.id
  LEFT JOIN auth.users au
    ON au.id = p.id
  WHERE pp.role IN ('admin', 'moderator')
  ORDER BY
    CASE pp.role
      WHEN 'admin' THEN 0
      WHEN 'moderator' THEN 1
      ELSE 2
    END,
    COALESCE(NULLIF(p.name, ''), au.email, p.id::text);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_staff_profiles() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_staff_profiles() TO authenticated;

NOTIFY pgrst, 'reload schema';
