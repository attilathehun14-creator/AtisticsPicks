CREATE OR REPLACE FUNCTION public.admin_get_user_role_profile(p_user_id uuid)
RETURNS TABLE(
  id uuid,
  name text,
  email text,
  username text,
  tickets integer,
  can_create_thread boolean,
  vip_chat_expires_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  role text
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
    p.tickets,
    p.can_create_thread,
    p.vip_chat_expires_at,
    p.created_at,
    p.updated_at,
    pp.role
  FROM public.profiles p
  JOIN public.profiles_private pp
    ON pp.id = p.id
  LEFT JOIN auth.users au
    ON au.id = p.id
  WHERE p.id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_user_role_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_get_user_role_profile(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
